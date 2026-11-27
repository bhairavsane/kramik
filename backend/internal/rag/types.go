package rag

import "context"

// ManualChunk is a single indexed unit of OEM or field-captured documentation.
type ManualChunk struct {
	ID              string `json:"id"`
	DocID           string `json:"doc_id"`
	ManualTitle     string `json:"manual_title"`
	EquipmentFamily string `json:"equipment_family"`
	PageNumber      int    `json:"page_number"`
	Section         string `json:"section"`
	SafetyLevel     string `json:"safety_level"`
	SourceType      string `json:"source_type"`
	Text            string `json:"text"`
}

// Match represents a retrieved manual chunk and its similarity score.
type Match struct {
	Chunk ManualChunk `json:"chunk"`
	Score float32     `json:"score"`
}

// Embedder turns text into a fixed 768-dimension dense vector.
type Embedder interface {
	Embed(ctx context.Context, text string, isQuery bool) ([]float32, error)
}

// VectorIndex abstracts Pinecone Serverless and the local cosine fallback.
type VectorIndex interface {
	Upsert(ctx context.Context, namespace string, chunks []ManualChunk, vectors [][]float32) error
	Query(ctx context.Context, namespace string, vector []float32, topK int, equipmentFamily string) ([]Match, error)
	BackendName() string
}
