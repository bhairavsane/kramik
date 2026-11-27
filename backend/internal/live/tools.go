package live

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"google.golang.org/genai"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/rag"
	"kramik-ai/backend/internal/store"
)

// ToolEmitter pushes real-time events (citations, confirmation gates, telemetry) to the client WS.
type ToolEmitter func(ev ServerEvent)

// Dispatcher executes Gemini Live tool calls against RAG, Connectors, Store, and SafetyGate.
type Dispatcher struct {
	RAG        *rag.Pipeline
	Connectors *connectors.Registry
	Store      store.Store
	Gate       *SafetyGate
}

// GeminiTools returns all 7 function declarations required by INTEGRATIONS.md.
func GeminiTools() []*genai.Tool {
	return []*genai.Tool{{
		FunctionDeclarations: []*genai.FunctionDeclaration{
			fnDecl("search_technical_manuals", "Search OEM manuals and SOPs using English technical keywords.", map[string]*genai.Schema{
				"query":           strSchema("Expanded English technical search query including fault codes"),
				"equipment_model": strSchema("Optional equipment model or family filter"),
			}, []string{"query"}),
			fnDecl("check_sap_inventory", "Check spare part stock availability in SAP MM.", map[string]*genai.Schema{
				"part_sku":   strSchema("Material SKU e.g. SKU-IGBT-402"),
				"plant_code": strSchema("Plant code e.g. PLANT-PUNE-02"),
			}, []string{"part_sku", "plant_code"}),
			fnDecl("create_sap_work_order", "Create an SAP PM Maintenance Work Order (requires Read-Back Gate).", map[string]*genai.Schema{
				"equipment_id": strSchema("Equipment asset ID e.g. INV-BLR-04"),
				"fault_code":   strSchema("Fault code e.g. E04"),
				"priority":     enumSchema("Priority", []string{"HIGH", "MEDIUM", "LOW"}),
				"summary":      strSchema("Short maintenance order description"),
			}, []string{"equipment_id", "fault_code", "priority", "summary"}),
			fnDecl("reserve_sap_spare_part", "Reserve spare part stock in SAP MM (requires Read-Back Gate).", map[string]*genai.Schema{
				"part_sku":     strSchema("Material SKU"),
				"quantity":     {Type: genai.TypeInteger, Description: "Quantity to reserve"},
				"equipment_id": strSchema("Target equipment asset ID"),
				"plant_code":   strSchema("Plant code"),
			}, []string{"part_sku", "quantity", "equipment_id", "plant_code"}),
			fnDecl("update_servicenow_ticket", "Update ServiceNow FSM incident state (requires Read-Back Gate).", map[string]*genai.Schema{
				"ticket_number":   strSchema("Ticket number e.g. INC0041902"),
				"status":          enumSchema("Target status", []string{"IN_PROGRESS", "RESOLVED"}),
				"resolution_note": strSchema("Resolution note"),
			}, []string{"ticket_number", "status", "resolution_note"}),
			fnDecl("confirm_pending_action", "Confirm or cancel a pending Read-Back Safety Gate action by voice.", map[string]*genai.Schema{
				"action_id": strSchema("Pending action ID"),
				"approved":  {Type: genai.TypeBoolean, Description: "True if technician confirmed, false if cancelled"},
			}, []string{"action_id", "approved"}),
			fnDecl("capture_field_insight", "Record a newly discovered field fix into the Spoken Knowledge Flywheel.", map[string]*genai.Schema{
				"equipment_model":  strSchema("Equipment model"),
				"symptom":          strSchema("Observed fault symptom"),
				"root_cause":       strSchema("Identified root cause"),
				"resolution_steps": strSchema("Step-by-step verified fix"),
			}, []string{"equipment_model", "symptom", "root_cause", "resolution_steps"}),
		},
	}}
}

