package connectors

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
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
	UpdatedAt      string `json:"updated_at"`
}

type TicketUpdateReq struct {
	TicketNumber   string `json:"ticket_number"`
	Status         string `json:"status"`
	ResolutionNote string `json:"resolution_note"`
}

// ServiceNowClient updates Field Service Management tickets in live or sandbox mode.
type ServiceNowClient struct {
	mu          sync.Mutex
	mode        string
	instanceURL string
	token       string
	store       store.Store
	http        *http.Client
	tickets     map[string]ServiceNowTicket
}

func NewServiceNowClient(mode, instanceURL, token string, st store.Store, httpClient *http.Client) *ServiceNowClient {
	c := &ServiceNowClient{
		mode:        mode,
		instanceURL: strings.TrimRight(instanceURL, "/"),
		token:       token,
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
	if c.mode == "live" && c.instanceURL != "" {
		endpoint := fmt.Sprintf("%s/api/now/table/wm_order/%s", c.instanceURL, num)
		auth := ""
		if c.token != "" {
			auth = "Bearer " + c.token
		}
		if _, err := doJSONRequest(ctx, c.http, http.MethodPatch, endpoint, "Authorization", auth, map[string]any{
			"state":       req.Status,
			"close_notes": req.ResolutionNote,
		}); err != nil {
			return ServiceNowTicket{}, err
		}
		return ServiceNowTicket{TicketNumber: num, State: req.Status, ResolutionNote: req.ResolutionNote}, nil
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	t, ok := c.tickets[num]
	if !ok {
		t = ServiceNowTicket{TicketNumber: num, SysID: "sandbox-" + num}
	}
	t.State = req.Status
	t.ResolutionNote = req.ResolutionNote
	t.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	c.tickets[num] = t
	if c.store != nil {
		if raw, err := json.Marshal(c.tickets); err == nil {
			_ = c.store.SaveERPState(ctx, snowStateKey, raw)
		}
	}
	return t, nil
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
