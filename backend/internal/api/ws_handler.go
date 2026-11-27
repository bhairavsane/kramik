package api

import (
	"log"
	"net/http"
	"time"

	"github.com/coder/websocket"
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
}

func (h *WSHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		InsecureSkipVerify: true,
	})
	if err != nil {
		log.Printf("ws accept error: %v", err)
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(6 * 1024 * 1024)

	gate := live.NewSafetyGate(h.Store, time.Now)
	disp := &live.Dispatcher{
		RAG:        h.RAG,
		Connectors: h.Connectors,
		Store:      h.Store,
		Gate:       gate,
	}
	sess := live.NewSession(conn, h.Cfg, disp)
	sess.Run(r.Context())
}
