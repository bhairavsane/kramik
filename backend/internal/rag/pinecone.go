package rag

import (
	"context"
	"fmt"
	"time"

	"github.com/pinecone-io/go-pinecone/v7/pinecone"
)

// PineconeIndex wraps Pinecone Serverless v7 IndexConnection for a single index.
type PineconeIndex struct {
	idxConn *pinecone.IndexConnection
}

// NewPineconeIndex connects to (or creates) the serverless index in Pinecone v7.
func NewPineconeIndex(ctx context.Context, apiKey, indexName, cloud, region string) (*PineconeIndex, error) {
	pc, err := pinecone.NewClient(pinecone.NewClientParams{
		ApiKey:    apiKey,
		SourceTag: "kramik-ai",
	})
	if err != nil {
		return nil, fmt.Errorf("pinecone client: %w", err)
	}
	idx, err := ensureServerlessIndex(ctx, pc, indexName, cloud, region)
	if err != nil {
		return nil, err
	}
	conn, err := pc.Index(pinecone.NewIndexConnParams{Host: idx.Host})
	if err != nil {
		return nil, fmt.Errorf("pinecone index conn: %w", err)
	}
	return &PineconeIndex{idxConn: conn}, nil
}

func (p *PineconeIndex) BackendName() string { return "pinecone-v7" }

func (p *PineconeIndex) Upsert(ctx context.Context, namespace string, chunks []ManualChunk, vectors [][]float32) error {
	vecs := make([]*pinecone.Vector, 0, len(chunks))
	for i, ch := range chunks {
		if i >= len(vectors) {
			break
		}
		meta, err := pinecone.NewMetadata(map[string]any{
			"doc_id":           ch.DocID,
			"manual_title":     ch.ManualTitle,
			"equipment_family": ch.EquipmentFamily,
			"page_number":      ch.PageNumber,
			"section":          ch.Section,
			"safety_level":     ch.SafetyLevel,
			"source_type":      ch.SourceType,
			"text":             ch.Text,
		})
		if err != nil {
			return err
		}
		vals := vectors[i]
		vecs = append(vecs, &pinecone.Vector{
			Id:       ch.ID,
			Values:   &vals,
			Metadata: meta,
		})
	}
	_, err := p.idxConn.WithNamespace(namespace).UpsertVectors(ctx, vecs)
	return err
}

func (p *PineconeIndex) Query(ctx context.Context, namespace string, vector []float32, topK int, equipmentFamily string) ([]Match, error) {
	var filter *pinecone.MetadataFilter
	if equipmentFamily != "" {
		f, err := pinecone.NewMetadataFilter(map[string]any{"equipment_family": equipmentFamily})
		if err != nil {
			return nil, err
		}
		filter = f
	}
	resp, err := p.idxConn.WithNamespace(namespace).QueryByVectorValues(ctx, &pinecone.QueryByVectorValuesRequest{
		Vector:          vector,
		TopK:            uint32(topK),
		MetadataFilter:  filter,
		IncludeMetadata: true,
	})
	if err != nil {
		return nil, err
	}
	matches := make([]Match, 0, len(resp.Matches))
	for _, m := range resp.Matches {
		if m.Vector == nil {
			continue
		}
		matches = append(matches, Match{
			Chunk: chunkFromMetadata(m.Vector.Id, m.Vector.Metadata),
			Score: m.Score,
		})
	}
	return matches, nil
}

func ensureServerlessIndex(ctx context.Context, pc *pinecone.Client, name, cloud, region string) (*pinecone.Index, error) {
	idx, err := pc.DescribeIndex(ctx, name)
	if err == nil {
		return idx, nil
	}
	dim := int32(EmbedDimension)
	metric := pinecone.IndexMetricCosine
	created, err := pc.CreateServerlessIndex(ctx, &pinecone.CreateServerlessIndexRequest{
		Name:      name,
		Dimension: &dim,
		Metric:    &metric,
		Cloud:     pinecone.Cloud(cloud),
		Region:    region,
	})
	if err != nil {
		return nil, fmt.Errorf("create pinecone index: %w", err)
	}
	time.Sleep(2 * time.Second)
	return created, nil
}

func chunkFromMetadata(id string, meta *pinecone.Metadata) ManualChunk {
	ch := ManualChunk{ID: id}
	if meta == nil {
		return ch
	}
	m := meta.AsMap()
	ch.DocID, _ = m["doc_id"].(string)
	ch.ManualTitle, _ = m["manual_title"].(string)
	ch.EquipmentFamily, _ = m["equipment_family"].(string)
	ch.Section, _ = m["section"].(string)
	ch.SafetyLevel, _ = m["safety_level"].(string)
	ch.SourceType, _ = m["source_type"].(string)
	ch.Text, _ = m["text"].(string)
	if p, ok := m["page_number"].(float64); ok {
		ch.PageNumber = int(p)
	}
	return ch
}
