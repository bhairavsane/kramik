package api

import (
	"context"
	"log"
	"net/http"
	"time"

	"github.com/coder/websocket"
	"github.com/google/uuid"
	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/live"
	"kramik-ai/backend/internal/rag"
	"kramik-ai/backend/internal/store"
)

// WSHandler upgrades /ws/live connections and starts a live audio/vision session.
type WSHandler struct {
	Cfg        config.Config
	Store      store.Store
	RAG        *rag.Pipeline
	Connectors *connectors.Registry
	Tracker    *SessionTracker
}

func (h *WSHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if !isAllowedWSOrigin(r, h.Cfg.AllowedOrigin, h.Cfg.AppEnv) {
		writeErr(w, http.StatusForbidden, "origin not allowed")
		return
	}
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		InsecureSkipVerify: true,
	})
	if err != nil {
		log.Printf("ws accept error: %v", err)
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(6 * 1024 * 1024)

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	sessionID := "sess_" + uuid.NewString()[:8]
	if h.Tracker != nil {
		h.Tracker.Register(sessionID, "plant-pune-02", "TECH-104")
		h.Tracker.SetCancel(sessionID, cancel)
		defer h.Tracker.Unregister(sessionID)
	}

	gate := live.NewSafetyGate(h.Store, time.Now)
	disp := &live.Dispatcher{
		RAG:        h.RAG,
		Connectors: h.Connectors,
		Store:      h.Store,
		Gate:       gate,
	}
	cb := live.SessionCallbacks{}
	if h.Tracker != nil {
		cb.OnIdentity = func(tenantID, techID string) {
			h.Tracker.UpdateIdentity(sessionID, tenantID, techID)
		}
		cb.OnMetrics = func(rttMs int64, noiseDB int, pineconeMs int64) {
			h.Tracker.UpdateMetrics(sessionID, rttMs, noiseDB, pineconeMs)
		}
		cb.OnGate = func(pending bool) {
			h.Tracker.SetPendingGate(sessionID, pending)
		}
	}
	sess := live.NewSession(conn, h.Cfg, disp, cb)

	// Start WebSocket heartbeat for mobile network resilience (15s ping/pong).
	go func() {
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				pingCtx, pingCancel := context.WithTimeout(ctx, 5*time.Second)
				if err := conn.Ping(pingCtx); err != nil {
					pingCancel()
					return
				}
				pingCancel()
			}
		}
	}()

	sess.Run(ctx)
}
