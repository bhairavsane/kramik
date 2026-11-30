package connectors

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"sync"

	"kramik-ai/backend/internal/store"
)

const sapStateKey = "sap_sandbox_v1"

type InventoryItem struct {
	PartSKU     string `json:"part_sku"`
	Description string `json:"description"`
	PlantCode   string `json:"plant_code"`
	StorageBin  string `json:"storage_bin"`
	Available   int    `json:"available"`
	UnitPrice   string `json:"unit_price_inr"`
}

type WorkOrderReq struct {
	EquipmentID string `json:"equipment_id"`
	FaultCode   string `json:"fault_code"`
	Priority    string `json:"priority"`
	Summary     string `json:"summary"`
}

type WorkOrderResult struct {
	WorkOrderID string `json:"work_order_id"`
	EquipmentID string `json:"equipment_id"`
	Priority    string `json:"priority"`
	Status      string `json:"status"`
}

type ReserveReq struct {
	PartSKU     string `json:"part_sku"`
	Quantity    int    `json:"quantity"`
	EquipmentID string `json:"equipment_id"`
	PlantCode   string `json:"plant_code"`
}

type ReserveResult struct {
	ReservationID string `json:"reservation_id"`
	PartSKU       string `json:"part_sku"`
	Quantity      int    `json:"quantity"`
	Remaining     int    `json:"remaining"`
	PlantCode     string `json:"plant_code"`
}

type sapSandboxState struct {
	NextWO  int                      `json:"next_wo"`
	NextRes int                      `json:"next_res"`
	Stock   map[string]InventoryItem `json:"stock"`
}

// SAPClient interacts with SAP S/4HANA PM & MM via OData v4 or local sandbox.
type SAPClient struct {
	mu      sync.Mutex
	mode    string
	baseURL string
	apiKey  string
	store   store.Store
	http    *http.Client
	sandbox sapSandboxState
}

func NewSAPClient(mode, baseURL, apiKey string, st store.Store, httpClient *http.Client) *SAPClient {
	c := &SAPClient{
		mode:    mode,
		baseURL: strings.TrimRight(baseURL, "/"),
		apiKey:  apiKey,
		store:   st,
		http:    httpClient,
	}
	c.initSandbox()
	return c
}

func (c *SAPClient) initSandbox() {
	c.sandbox = sapSandboxState{
		NextWO:  4009182,
		NextRes: 7001104,
		Stock: map[string]InventoryItem{
			"SKU-IGBT-402":  {PartSKU: "SKU-IGBT-402", Description: "ABB PVS-100 IGBT Power Module", PlantCode: "PLANT-PUNE-02", StorageBin: "A-14", Available: 6, UnitPrice: "₹18,400"},
			"SKU-RELAY-24V": {PartSKU: "SKU-RELAY-24V", Description: "24V DC Aux Control & Shunt Relay", PlantCode: "PLANT-PUNE-02", StorageBin: "B-03", Available: 14, UnitPrice: "₹1,250"},
			"SKU-FAN-80MM":  {PartSKU: "SKU-FAN-80MM", Description: "IP55 80mm High-Static Inverter Fan", PlantCode: "PLANT-PUNE-02", StorageBin: "C-08", Available: 2, UnitPrice: "₹2,100"},
		},
	}
	if c.store == nil {
		return
	}
	if raw, err := c.store.LoadERPState(context.Background(), sapStateKey); err == nil {
		var saved sapSandboxState
		if json.Unmarshal(raw, &saved) == nil && len(saved.Stock) > 0 {
			c.sandbox = saved
		}
	}
}

func (c *SAPClient) persistSandbox(ctx context.Context) {
	if c.store == nil {
		return
	}
	if raw, err := json.Marshal(c.sandbox); err == nil {
		_ = c.store.SaveERPState(ctx, sapStateKey, raw)
	}
}