// Execute runs a named tool call and emits any side-channel UI events.
func (d *Dispatcher) Execute(ctx context.Context, tenantID, techID, name string, args map[string]any, emit ToolEmitter) map[string]any {
	switch name {
	case "search_technical_manuals":
		return d.runSearch(ctx, tenantID, args, emit)
	case "check_sap_inventory":
		sku, plant := strArg(args, "part_sku"), orDefault(strArg(args, "plant_code"), "PLANT-PUNE-02")
		item, err := d.Connectors.SAP.CheckInventory(ctx, sku, plant)
		if err != nil {
			return map[string]any{"error": err.Error()}
		}
		return map[string]any{"inventory": item}
	case "create_sap_work_order":
		return d.holdWorkOrder(tenantID, techID, args, emit)
	case "reserve_sap_spare_part":
		return d.holdReservation(tenantID, techID, args, emit)
	case "update_servicenow_ticket":
		return d.holdServiceNow(tenantID, techID, args, emit)
	case "confirm_pending_action":
		return d.runConfirm(ctx, args, emit)
	case "capture_field_insight":
		return d.runCaptureInsight(ctx, tenantID, techID, args)
	default:
		return map[string]any{"error": "unknown tool: " + name}
	}
}

func (d *Dispatcher) runSearch(ctx context.Context, tenantID string, args map[string]any, emit ToolEmitter) map[string]any {
	matches, ms, err := d.RAG.Search(ctx, tenantID, strArg(args, "query"), "", 4)
	if err != nil {
		return map[string]any{"error": err.Error()}
	}
	citations := make([]Citation, 0, len(matches))
	results := make([]map[string]any, 0, len(matches))
	for _, m := range matches {
		citations = append(citations, Citation{
			DocID: m.Chunk.DocID, ManualTitle: m.Chunk.ManualTitle, PageNumber: m.Chunk.PageNumber,
			Section: m.Chunk.Section, SafetyLevel: m.Chunk.SafetyLevel, Excerpt: m.Chunk.Text, Score: m.Score,
		})
		results = append(results, map[string]any{
			"manual_title": m.Chunk.ManualTitle, "page_number": m.Chunk.PageNumber,
			"section": m.Chunk.Section, "safety_level": m.Chunk.SafetyLevel, "text": m.Chunk.Text,
		})
	}
	if emit != nil {
		emit(ServerEvent{Type: "telemetry", PineconeMs: ms})
		if len(citations) > 0 {
			emit(ServerEvent{Type: "rag.citations", Citations: citations, PineconeMs: ms})
		}
	}
	return map[string]any{"matches": results, "pinecone_ms": ms}
}

func (d *Dispatcher) holdWorkOrder(tenantID, techID string, args map[string]any, emit ToolEmitter) map[string]any {
	req := connectors.WorkOrderReq{
		EquipmentID: strArg(args, "equipment_id"), FaultCode: strArg(args, "fault_code"),
		Priority: orDefault(strArg(args, "priority"), "HIGH"), Summary: strArg(args, "summary"),
	}
	summary := fmt.Sprintf("Create SAP PM Work Order for %s (Fault %s, Priority %s)", req.EquipmentID, req.FaultCode, req.Priority)
	return d.holdAction("SAP_PM", "CREATE_WORK_ORDER", summary, tenantID, techID, args, emit, func(ctx context.Context) (string, map[string]any, error) {
		res, err := d.Connectors.SAP.CreateWorkOrder(ctx, req)
		return res.WorkOrderID, map[string]any{"work_order": res}, err
	})
}

func (d *Dispatcher) holdReservation(tenantID, techID string, args map[string]any, emit ToolEmitter) map[string]any {
	qty := intArg(args, "quantity", 1)
	sku, eq, plant := strArg(args, "part_sku"), strArg(args, "equipment_id"), orDefault(strArg(args, "plant_code"), "PLANT-PUNE-02")
	summary := fmt.Sprintf("Reserve %dx %s in %s for %s", qty, sku, plant, eq)
	return d.holdAction("SAP_MM", "RESERVE_SPARE_PART", summary, tenantID, techID, args, emit, func(ctx context.Context) (string, map[string]any, error) {
		res, err := d.Connectors.SAP.ReserveSparePart(ctx, connectors.ReserveReq{PartSKU: sku, Quantity: qty, EquipmentID: eq, PlantCode: plant})
		if err != nil {
			return "", nil, err
		}
		voucher, _ := d.Connectors.Tally.BuildMaterialOutwardVoucher(plant, sku, qty, res.ReservationID)
		return res.ReservationID, map[string]any{"reservation": res, "tally_voucher": voucher}, nil
	})
}

