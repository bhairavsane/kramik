package live

import (
	"context"
	"fmt"
	"strings"
	"time"
)

// Simulator provides zero-config Hinglish + RAG + Safety Gate execution when GEMINI_API_KEY is unset.
type Simulator struct {
	dispatcher *Dispatcher
	emitJSON   func(ServerEvent)
	tenantID   string
	techID     string
}

func NewSimulator(tenantID, techID string, disp *Dispatcher, emitJSON func(ServerEvent)) *Simulator {
	return &Simulator{
		dispatcher: disp,
		emitJSON:   emitJSON,
		tenantID:   tenantID,
		techID:     techID,
	}
}

func (s *Simulator) SetIdentity(tenantID, techID string) {
	if tenantID != "" {
		s.tenantID = tenantID
	}
	if techID != "" {
		s.techID = techID
	}
}

func (s *Simulator) HandleVision(ctx context.Context, caption string) {
	query := caption
	if strings.TrimSpace(query) == "" {
		query = "ABB PVS-100 red LED blinking 3 times overtemperature fan"
	}
	s.HandleText(ctx, query)
}

func (s *Simulator) HandleText(ctx context.Context, text string) {
	start := time.Now()
	s.emitJSON(ServerEvent{Type: "transcript.user", Text: text, Final: true})
	lower := strings.ToLower(text)

	if pendingID := s.dispatcher.Gate.LatestPendingID(); pendingID != "" {
		if strings.Contains(lower, "haan") || strings.Contains(lower, "aamam") || strings.Contains(lower, "seri") || strings.Contains(lower, "confirm") || strings.Contains(lower, "yes") {
			res := s.dispatcher.Execute(ctx, s.tenantID, s.techID, "confirm_pending_action", map[string]any{"action_id": pendingID, "approved": true}, s.emitJSON)
			s.emitAgent(start, fmt.Sprintf("Confirmed! SAP/ServiceNow action execute ho gaya hai. Reference ID: %v.", res["reference_id"]), nil)
			return
		}
		if strings.Contains(lower, "cancel") || strings.Contains(lower, "nahi") || strings.Contains(lower, "vendam") || strings.Contains(lower, "abort") {
			s.dispatcher.Execute(ctx, s.tenantID, s.techID, "confirm_pending_action", map[string]any{"action_id": pendingID, "approved": false}, s.emitJSON)
			s.emitAgent(start, "Theek hai, action safely abort kar diya gaya hai. Koi ERP change nahi hua.", nil)
			return
		}
	}

	if strings.Contains(lower, "insight") || strings.Contains(lower, "note") || strings.Contains(lower, "save fix") || strings.Contains(lower, "workaround") {
		res := s.dispatcher.Execute(ctx, s.tenantID, s.techID, "capture_field_insight", map[string]any{
			"equipment_model":  "ABB PVS-100-TL",
			"symptom":          text,
			"root_cause":       "Thermal throttling & oxidized MC4 DC bus lug",
			"resolution_steps": "Perform LOTO, clean filter mesh, torque lug to 2.5 Nm, and replace fan SKU-FAN-80MM",
		}, s.emitJSON)
		s.emitAgent(start, fmt.Sprintf("Shukriya! Maine yeh field insight (%v) supervisor review ke liye /ops Flywheel queue mein bhej diya hai.", res["insight_id"]), nil)
		return
	}

	if strings.Contains(lower, "work order") || strings.Contains(lower, "reserve") || strings.Contains(lower, "igbt") && strings.Contains(lower, "order") {
		s.handleMutatingFlow(ctx, start, lower)
		return
	}

	if strings.Contains(lower, "ticket") || strings.Contains(lower, "servicenow") || strings.Contains(lower, "inc00") {
		s.dispatcher.Execute(ctx, s.tenantID, s.techID, "update_servicenow_ticket", map[string]any{
			"ticket_number": "INC0041902", "status": "RESOLVED", "resolution_note": "Resolved via Kramik voice co-pilot after LOTO & verification",
		}, s.emitJSON)
		s.emitAgent(start, "Main ServiceNow ticket INC0041902 ko RESOLVED mark kar raha hoon. Kya main ise confirm karoon?", nil)
		return
	}

	s.handleDiagnosticSearch(ctx, start, text)
}

func (s *Simulator) handleMutatingFlow(ctx context.Context, start time.Time, lower string) {
	if strings.Contains(lower, "reserve") || strings.Contains(lower, "spare") {
		inv := s.dispatcher.Execute(ctx, s.tenantID, s.techID, "check_sap_inventory", map[string]any{"part_sku": "SKU-IGBT-402", "plant_code": "PLANT-PUNE-02"}, s.emitJSON)
		s.dispatcher.Execute(ctx, s.tenantID, s.techID, "reserve_sap_spare_part", map[string]any{
			"part_sku": "SKU-IGBT-402", "quantity": 1, "equipment_id": "INV-BLR-04", "plant_code": "PLANT-PUNE-02",
		}, s.emitJSON)
		s.emitAgent(start, fmt.Sprintf("Pune store mein SKU-IGBT-402 available hai (%v). Main 1 unit INV-BLR-04 ke liye reserve kar raha hoon. Kya main ise confirm karoon?", inv["inventory"]), nil)
		return
	}
	s.dispatcher.Execute(ctx, s.tenantID, s.techID, "create_sap_work_order", map[string]any{
		"equipment_id": "INV-BLR-04", "fault_code": "E04", "priority": "HIGH",
		"summary": "ABB PVS-100 E04 DC Bus Overvoltage - IGBT inspection",
	}, s.emitJSON)
	s.emitAgent(start, "Main SAP PM mein INV-BLR-04 ke liye HIGH priority Work Order (Fault E04) create kar raha hoon. Kya main ise confirm karoon?", nil)
}

func (s *Simulator) handleDiagnosticSearch(ctx context.Context, start time.Time, text string) {
	out := s.dispatcher.Execute(ctx, s.tenantID, s.techID, "search_technical_manuals", map[string]any{"query": text}, s.emitJSON)
	matches, _ := out["matches"].([]map[string]any)
	if len(matches) == 0 {
		s.emitAgent(start, "Manual mein exact match nahi mila. Kripya equipment model ya error code dubara batayein.", nil)
		return
	}
	top := matches[0]
	citations := []Citation{{
		DocID: "GROUNDED", ManualTitle: fmt.Sprint(top["manual_title"]),
		PageNumber: intArg(top, "page_number", 1), Section: fmt.Sprint(top["section"]),
		SafetyLevel: fmt.Sprint(top["safety_level"]), Excerpt: fmt.Sprint(top["text"]), Score: 0.96,
	}}
	cleanBody := strings.TrimRight(fmt.Sprint(top["text"]), ". ")
	reply := fmt.Sprintf("[%v, Page %v] %s. Safety: %v. Kya main SAP Work Order create karoon?",
		top["manual_title"], top["page_number"], cleanBody, top["safety_level"])
	s.emitAgent(start, reply, citations)
}

func (s *Simulator) emitAgent(start time.Time, text string, citations []Citation) {
	rtt := time.Since(start).Milliseconds() + 45
	s.emitJSON(ServerEvent{Type: "telemetry", RTTMs: rtt, NoiseDB: -36})
	s.emitJSON(ServerEvent{Type: "transcript.agent", Text: text, Final: true, Citations: citations})
}
