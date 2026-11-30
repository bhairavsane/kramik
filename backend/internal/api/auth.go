package api

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
)

const sessionCookieName = "kramik_session"

func (h *Handler) AuthStatus(w http.ResponseWriter, r *http.Request) {
	reqd := h.Cfg.DemoAccessKey != ""
	writeJSON(w, http.StatusOK, map[string]any{
		"required":      reqd,
		"authenticated": !reqd || isAuthenticated(r, h.Cfg.DemoAccessKey),
	})
}

func (h *Handler) AuthUnlock(w http.ResponseWriter, r *http.Request) {
	if h.Cfg.DemoAccessKey == "" {
		writeJSON(w, http.StatusOK, map[string]any{"authenticated": true, "required": false})
		return
	}
	var body struct {
		Key string `json:"key"`
	}
	if r.Body != nil {
		_ = json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body)
	}
	candidate := strings.TrimSpace(body.Key)
	if candidate == "" {
		candidate = strings.TrimSpace(r.URL.Query().Get("key"))
	}
	if !constantTimeEq(candidate, h.Cfg.DemoAccessKey) {
		writeErr(w, http.StatusUnauthorized, "invalid evaluator access key")
		return
	}
	setSessionCookie(w, r, h.Cfg.DemoAccessKey)
	writeJSON(w, http.StatusOK, map[string]any{"authenticated": true, "required": true})
}

func authMiddleware(demoKey string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		if demoKey == "" {
			return next
		}
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if qKey := strings.TrimSpace(r.URL.Query().Get("key")); constantTimeEq(qKey, demoKey) {
				setSessionCookie(w, r, demoKey)
			}
			p := r.URL.Path
			if isPublicPath(p) {
				next.ServeHTTP(w, r)
				return
			}
			if !isAuthenticated(r, demoKey) {
				writeErr(w, http.StatusUnauthorized, "authentication required")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func isPublicPath(p string) bool {
	switch p {
	case "/api/health", "/api/livez", "/api/readyz", "/api/auth/status", "/api/auth/unlock":
		return true
	}
	return !strings.HasPrefix(p, "/api/") && !strings.HasPrefix(p, "/ws/")
}

func isAuthenticated(r *http.Request, demoKey string) bool {
	if demoKey == "" {
		return true
	}
	expectedCookie := sessionTokenFor(demoKey)
	if c, err := r.Cookie(sessionCookieName); err == nil && constantTimeEq(c.Value, expectedCookie) {
		return true
	}
	if auth := strings.TrimSpace(r.Header.Get("Authorization")); strings.HasPrefix(auth, "Bearer ") {
		if constantTimeEq(strings.TrimSpace(strings.TrimPrefix(auth, "Bearer ")), demoKey) {
			return true
		}
	}
	if qKey := strings.TrimSpace(r.URL.Query().Get("key")); constantTimeEq(qKey, demoKey) {
		return true
	}
	return false
}

func setSessionCookie(w http.ResponseWriter, r *http.Request, demoKey string) {
	secure := r.TLS != nil || strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    sessionTokenFor(demoKey),
		Path:     "/",
		MaxAge:   7 * 24 * 3600,
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
	})
}

func sessionTokenFor(demoKey string) string {
	sum := sha256.Sum256([]byte("kramik-session-v1:" + demoKey))
	return hex.EncodeToString(sum[:])
}

func constantTimeEq(a, b string) bool {
	if len(a) == 0 || len(a) != len(b) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func isAllowedWSOrigin(r *http.Request, allowedOrigin, appEnv string) bool {
	origin := strings.TrimSpace(r.Header.Get("Origin"))
	if origin == "" || allowedOrigin == "*" || origin == allowedOrigin {
		return true
	}
	if u, err := url.Parse(origin); err == nil && strings.EqualFold(u.Host, r.Host) {
		return true
	}
	return appEnv != "production" && isLocalOrigin(origin)
}
