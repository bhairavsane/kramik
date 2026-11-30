package api

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// NewRouter builds the HTTP & WebSocket Chi router with CORS, auth, and recovery middleware.
func NewRouter(h *Handler, ws *WSHandler) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Recoverer)
	r.Use(middleware.RealIP)
	r.Use(corsMiddleware(h.Cfg.AllowedOrigin))
	r.Use(authMiddleware(h.Cfg.DemoAccessKey))

	r.Handle("/ws/live", ws)

	r.Group(func(httpR chi.Router) {
		httpR.Use(middleware.Compress(5))
		httpR.Get("/api/health", h.Health)
		httpR.Get("/api/livez", h.Livez)
		httpR.Get("/api/readyz", h.Readyz)
		httpR.Get("/api/auth/status", h.AuthStatus)
		httpR.Post("/api/auth/unlock", h.AuthUnlock)
		httpR.Get("/api/manuals", h.ListManuals)
		httpR.Post("/api/manuals/upload", h.UploadManual)
		httpR.Get("/api/manuals/{docId}/chunks", h.ListManualChunks)
		httpR.Get("/api/audit", h.ListAudit)
		httpR.Get("/api/insights", h.ListInsights)
		httpR.Post("/api/insights/{id}/approve", h.ApproveInsight)
		httpR.Post("/api/insights/{id}/discard", h.DiscardInsight)
		httpR.Get("/api/sessions", h.ListSessions)
		if h.Cfg.StaticDir != "" {
			httpR.NotFound(spaHandler(h.Cfg.StaticDir))
		}
	})
	return r
}

func corsMiddleware(allowedOrigin string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			if origin != "" {
				if allowedOrigin == "*" || origin == allowedOrigin || isLocalOrigin(origin) {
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

// isLocalOrigin permits dev servers, Android emulator, and LAN origins.
func isLocalOrigin(origin string) bool {
	for _, prefix := range []string{
		"http://localhost:", "http://127.0.0.1:",
		"http://10.0.2.2:",   // Android emulator
		"http://192.168.",    // LAN devices
		"http://10.",         // Private network
	} {
		if len(origin) >= len(prefix) && origin[:len(prefix)] == prefix {
			return true
		}
	}
	return false
}
