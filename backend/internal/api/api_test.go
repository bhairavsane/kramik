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
		Embedder: rag.NewEmbedder(context.Background(), "", "gemini-embedding-001"),
		Index:    rag.NewLocalIndex(),
		Store:    st,
	}
	if err := pipe.SeedFromFile(context.Background(), "plant-pune-02", filepath.Join("..", "..", "seed_data", "sample_manuals.json")); err != nil {
		t.Fatalf("seed manuals: %v", err)
	}
	regs := connectors.NewRegistry(cfg, st)
	tracker := NewSessionTracker()
	h := &Handler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs, Tracker: tracker}
	ws := &WSHandler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs, Tracker: tracker}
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
	_ = st.SaveInsight(context.Background(), store.FieldInsight{
		ID: "ins-demo-2", TenantID: "plant-pune-02", TechnicianID: "TECH-104",
		EquipmentModel: "Siemens 3WL", Symptom: "Shunt trip", RootCause: "Coil resistance",
		ResolutionSteps: "Check 24V coil", Status: "PENDING_REVIEW", CreatedAt: time.Now().UTC(),
	})

	resp, err := http.Get(srv.URL + "/api/health")
	if err != nil || resp.StatusCode != 200 {
		t.Fatalf("health failed: resp=%v err=%v", resp, err)
	}
	_ = resp.Body.Close()

	for _, p := range []string{"/api/livez", "/api/readyz"} {
		pr, err := http.Get(srv.URL + p)
		if err != nil || pr.StatusCode != 200 {
			t.Fatalf("probe %s failed: resp=%v err=%v", p, pr, err)
		}
		_ = pr.Body.Close()
	}

	appResp, err := http.Post(srv.URL+"/api/insights/ins-demo-1/approve", "application/json",
		strings.NewReader(`{"resolution_steps":"Verified LOTO and torque lug to 2.8 Nm"}`))
	if err != nil || appResp.StatusCode != 200 {
		t.Fatalf("approve insight failed: resp=%v err=%v", appResp, err)
	}
	_ = appResp.Body.Close()

	ins, err := st.GetInsight(context.Background(), "ins-demo-1")
	if err != nil || ins.Status != "APPROVED" || ins.ResolutionSteps != "Verified LOTO and torque lug to 2.8 Nm" {
		t.Fatalf("expected APPROVED insight with edited steps, got %+v, err=%v", ins, err)
	}

	appResp2, err := http.Post(srv.URL+"/api/insights/ins-demo-2/approve", "application/json", nil)
	if err != nil || appResp2.StatusCode != 200 {
		t.Fatalf("approve second insight failed: resp=%v err=%v", appResp2, err)
	}
	_ = appResp2.Body.Close()

	flyResp, err := http.Get(srv.URL + "/api/manuals/SOP-FLYWHEEL/chunks")
	if err != nil || flyResp.StatusCode != 200 {
		t.Fatalf("flywheel chunks failed: resp=%v err=%v", flyResp, err)
	}
	var flyBody struct {
		Count int `json:"count"`
	}
	_ = json.NewDecoder(flyResp.Body).Decode(&flyBody)
	_ = flyResp.Body.Close()
	if flyBody.Count != 2 {
		t.Fatalf("expected 2 preserved SOP-FLYWHEEL chunks, got %d", flyBody.Count)
	}

	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/manuals/MAN-ABB-PVS100/chunks", nil)
	req.Header.Set("Origin", "http://10.0.2.2:5173")
	chunkResp, err := http.DefaultClient.Do(req)
	if err != nil || chunkResp.StatusCode != 200 {
		t.Fatalf("manual chunks failed: resp=%v err=%v", chunkResp, err)
	}
	if got := chunkResp.Header.Get("Access-Control-Allow-Origin"); got != "http://10.0.2.2:5173" {
		t.Fatalf("expected CORS Allow-Origin for emulator, got %q", got)
	}
	var chunkBody struct {
		Count int `json:"count"`
	}
	_ = json.NewDecoder(chunkResp.Body).Decode(&chunkBody)
	_ = chunkResp.Body.Close()
	if chunkBody.Count == 0 {
		t.Fatalf("expected persisted manual chunks > 0")
	}

	sessResp, err := http.Get(srv.URL + "/api/sessions")
	if err != nil || sessResp.StatusCode != 200 {
		t.Fatalf("sessions endpoint failed: resp=%v err=%v", sessResp, err)
	}
	_ = sessResp.Body.Close()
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

func TestEvaluatorPasscodeGate(t *testing.T) {
	st, _ := store.NewBoltStore(filepath.Join(t.TempDir(), "auth.db"))
	defer st.Close()
	cfg := config.Config{ERPMode: "sandbox", AllowedOrigin: "https://kramik.run.app", AppEnv: "production", DemoAccessKey: "eval-2026"}
	pipe := &rag.Pipeline{Embedder: rag.NewEmbedder(context.Background(), "", ""), Index: rag.NewLocalIndex(), Store: st}
	h := &Handler{Cfg: cfg, Store: st, RAG: pipe, Connectors: connectors.NewRegistry(cfg, st), Tracker: NewSessionTracker()}
	ws := &WSHandler{Cfg: cfg, Store: st, RAG: pipe, Connectors: h.Connectors, Tracker: h.Tracker}
	srv := httptest.NewServer(NewRouter(h, ws))
	defer srv.Close()

	// Unauthenticated /api/manuals must return 401
	unauth, err := http.Get(srv.URL + "/api/manuals")
	if err != nil || unauth.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated request, got %v err=%v", unauth, err)
	}
	_ = unauth.Body.Close()

	// Unlock via POST /api/auth/unlock -> returns session cookie
	unlockResp, err := http.Post(srv.URL+"/api/auth/unlock", "application/json", strings.NewReader(`{"key":"eval-2026"}`))
	if err != nil || unlockResp.StatusCode != http.StatusOK || len(unlockResp.Cookies()) == 0 {
		t.Fatalf("expected 200 and session cookie from unlock, got %v err=%v", unlockResp, err)
	}
	cookie := unlockResp.Cookies()[0]
	_ = unlockResp.Body.Close()

	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/manuals", nil)
	req.AddCookie(cookie)
	authed, err := http.DefaultClient.Do(req)
	if err != nil || authed.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 with session cookie, got %v err=%v", authed, err)
	}
	_ = authed.Body.Close()
}
