package connectors

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"kramik-ai/backend/internal/store"
)

const snowStateKey = "snow_sandbox_v1"

type ServiceNowTicket struct {
	TicketNumber   string `json:"ticket_number"`
	SysID          string `json:"sys_id"`
	EquipmentID    string `json:"equipment_id"`
	ShortDesc      string `json:"short_description"`
	State          string `json:"state"`
	ResolutionNote string `json:"resolution_note,omitempty"`
	Source         string `json:"source,omitempty"`
	LiveURL        string `json:"live_url,omitempty"`
	UpdatedAt      string `json:"updated_at"`
}

type TicketUpdateReq struct {
	TicketNumber   string `json:"ticket_number"`
	Status         string `json:"status"`
	ResolutionNote string `json:"resolution_note"`
}

// ServiceNowClient updates Field Service & Incident tickets in live PDI or sandbox mode.
type ServiceNowClient struct {
	mu          sync.Mutex
	mode        string
	instanceURL string
	token       string
	user        string
	password    string
	store       store.Store
	http        *http.Client
	tickets     map[string]ServiceNowTicket
}

func NewServiceNowClient(mode, instanceURL, token, user, password string, st store.Store, httpClient *http.Client) *ServiceNowClient {
	c := &ServiceNowClient{
		mode:        mode,
		instanceURL: strings.TrimRight(instanceURL, "/"),
		token:       token,
		user:        user,
		password:    password,
		store:       st,
		http:        httpClient,
	}
	c.initSandbox()
	return c
}

func (c *ServiceNowClient) initSandbox() {
	c.tickets = map[string]ServiceNowTicket{
		"INC0041902": {
			TicketNumber: "INC0041902",
			SysID:        "a91c4f021b0040108a",
			EquipmentID:  "INV-BLR-04",
			ShortDesc:    "ABB PVS-100 DC bus overvoltage fault E04 during peak irradiance",
			State:        "IN_PROGRESS",
		},
		"INC0041908": {
			TicketNumber: "INC0041908",
			SysID:        "b77d9e191b0040102c",
			EquipmentID:  "ACB-PUNE-02",
			ShortDesc:    "Siemens 3WL ETU76B shunt trip intermittent fault",
			State:        "OPEN",
		},
	}
	if c.store == nil {
		return
	}
	if raw, err := c.store.LoadERPState(context.Background(), snowStateKey); err == nil {
		var saved map[string]ServiceNowTicket
		if json.Unmarshal(raw, &saved) == nil && len(saved) > 0 {
			c.tickets = saved
		}
	}
}

func (c *ServiceNowClient) UpdateTicket(ctx context.Context, req TicketUpdateReq) (ServiceNowTicket, error) {
	num := strings.ToUpper(strings.TrimSpace(req.TicketNumber))
	if num == "" {
		return ServiceNowTicket{}, fmt.Errorf("ticket_number is required")
	}
	if c.instanceURL != "" && (c.mode == "live" || c.token != "" || (c.user != "" && c.password != "")) {
		if liveTicket, err := c.updateLiveIncident(ctx, num, req); err == nil {
			c.persistLocal(ctx, liveTicket)
			return liveTicket, nil
		}
	}
	t := c.persistLocal(ctx, ServiceNowTicket{
		TicketNumber:   num,
		State:          req.Status,
		ResolutionNote: req.ResolutionNote,
		Source:         "SERVICENOW_SANDBOX_TWIN",
	})
	return t, nil
}

