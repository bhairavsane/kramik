package connectors

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/store"
)

func TestSAPAndServiceNowSandboxConnectors(t *testing.T) {
	st, err := store.NewBoltStore(filepath.Join(t.TempDir(), "erp.db"))
	if err != nil {
		t.Fatalf("bolt open: %v", err)
	}
	defer st.Close()

	reg := NewRegistry(config.Config{ERPMode: "sandbox"}, st)
	ctx := context.Background()

	inv, err := reg.SAP.CheckInventory(ctx, "SKU-IGBT-402", "PLANT-PUNE-02")
	if err != nil || inv.Available != 6 {
		t.Fatalf("expected 6 IGBT units, got %+v, err=%v", inv, err)
	}

	wo, err := reg.SAP.CreateWorkOrder(ctx, WorkOrderReq{
		EquipmentID: "INV-BLR-04",
		FaultCode:   "E04",
		Priority:    "HIGH",
		Summary:     "DC bus overvoltage IGBT check",
	})
	if err != nil || !strings.HasPrefix(wo.WorkOrderID, "SAP-WO-") {
		t.Fatalf("unexpected work order: %+v, err=%v", wo, err)
	}

	res, err := reg.SAP.ReserveSparePart(ctx, ReserveReq{
		PartSKU:     "SKU-IGBT-402",
		Quantity:    1,
		EquipmentID: "INV-BLR-04",
		PlantCode:   "PLANT-PUNE-02",
	})
	if err != nil || res.Remaining != 5 {
		t.Fatalf("expected remaining=5 after reserve, got %+v, err=%v", res, err)
	}

	if _, err := reg.SAP.ReserveSparePart(ctx, ReserveReq{PartSKU: "SKU-FAN-80MM", Quantity: 99}); err == nil {
		t.Fatalf("expected insufficient stock error")
	}

	ticket, err := reg.ServiceNow.UpdateTicket(ctx, TicketUpdateReq{
		TicketNumber:   "INC0041902",
		Status:         "RESOLVED",
		ResolutionNote: "Replaced SKU-IGBT-402 after LOTO",
	})
	if err != nil || ticket.State != "RESOLVED" {
		t.Fatalf("expected RESOLVED ticket, got %+v, err=%v", ticket, err)
	}

	voucher, err := reg.Tally.BuildMaterialOutwardVoucher("PLANT-PUNE-02", "SKU-IGBT-402", 1, res.ReservationID)
	if err != nil || !strings.Contains(voucher.XMLPayload, "<STOCKITEMNAME>SKU-IGBT-402</STOCKITEMNAME>") {
		t.Fatalf("unexpected tally voucher: %+v, err=%v", voucher, err)
	}
}
