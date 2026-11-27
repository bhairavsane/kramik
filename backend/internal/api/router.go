package api

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// NewRouter builds the HTTP & WebSocket Chi router with CORS and recovery middleware.
func NewRouter(h *Handler, ws *WSHandler) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Recoverer)
	r.Use(middleware.RealIP)
	r.Use(corsMiddleware(h.Cfg.AllowedOrigin))

	r.Get("/api/health", h.Health)
	r.Get("/api/manuals", h.ListManuals)
	r.Post("/api/manuals/upload", h.UploadManual)
	r.Get("/api/audit", h.ListAudit)
	r.Get("/api/insights", h.ListInsights)
	r.Post("/api/insights/{id}/approve", h.ApproveInsight)
	r.Post("/api/insights/{id}/discard", h.DiscardInsight)
	r.Handle("/ws/live", ws)
	return r
}

func corsMiddleware(allowedOrigin string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			if origin != "" {
				if allowedOrigin == "*" || origin == allowedOrigin || origin == "http://localhost:5173" || origin == "http://localhost:4173" {
					w.Header().Set("Access-Control-Allow-Origin", origin)
				}
			}
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
