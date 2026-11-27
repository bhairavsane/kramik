package live

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/store"
)

func TestSafetyGateStateTransitions(t *testing.T) {
	st, err := store.NewBoltStore(filepath.Join(t.TempDir(), "gate.db"))
	if err != nil {
		t.Fatalf("bolt open: %v", err)
	}
	defer st.Close()

	now := time.Date(2026, 11, 27, 10, 0, 0, 0, time.UTC)
	gate := NewSafetyGate(st, func() time.Time { return now })
	ctx := context.Background()

	// 1. CONFIRMED path
	p1 := gate.Hold(PendingAction{
		System: "SAP_PM", Operation: "CREATE_WORK_ORDER", Summary: "WO for INV-BLR-04",
		TenantID: "plant-pune-02", TechnicianID: "TECH-104",
	}, func(_ context.Context) (string, map[string]any, error) {
		return "SAP-WO-4009182", map[string]any{"ok": true}, nil
	})

	out, err := gate.Decide(ctx, p1.ActionID, "CONFIRMED")
	if err != nil || out.Status != "SUCCESS" || out.ReferenceID != "SAP-WO-4009182" {
		t.Fatalf("expected SUCCESS on confirm, got %+v, err=%v", out, err)
	}

	// Double decision must fail
	if _, err := gate.Decide(ctx, p1.ActionID, "CONFIRMED"); err == nil {
		t.Fatalf("expected error on duplicate decision")
	}

	// 2. ABORTED path (executor must NOT run)
	executed := false
	p2 := gate.Hold(PendingAction{System: "SAP_MM", Operation: "RESERVE_SPARE_PART"}, func(_ context.Context) (string, map[string]any, error) {
		executed = true
		return "BAD", nil, nil
	})
	out2, err := gate.Decide(ctx, p2.ActionID, "ABORTED")
	if err != nil || out2.Status != "ABORTED" || executed {
		t.Fatalf("expected ABORTED without execution, got %+v executed=%v err=%v", out2, executed, err)
	}

	// 3. EXPIRED path after 31 seconds
	p3 := gate.Hold(PendingAction{System: "SERVICENOW_FSM", Operation: "UPDATE_TICKET"}, func(_ context.Context) (string, map[string]any, error) {
		return "BAD", nil, nil
	})
	now = now.Add(31 * time.Second)
	expired := gate.ExpireStale(ctx)
	if len(expired) != 1 || expired[0].ActionID != p3.ActionID || expired[0].Status != "EXPIRED" {
		t.Fatalf("expected 1 expired action, got %+v", expired)
	}

	audits, err := st.ListAudits(ctx)
	if err != nil || len(audits) != 3 {
		t.Fatalf("expected 3 audit logs, got %d (err=%v)", len(audits), err)
	}
}

func TestDispatcherInterceptsMutatingTools(t *testing.T) {
	st, err := store.NewBoltStore(filepath.Join(t.TempDir(), "disp.db"))
	if err != nil {
		t.Fatalf("bolt open: %v", err)
	}
	defer st.Close()

	reg := connectors.NewRegistry(config.Config{ERPMode: "sandbox"}, st)
	gate := NewSafetyGate(st, time.Now)
	disp := &Dispatcher{Connectors: reg, Store: st, Gate: gate}

	var emitted []ServerEvent
	emit := func(ev ServerEvent) { emitted = append(emitted, ev) }

	res := disp.Execute(context.Background(), "plant-pune-02", "TECH-104", "reserve_sap_spare_part", map[string]any{
		"part_sku": "SKU-IGBT-402", "quantity": 1, "equipment_id": "INV-BLR-04", "plant_code": "PLANT-PUNE-02",
	}, emit)

	if res["status"] != "PENDING_CONFIRMATION" || len(emitted) != 1 || emitted[0].Type != "action.confirm_required" {
		t.Fatalf("expected PENDING_CONFIRMATION + action.confirm_required, got res=%+v emitted=%+v", res, emitted)
	}

	// Stock must not decrement before confirmation
	inv, _ := reg.SAP.CheckInventory(context.Background(), "SKU-IGBT-402", "PLANT-PUNE-02")
	if inv.Available != 6 {
		t.Fatalf("expected unconfirmed reserve to keep stock at 6, got %d", inv.Available)
	}

	// Voice confirmation executes reservation and decrements stock
	conf := disp.Execute(context.Background(), "plant-pune-02", "TECH-104", "confirm_pending_action", map[string]any{
		"action_id": res["action_id"], "approved": true,
	}, emit)
	if conf["status"] != "SUCCESS" {
		t.Fatalf("expected SUCCESS on voice confirm, got %+v", conf)
	}
	invAfter, _ := reg.SAP.CheckInventory(context.Background(), "SKU-IGBT-402", "PLANT-PUNE-02")
	if invAfter.Available != 5 {
		t.Fatalf("expected stock=5 after confirm, got %d", invAfter.Available)
	}
}