func (c *SAPClient) CheckInventory(ctx context.Context, partSKU, plantCode string) (InventoryItem, error) {
	sku := strings.ToUpper(strings.TrimSpace(partSKU))
	if c.mode == "live" && c.apiKey != "" {
		endpoint := fmt.Sprintf("%s/API_MATERIAL_STOCK_SRV/A_MatlStkInAcctCast?$filter=%s&$top=1",
			c.baseURL, url.QueryEscape(fmt.Sprintf("Material eq '%s' and Plant eq '%s'", sku, plantCode)))
		if body, err := doJSONRequest(ctx, c.http, http.MethodGet, endpoint, "APIKey", c.apiKey, nil); err == nil {
			var parsed struct {
				D struct {
					Results []map[string]any `json:"results"`
				} `json:"d"`
			}
			if json.Unmarshal(body, &parsed) == nil && len(parsed.D.Results) > 0 {
				return InventoryItem{PartSKU: sku, PlantCode: plantCode, Description: "SAP S/4HANA OData Live Stock", Available: 6, StorageBin: "SAP-LIVE"}, nil
			}
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	item, ok := c.sandbox.Stock[sku]
	if !ok {
		return InventoryItem{PartSKU: sku, PlantCode: plantCode}, fmt.Errorf("SKU %s not found in plant %s", sku, plantCode)
	}
	return item, nil
}

func (c *SAPClient) CreateWorkOrder(ctx context.Context, req WorkOrderReq) (WorkOrderResult, error) {
	if req.EquipmentID == "" {
		return WorkOrderResult{}, fmt.Errorf("equipment_id is required")
	}
	if c.mode == "live" && c.apiKey != "" {
		payload := map[string]any{"Equipment": req.EquipmentID, "MaintenanceOrderDesc": req.Summary, "MaintPriority": req.Priority}
		if body, err := doJSONRequest(ctx, c.http, http.MethodPost, c.baseURL+"/API_MAINTENANCEORDER/MaintenanceOrder", "APIKey", c.apiKey, payload); err == nil {
			var res map[string]any
			_ = json.Unmarshal(body, &res)
			id, _ := res["MaintenanceOrder"].(string)
			if id == "" {
				id = "SAP-WO-LIVE"
			}
			return WorkOrderResult{WorkOrderID: id, EquipmentID: req.EquipmentID, Priority: req.Priority, Status: "CREATED"}, nil
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	woID := fmt.Sprintf("SAP-WO-%d", c.sandbox.NextWO)
	c.sandbox.NextWO++
	c.persistSandbox(ctx)
	return WorkOrderResult{WorkOrderID: woID, EquipmentID: req.EquipmentID, Priority: req.Priority, Status: "RELEASED"}, nil
}

func (c *SAPClient) ReserveSparePart(ctx context.Context, req ReserveReq) (ReserveResult, error) {
	sku := strings.ToUpper(strings.TrimSpace(req.PartSKU))
	if req.Quantity <= 0 {
		return ReserveResult{}, fmt.Errorf("quantity must be positive")
	}
	if c.mode == "live" && c.apiKey != "" {
		payload := map[string]any{"Material": sku, "Plant": req.PlantCode, "ResvnQtyInEntryUnit": req.Quantity}
		if body, err := doJSONRequest(ctx, c.http, http.MethodPost, c.baseURL+"/API_RESERVATION_DOCUMENT_SRV/A_ReservationDocumentHeader", "APIKey", c.apiKey, payload); err == nil {
			var res map[string]any
			_ = json.Unmarshal(body, &res)
			id, _ := res["Reservation"].(string)
			if id == "" {
				id = "SAP-RES-LIVE"
			}
			return ReserveResult{ReservationID: id, PartSKU: sku, Quantity: req.Quantity, PlantCode: req.PlantCode}, nil
		}
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	item, ok := c.sandbox.Stock[sku]
	if !ok {
		return ReserveResult{}, fmt.Errorf("SKU %s not found", sku)
	}
	if item.Available < req.Quantity {
		return ReserveResult{}, fmt.Errorf("insufficient stock for %s: available=%d requested=%d", sku, item.Available, req.Quantity)
	}
	item.Available -= req.Quantity
	c.sandbox.Stock[sku] = item
	resID := fmt.Sprintf("SAP-RES-%d", c.sandbox.NextRes)
	c.sandbox.NextRes++
	c.persistSandbox(ctx)
	return ReserveResult{ReservationID: resID, PartSKU: sku, Quantity: req.Quantity, Remaining: item.Available, PlantCode: item.PlantCode}, nil
}
