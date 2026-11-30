package api

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"kramik-ai/backend/internal/rag"
)

func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":            "ok",
		"gemini_configured": h.Cfg.GeminiAPIKey != "",
		"pinecone_backend":  h.RAG.Index.BackendName(),
		"erp_mode":          h.Connectors.Mode,
		"store_backend":     h.Store.BackendName(),
		"timestamp":         time.Now().UTC().Format(time.RFC3339),
	})
}

func (h *Handler) Livez(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"status": "alive"})
}

func (h *Handler) Readyz(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	if _, err := h.Store.ListManuals(ctx); err != nil {
		writeErr(w, http.StatusServiceUnavailable, "store not ready: "+err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":        "ready",
		"store_backend": h.Store.BackendName(),
		"rag_backend":   h.RAG.Index.BackendName(),
		"erp_mode":      h.Connectors.Mode,
		"gemini_live":   h.Cfg.GeminiAPIKey != "",
	})
}

func (h *Handler) ListManualChunks(w http.ResponseWriter, r *http.Request) {
	docID := chi.URLParam(r, "docId")
	raw, err := h.Store.LoadChunks(r.Context(), docID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "chunks not found for doc "+docID)
		return
	}
	var chunks []rag.ManualChunk
	if err := json.Unmarshal(raw, &chunks); err != nil {
		writeErr(w, http.StatusInternalServerError, "corrupt chunk data")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"doc_id": docID, "chunks": chunks, "count": len(chunks)})
}

func (h *Handler) ListSessions(w http.ResponseWriter, _ *http.Request) {
	if h.Tracker == nil {
		writeJSON(w, http.StatusOK, map[string]any{"sessions": []SessionInfo{}, "stats": SessionStats{}})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"sessions": h.Tracker.List(),
		"stats":    h.Tracker.Stats(),
	})
}