func (d *Dispatcher) holdServiceNow(tenantID, techID string, args map[string]any, emit ToolEmitter) map[string]any {
	req := connectors.TicketUpdateReq{
		TicketNumber: strArg(args, "ticket_number"), Status: orDefault(strArg(args, "status"), "RESOLVED"), ResolutionNote: strArg(args, "resolution_note"),
	}
	summary := fmt.Sprintf("Update ServiceNow %s -> %s", req.TicketNumber, req.Status)
	return d.holdAction("SERVICENOW_FSM", "UPDATE_TICKET", summary, tenantID, techID, args, emit, func(ctx context.Context) (string, map[string]any, error) {
		t, err := d.Connectors.ServiceNow.UpdateTicket(ctx, req)
		return t.TicketNumber, map[string]any{"ticket": t}, err
	})
}

func (d *Dispatcher) holdAction(system, op, summary, tenantID, techID string, payload map[string]any, emit ToolEmitter, exec GateExecutor) map[string]any {
	p := d.Gate.Hold(PendingAction{
		System: system, Operation: op, Summary: summary, Payload: payload, TenantID: tenantID, TechnicianID: techID,
	}, exec)
	if emit != nil {
		emit(ServerEvent{
			Type: "action.confirm_required", ActionID: p.ActionID, System: system, Operation: op,
			Summary: summary, Payload: payload, ExpiresInSec: int(GateTTL.Seconds()),
		})
	}
	return map[string]any{
		"status": "PENDING_CONFIRMATION", "action_id": p.ActionID, "summary": summary,
		"instruction": "Read back the exact parameters aloud and ask: Kya main ise confirm karoon? Wait for user confirmation via confirm_pending_action.",
	}
}

func (d *Dispatcher) runConfirm(ctx context.Context, args map[string]any, emit ToolEmitter) map[string]any {
	actionID := strArg(args, "action_id")
	if actionID == "" {
		actionID = d.Gate.LatestPendingID()
	}
	decision := "ABORTED"
	if approved, _ := args["approved"].(bool); approved {
		decision = "CONFIRMED"
	}
	out, err := d.Gate.Decide(ctx, actionID, decision)
	if err != nil {
		return map[string]any{"status": out.Status, "error": err.Error()}
	}
	if emit != nil {
		emit(ServerEvent{Type: "action.executed", ActionID: out.ActionID, System: out.System, Operation: out.Operation, Status: out.Status, ReferenceID: out.ReferenceID, Details: out.Details})
	}
	return map[string]any{"status": out.Status, "action_id": out.ActionID, "reference_id": out.ReferenceID, "details": out.Details}
}

func (d *Dispatcher) runCaptureInsight(ctx context.Context, tenantID, techID string, args map[string]any) map[string]any {
	ins := store.FieldInsight{
		ID: "ins_" + uuid.NewString()[:8], TenantID: tenantID, TechnicianID: techID,
		EquipmentModel: strArg(args, "equipment_model"), Symptom: strArg(args, "symptom"),
		RootCause: strArg(args, "root_cause"), ResolutionSteps: strArg(args, "resolution_steps"),
		Language: "hinglish", Status: "PENDING_REVIEW", CreatedAt: time.Now().UTC(),
	}
	if err := d.Store.SaveInsight(ctx, ins); err != nil {
		return map[string]any{"error": err.Error()}
	}
	return map[string]any{"status": "PENDING_REVIEW", "insight_id": ins.ID}
}

func fnDecl(name, desc string, props map[string]*genai.Schema, req []string) *genai.FunctionDeclaration {
	return &genai.FunctionDeclaration{Name: name, Description: desc, Parameters: &genai.Schema{Type: genai.TypeObject, Properties: props, Required: req}}
}
func strSchema(desc string) *genai.Schema { return &genai.Schema{Type: genai.TypeString, Description: desc} }
func enumSchema(desc string, vals []string) *genai.Schema {
	return &genai.Schema{Type: genai.TypeString, Description: desc, Format: "enum", Enum: vals}
}
func strArg(m map[string]any, k string) string {
	v, _ := m[k].(string)
	return strings.TrimSpace(v)
}
func intArg(m map[string]any, k string, def int) int {
	switch v := m[k].(type) {
	case float64:
		return int(v)
	case int:
		return v
	default:
		return def
	}
}
func orDefault(v, def string) string {
	if v == "" {
		return def
	}
	return v
}
