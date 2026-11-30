package store

import (
	"context"
	"errors"
	"time"
)

var ErrNotFound = errors.New("record not found")

// AuditRecord captures an immutable enterprise action gated by the Read-Back Safety Gate.
type AuditRecord struct {
	ID           string         `json:"id"`
	ActionID     string         `json:"action_id"`
	System       string         `json:"system"`
	Operation    string         `json:"operation"`
	TechnicianID string         `json:"technician_id"`
	TenantID     string         `json:"tenant_id"`
	Status       string         `json:"status"`
	ReferenceID  string         `json:"reference_id,omitempty"`
	Summary      string         `json:"summary"`
	Payload      map[string]any `json:"payload"`
	Details      map[string]any `json:"details,omitempty"`
	CreatedAt    time.Time      `json:"created_at"`
}

// ManualRecord tracks an indexed OEM PDF or seeded technical manual.
type ManualRecord struct {
	DocID           string    `json:"doc_id"`
	Title           string    `json:"title"`
	EquipmentFamily string    `json:"equipment_family"`
	Namespace       string    `json:"namespace"`
	ChunkCount      int       `json:"chunk_count"`
	SourceType      string    `json:"source_type"`
	IndexedAt       time.Time `json:"indexed_at"`
}

// FieldInsight represents technician-captured troubleshooting knowledge awaiting review.
type FieldInsight struct {
	ID              string    `json:"id"`
	TenantID        string    `json:"tenant_id"`
	TechnicianID    string    `json:"technician_id"`
	EquipmentModel  string    `json:"equipment_model"`
	Symptom         string    `json:"symptom"`
	RootCause       string    `json:"root_cause"`
	ResolutionSteps string    `json:"resolution_steps"`
	Language        string    `json:"language"`
	Status          string    `json:"status"`
	CreatedAt       time.Time `json:"created_at"`
	ApprovedAt      time.Time `json:"approved_at,omitempty"`
}

// Store abstracts BoltDB (local) and Firestore (GCP) operational persistence.
type Store interface {
	SaveAudit(ctx context.Context, rec AuditRecord) error
	ListAudits(ctx context.Context) ([]AuditRecord, error)
	SaveManual(ctx context.Context, rec ManualRecord) error
	ListManuals(ctx context.Context) ([]ManualRecord, error)
	SaveInsight(ctx context.Context, ins FieldInsight) error
	GetInsight(ctx context.Context, id string) (*FieldInsight, error)
	ListInsights(ctx context.Context) ([]FieldInsight, error)
	SaveERPState(ctx context.Context, key string, data []byte) error
	LoadERPState(ctx context.Context, key string) ([]byte, error)
	SaveChunks(ctx context.Context, docID string, data []byte) error
	LoadChunks(ctx context.Context, docID string) ([]byte, error)
	BackendName() string
	Close() error
}
