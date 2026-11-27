package store

import (
	"context"
	"path/filepath"
	"testing"
	"time"
)

func TestBoltStoreLifecycle(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "test.db")
	st, err := NewBoltStore(dbPath)
	if err != nil {
		t.Fatalf("NewBoltStore failed: %v", err)
	}
	defer st.Close()

	ctx := context.Background()
	now := time.Date(2026, 11, 27, 9, 0, 0, 0, time.UTC)

	if err := st.SaveAudit(ctx, AuditRecord{
		ID:        "aud-1",
		ActionID:  "act-1",
		System:    "SAP_PM",
		Status:    "CONFIRMED",
		CreatedAt: now,
	}); err != nil {
		t.Fatalf("SaveAudit failed: %v", err)
	}
	audits, err := st.ListAudits(ctx)
	if err != nil || len(audits) != 1 || audits[0].ActionID != "act-1" {
		t.Fatalf("unexpected audits: %+v, err=%v", audits, err)
	}

	if err := st.SaveInsight(ctx, FieldInsight{
		ID:             "ins-1",
		EquipmentModel: "ABB PVS-100",
		Status:         "PENDING_REVIEW",
		CreatedAt:      now,
	}); err != nil {
		t.Fatalf("SaveInsight failed: %v", err)
	}
	got, err := st.GetInsight(ctx, "ins-1")
	if err != nil || got.EquipmentModel != "ABB PVS-100" {
		t.Fatalf("unexpected insight: %+v, err=%v", got, err)
	}

	if _, err := st.LoadERPState(ctx, "missing"); err != ErrNotFound {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}
}
