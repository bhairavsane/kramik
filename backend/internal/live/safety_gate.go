package live

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/google/uuid"
	"kramik-ai/backend/internal/store"
)

const GateTTL = 30 * time.Second

// GateExecutor executes the confirmed mutating ERP/FSM call and returns a reference ID + details.
type GateExecutor func(ctx context.Context) (referenceID string, details map[string]any, err error)

// PendingAction holds an intercepted mutating tool call awaiting voice/UI confirmation.
type PendingAction struct {
	ActionID     string         `json:"action_id"`
	System       string         `json:"system"`
	Operation    string         `json:"operation"`
	Summary      string         `json:"summary"`
	Payload      map[string]any `json:"payload"`
	TenantID     string         `json:"tenant_id"`
	TechnicianID string         `json:"technician_id"`
	CreatedAt    time.Time      `json:"created_at"`
	ExpiresAt    time.Time      `json:"expires_at"`
	exec         GateExecutor
}

// GateOutcome describes the final state transition of a gated action.
type GateOutcome struct {
	ActionID    string
	System      string
	Operation   string
	Status      string
	ReferenceID string
	Details     map[string]any
}

// SafetyGate enforces the 30-second Spoken Read-Back Safety Gate for mutating ERP calls.
type SafetyGate struct {
	mu      sync.Mutex
	store   store.Store
	now     func() time.Time
	pending map[string]*PendingAction
}

func NewSafetyGate(st store.Store, nowFn func() time.Time) *SafetyGate {
	if nowFn == nil {
		nowFn = time.Now
	}
	return &SafetyGate{
		store:   st,
		now:     nowFn,
		pending: make(map[string]*PendingAction),
	}
}

// Hold registers a mutating action in PENDING_CONFIRMATION state with a 30s TTL.
func (g *SafetyGate) Hold(action PendingAction, exec GateExecutor) *PendingAction {
	g.mu.Lock()
	defer g.mu.Unlock()
	now := g.now().UTC()
	if action.ActionID == "" {
		action.ActionID = "act_" + uuid.NewString()[:8]
	}
	action.CreatedAt = now
	action.ExpiresAt = now.Add(GateTTL)
	action.exec = exec
	g.pending[action.ActionID] = &action
	return &action
}

// LatestPendingID returns the most recently created pending action ID, if any.
func (g *SafetyGate) LatestPendingID() string {
	g.mu.Lock()
	defer g.mu.Unlock()
	var latest *PendingAction
	for _, p := range g.pending {
		if latest == nil || p.CreatedAt.After(latest.CreatedAt) {
			latest = p
		}
	}
	if latest == nil {
		return ""
	}
	return latest.ActionID
}

// Decide transitions a pending action to CONFIRMED or ABORTED and writes an immutable audit log.
func (g *SafetyGate) Decide(ctx context.Context, actionID, decision string) (GateOutcome, error) {
	g.mu.Lock()
	p, ok := g.pending[actionID]
	if !ok {
		g.mu.Unlock()
		return GateOutcome{}, fmt.Errorf("action %s not pending or already finalized", actionID)
	}
	now := g.now().UTC()
	delete(g.pending, actionID)
	g.mu.Unlock()

	if now.After(p.ExpiresAt) {
		g.recordAudit(ctx, p, "EXPIRED", "", map[string]any{"reason": "30s read-back window elapsed"})
		return GateOutcome{ActionID: p.ActionID, System: p.System, Operation: p.Operation, Status: "EXPIRED"}, fmt.Errorf("action %s expired", actionID)
	}

	if decision != "CONFIRMED" {
		g.recordAudit(ctx, p, "ABORTED", "", map[string]any{"reason": "aborted by technician"})
		return GateOutcome{ActionID: p.ActionID, System: p.System, Operation: p.Operation, Status: "ABORTED"}, nil
	}

	refID, details, err := p.exec(ctx)
	if err != nil {
		g.recordAudit(ctx, p, "FAILED", "", map[string]any{"error": err.Error()})
		return GateOutcome{ActionID: p.ActionID, System: p.System, Operation: p.Operation, Status: "FAILED"}, err
	}
	g.recordAudit(ctx, p, "CONFIRMED", refID, details)
	return GateOutcome{
		ActionID:    p.ActionID,
		System:      p.System,
		Operation:   p.Operation,
		Status:      "SUCCESS",
		ReferenceID: refID,
		Details:     details,
	}, nil
}

// ExpireStale removes any pending actions older than 30s and returns EXPIRED outcomes.
func (g *SafetyGate) ExpireStale(ctx context.Context) []GateOutcome {
	g.mu.Lock()
	now := g.now().UTC()
	var stale []*PendingAction
	for id, p := range g.pending {
		if now.After(p.ExpiresAt) {
			stale = append(stale, p)
			delete(g.pending, id)
		}
	}
	g.mu.Unlock()

	outcomes := make([]GateOutcome, 0, len(stale))
	for _, p := range stale {
		g.recordAudit(ctx, p, "EXPIRED", "", map[string]any{"reason": "30s timeout"})
		outcomes = append(outcomes, GateOutcome{
			ActionID:  p.ActionID,
			System:    p.System,
			Operation: p.Operation,
			Status:    "EXPIRED",
		})
	}
	return outcomes
}

func (g *SafetyGate) recordAudit(ctx context.Context, p *PendingAction, status, refID string, details map[string]any) {
	if g.store == nil {
		return
	}
	_ = g.store.SaveAudit(ctx, store.AuditRecord{
		ID:           "aud_" + uuid.NewString()[:8],
		ActionID:     p.ActionID,
		System:       p.System,
		Operation:    p.Operation,
		TechnicianID: p.TechnicianID,
		TenantID:     p.TenantID,
		Status:       status,
		ReferenceID:  refID,
		Summary:      p.Summary,
		Payload:      p.Payload,
		Details:      details,
		CreatedAt:    g.now().UTC(),
	})
}
