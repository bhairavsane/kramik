package api

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/live"
	"kramik-ai/backend/internal/rag"
	"kramik-ai/backend/internal/store"
)

func setupTestServer(t *testing.T) (*httptest.Server, store.Store) {
	t.Helper()
	st, err := store.NewBoltStore(filepath.Join(t.TempDir(), "api.db"))
	if err != nil {
		t.Fatalf("bolt open: %v", err)
	}
	t.Cleanup(func() { _ = st.Close() })

	cfg := config.Config{ERPMode: "sandbox", AllowedOrigin: "*"}
	pipe := &rag.Pipeline{
		Embedder: rag.NewEmbedder(context.Background(), "", "text-embedding-004"),
		Index:    rag.NewLocalIndex(),
		Store:    st,
	}
	if err := pipe.SeedFromFile(context.Background(), "plant-pune-02", filepath.Join("..", "..", "seed_data", "sample_manuals.json")); err != nil {
		t.Fatalf("seed manuals: %v", err)
	}
	regs := connectors.NewRegistry(cfg, st)
	h := &Handler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs}
	ws := &WSHandler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs}
	srv := httptest.NewServer(NewRouter(h, ws))
	t.Cleanup(srv.Close)
	return srv, st
}

func TestRESTEndpointsAndFlywheelApproval(t *testing.T) {
	srv, st := setupTestServer(t)
	_ = st.SaveInsight(context.Background(), store.FieldInsight{
		ID: "ins-demo-1", TenantID: "plant-pune-02", TechnicianID: "TECH-104",
		EquipmentModel: "ABB PVS-100", Symptom: "E04 trip", RootCause: "Loose lug",
		ResolutionSteps: "Torque to 2.5 Nm", Status: "PENDING_REVIEW", CreatedAt: time.Now().UTC(),
	})

	resp, err := http.Get(srv.URL + "/api/health")
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("health failed: resp=%v err=%v", resp, err)
	}
	_ = resp.Body.Close()

	appResp, err := http.Post(srv.URL+"/api/insights/ins-demo-1/approve", "application/json", nil)
	if err != nil || appResp.StatusCode != 200 {
		t.Fatalf("approve insight failed: resp=%v err=%v", appResp, err)
	}
	_ = appResp.Body.Close()

	ins, err := st.GetInsight(context.Background(), "ins-demo-1")
	if err != nil || ins.Status != "APPROVED" {
		t.Fatalf("expected APPROVED insight, got %+v, err=%v", ins, err)
	}
}

func TestWebSocketHinglishRAGAndReadBackGateE2E(t *testing.T) {
	srv, _ := setupTestServer(t)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws/live"
	conn, _, err := websocket.Dial(ctx, wsURL, nil)
	if err != nil {
		t.Fatalf("ws dial: %v", err)
	}
	defer conn.CloseNow()

	readEv := func() live.ServerEvent {
		_, raw, err := conn.Read(ctx)
		if err != nil {
			t.Fatalf("ws read: %v", err)
		}
		var ev live.ServerEvent
		_ = json.Unmarshal(raw, &ev)
		return ev
	}

	if ev := readEv(); ev.Type != "session.ready" {
		t.Fatalf("expected session.ready, got %+v", ev)
	}

	// 1. Send Hinglish query -> RAG citation response
	_ = conn.Write(ctx, websocket.MessageText, []byte(`{"type":"text.turn","text":"ABB PVS-100 inverter mein E04 fault aa raha hai"}`))
	var gotCitation bool
	for i := 0; i < 6; i++ {
		ev := readEv()
		if ev.Type == "rag.citations" && len(ev.Citations) > 0 {
			gotCitation = true
		}
		if ev.Type == "transcript.agent" {
			break
		}
	}
	if !gotCitation {
		t.Fatalf("expected grounded rag.citations event")
	}

	// 2. Request SAP Work Order -> Read-Back Safety Gate holds execution
	_ = conn.Write(ctx, websocket.MessageText, []byte(`{"type":"text.turn","text":"SAP mein work order create karo"}`))
	var actionID string
	for i := 0; i < 6; i++ {
		ev := readEv()
		if ev.Type == "action.confirm_required" {
			actionID = ev.ActionID
		}
		if ev.Type == "transcript.agent" {
			break
		}
	}
	if actionID == "" {
		t.Fatalf("expected action.confirm_required with actionID")
	}

	// 3. Confirm by voice -> SAP Work Order executes
	_ = conn.Write(ctx, websocket.MessageText, []byte(`{"type":"text.turn","text":"Haan confirm karo"}`))
	var refID string
	for i := 0; i < 6; i++ {
		ev := readEv()
		if ev.Type == "action.executed" {
			refID = ev.ReferenceID
		}
		if ev.Type == "transcript.agent" {
			break
		}
	}
	if !strings.HasPrefix(refID, "SAP-WO-") {
		t.Fatalf("expected SAP-WO-* execution reference, got %q", refID)
	}
}
