package api

import (
	"sort"
	"sync"
	"time"
)

// SessionInfo holds live telemetry for an active field technician WebSocket session.
type SessionInfo struct {
	SessionID    string    `json:"session_id"`
	TenantID     string    `json:"tenant_id"`
	TechnicianID string    `json:"technician_id"`
	ConnectedAt  time.Time `json:"connected_at"`
	LastActivity time.Time `json:"last_activity"`
	RTTMs        int64     `json:"rtt_ms"`
	NoiseDB      int       `json:"noise_db"`
	PineconeMs   int64     `json:"pinecone_ms"`
	PendingGate  bool      `json:"pending_gate"`
}

// SessionStats provides aggregated metrics for the Ops dashboard.
type SessionStats struct {
	ActiveCount int     `json:"active_count"`
	AvgRTTMs    float64 `json:"avg_rtt_ms"`
	P50RTTMs    int64   `json:"p50_rtt_ms"`
	P95RTTMs    int64   `json:"p95_rtt_ms"`
	AvgNoiseDB  float64 `json:"avg_noise_db"`
}

// SessionTracker maintains a thread-safe registry of active live WebSocket sessions.
type SessionTracker struct {
	mu       sync.RWMutex
	sessions map[string]*SessionInfo
	cancels  map[string]func()
}

// NewSessionTracker creates an empty session registry.
func NewSessionTracker() *SessionTracker {
	return &SessionTracker{
		sessions: make(map[string]*SessionInfo),
		cancels:  make(map[string]func()),
	}
}

// Register adds a new field session when a technician connects via /ws/live.
func (t *SessionTracker) Register(sessionID, tenantID, techID string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	now := time.Now().UTC()
	t.sessions[sessionID] = &SessionInfo{
		SessionID:    sessionID,
		TenantID:     tenantID,
		TechnicianID: techID,
		ConnectedAt:  now,
		LastActivity: now,
		NoiseDB:      -38,
	}
}

// SetCancel registers a cancellation callback for graceful server shutdown.
func (t *SessionTracker) SetCancel(sessionID string, cancel func()) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if cancel != nil {
		t.cancels[sessionID] = cancel
	}
}

// CloseAll cancels all active WebSocket sessions during server shutdown.
func (t *SessionTracker) CloseAll() {
	t.mu.Lock()
	fns := make([]func(), 0, len(t.cancels))
	for _, fn := range t.cancels {
		fns = append(fns, fn)
	}
	t.mu.Unlock()
	for _, fn := range fns {
		fn()
	}
}

// Unregister removes a session when the WebSocket disconnects.
func (t *SessionTracker) Unregister(sessionID string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.sessions, sessionID)
	delete(t.cancels, sessionID)
}

// UpdateIdentity sets the tenant/tech IDs after session.init is processed.
func (t *SessionTracker) UpdateIdentity(sessionID, tenantID, techID string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if s, ok := t.sessions[sessionID]; ok {
		if tenantID != "" {
			s.TenantID = tenantID
		}
		if techID != "" {
			s.TechnicianID = techID
		}
	}
}

// UpdateMetrics records the latest telemetry from a live session.
func (t *SessionTracker) UpdateMetrics(sessionID string, rttMs int64, noiseDB int, pineconeMs int64) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if s, ok := t.sessions[sessionID]; ok {
		s.LastActivity = time.Now().UTC()
		if rttMs > 0 {
			s.RTTMs = rttMs
		}
		if noiseDB != 0 {
			s.NoiseDB = noiseDB
		}
		if pineconeMs > 0 {
			s.PineconeMs = pineconeMs
		}
	}
}

// SetPendingGate marks whether a session has an active Read-Back Safety Gate.
func (t *SessionTracker) SetPendingGate(sessionID string, pending bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if s, ok := t.sessions[sessionID]; ok {
		s.PendingGate = pending
	}
}

// List returns all active sessions sorted by most recent activity.
func (t *SessionTracker) List() []SessionInfo {
	t.mu.RLock()
	defer t.mu.RUnlock()
	out := make([]SessionInfo, 0, len(t.sessions))
	for _, s := range t.sessions {
		out = append(out, *s)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].LastActivity.After(out[j].LastActivity) })
	return out
}

// Stats computes aggregate metrics for the Ops KPI dashboard.
func (t *SessionTracker) Stats() SessionStats {
	t.mu.RLock()
	defer t.mu.RUnlock()
	n := len(t.sessions)
	if n == 0 {
		return SessionStats{}
	}
	rtts := make([]int64, 0, n)
	var sumRTT float64
	var sumNoise float64
	for _, s := range t.sessions {
		rtts = append(rtts, s.RTTMs)
		sumRTT += float64(s.RTTMs)
		sumNoise += float64(s.NoiseDB)
	}
	sort.Slice(rtts, func(i, j int) bool { return rtts[i] < rtts[j] })
	p50 := rtts[n/2]
	p95Idx := int(float64(n) * 0.95)
	if p95Idx >= n {
		p95Idx = n - 1
	}
	return SessionStats{
		ActiveCount: n,
		AvgRTTMs:    sumRTT / float64(n),
		P50RTTMs:    p50,
		P95RTTMs:    rtts[p95Idx],
		AvgNoiseDB:  sumNoise / float64(n),
	}
}