func (c *ServiceNowClient) updateLiveIncident(ctx context.Context, num string, req TicketUpdateReq) (ServiceNowTicket, error) {
	authHdr, authVal := c.authHeader()
	sysID, err := c.resolveOrCreateIncidentSysID(ctx, num, authHdr, authVal)
	if err != nil {
		return ServiceNowTicket{}, err
	}
	stateCode := "2"
	if strings.EqualFold(req.Status, "RESOLVED") {
		stateCode = "6"
	}
	endpoint := fmt.Sprintf("%s/api/now/table/incident/%s", c.instanceURL, sysID)
	payload := map[string]any{
		"state":       stateCode,
		"close_code":  "Solved (Work Around)",
		"close_notes": req.ResolutionNote,
		"work_notes":  "Verified via Kramik AI Spoken Read-Back Gate: " + req.ResolutionNote,
	}
	if _, err := doJSONRequest(ctx, c.http, http.MethodPatch, endpoint, authHdr, authVal, payload); err != nil {
		return ServiceNowTicket{}, err
	}
	return ServiceNowTicket{
		TicketNumber:   num,
		SysID:          sysID,
		State:          req.Status,
		ResolutionNote: req.ResolutionNote,
		Source:         "SERVICENOW_LIVE_PDI",
		LiveURL:        fmt.Sprintf("%s/nav_to.do?uri=incident.do?sys_id=%s", c.instanceURL, sysID),
		UpdatedAt:      time.Now().UTC().Format(time.RFC3339),
	}, nil
}

func (c *ServiceNowClient) resolveOrCreateIncidentSysID(ctx context.Context, num, authHdr, authVal string) (string, error) {
	qURL := fmt.Sprintf("%s/api/now/table/incident?sysparm_query=%s&sysparm_limit=1&sysparm_fields=sys_id,number",
		c.instanceURL, url.QueryEscape("number="+num))
	body, err := doJSONRequest(ctx, c.http, http.MethodGet, qURL, authHdr, authVal, nil)
	if err != nil {
		return "", err
	}
	var listResp struct {
		Result []struct {
			SysID string `json:"sys_id"`
		} `json:"result"`
	}
	if err := json.Unmarshal(body, &listResp); err == nil && len(listResp.Result) > 0 && listResp.Result[0].SysID != "" {
		return listResp.Result[0].SysID, nil
	}
	createURL := fmt.Sprintf("%s/api/now/table/incident", c.instanceURL)
	createBody, err := doJSONRequest(ctx, c.http, http.MethodPost, createURL, authHdr, authVal, map[string]any{
		"number":            num,
		"short_description": "Kramik AI Field Incident · " + num,
		"urgency":           "1",
		"impact":            "2",
	})
	if err != nil {
		return "", err
	}
	var createResp struct {
		Result struct {
			SysID string `json:"sys_id"`
		} `json:"result"`
	}
	if err := json.Unmarshal(createBody, &createResp); err != nil || createResp.Result.SysID == "" {
		return "", fmt.Errorf("servicenow sys_id missing in response")
	}
	return createResp.Result.SysID, nil
}

func (c *ServiceNowClient) authHeader() (string, string) {
	if c.token != "" {
		return "Authorization", "Bearer " + c.token
	}
	if c.user != "" && c.password != "" {
		cred := base64.StdEncoding.EncodeToString([]byte(c.user + ":" + c.password))
		return "Authorization", "Basic " + cred
	}
	return "", ""
}

func (c *ServiceNowClient) persistLocal(ctx context.Context, patch ServiceNowTicket) ServiceNowTicket {
	c.mu.Lock()
	defer c.mu.Unlock()
	t, ok := c.tickets[patch.TicketNumber]
	if !ok {
		t = ServiceNowTicket{TicketNumber: patch.TicketNumber, SysID: "sandbox-" + patch.TicketNumber}
	}
	if patch.SysID != "" {
		t.SysID = patch.SysID
	}
	t.State = patch.State
	t.ResolutionNote = patch.ResolutionNote
	t.Source = patch.Source
	t.LiveURL = patch.LiveURL
	t.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	c.tickets[patch.TicketNumber] = t
	if c.store != nil {
		if raw, err := json.Marshal(c.tickets); err == nil {
			_ = c.store.SaveERPState(ctx, snowStateKey, raw)
		}
	}
	return t
}

func doJSONRequest(ctx context.Context, client *http.Client, method, endpoint, authHdr, authVal string, payload any) ([]byte, error) {
	var reader io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			return nil, err
		}
		reader = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, reader)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Content-Type", "application/json")
	if authHdr != "" && authVal != "" {
		req.Header.Set(authHdr, authVal)
	}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("upstream status %d: %s", resp.StatusCode, string(body))
	}
	return body, nil
}
