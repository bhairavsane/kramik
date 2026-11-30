package rag

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/ledongthuc/pdf"
	"kramik-ai/backend/internal/store"
)

const (
	chunkTargetWords  = 380 // ~512 tokens
	chunkOverlapWords = 48  // ~64-token overlap
)

// Pipeline coordinates embeddings, vector indexing, PDF ingestion, and manual metadata.
type Pipeline struct {
	Embedder Embedder
	Index    VectorIndex
	Store    store.Store
}

// NamespaceForTenant maps a plant tenant ID to a Pinecone namespace.
func NamespaceForTenant(tenantID string) string {
	if tenantID == "" {
		tenantID = "plant-pune-02"
	}
	return "tenant_" + tenantID
}

// Search embeds a query and retrieves topK matching manual chunks plus latency in ms.
func (p *Pipeline) Search(ctx context.Context, tenantID, query, equipmentFamily string, topK int) ([]Match, int64, error) {
	start := time.Now()
	if topK <= 0 {
		topK = 4
	}
	vec, err := p.Embedder.Embed(ctx, query, true)
	if err != nil {
		return nil, 0, err
	}
	matches, err := p.Index.Query(ctx, NamespaceForTenant(tenantID), vec, topK, equipmentFamily)
	if err != nil {
		return nil, 0, err
	}
	ms := time.Since(start).Milliseconds()
	if ms < 1 {
		ms = 1
	}
	return matches, ms, nil
}

// IndexChunks embeds and upserts chunks into the vector index and records manual metadata.
func (p *Pipeline) IndexChunks(ctx context.Context, tenantID string, chunks []ManualChunk, rec store.ManualRecord) error {
	if len(chunks) == 0 {
		return fmt.Errorf("no text chunks to index")
	}
	vectors := make([][]float32, len(chunks))
	for i, ch := range chunks {
		embedInput := strings.TrimSpace(ch.ManualTitle + " " + ch.Section + " " + ch.Text)
		vec, err := p.Embedder.Embed(ctx, embedInput, false)
		if err != nil {
			return err
		}
		vectors[i] = vec
	}
	ns := NamespaceForTenant(tenantID)
	if err := p.Index.Upsert(ctx, ns, chunks, vectors); err != nil {
		return err
	}
	if raw, err := json.Marshal(chunks); err == nil {
		_ = p.Store.SaveChunks(ctx, rec.DocID, raw)
	}
	rec.Namespace = ns
	rec.ChunkCount = len(chunks)
	if rec.IndexedAt.IsZero() {
		rec.IndexedAt = time.Now().UTC()
	}
	return p.Store.SaveManual(ctx, rec)
}

// SeedFromFile loads pre-built Indian industrial manuals from JSON and indexes them per doc.
func (p *Pipeline) SeedFromFile(ctx context.Context, tenantID, jsonPath string) error {
	raw, err := os.ReadFile(jsonPath)
	if err != nil {
		return fmt.Errorf("read seed manuals: %w", err)
	}
	var chunks []ManualChunk
	if err := json.Unmarshal(raw, &chunks); err != nil {
		return fmt.Errorf("parse seed manuals: %w", err)
	}
	grouped := make(map[string][]ManualChunk)
	for _, ch := range chunks {
		grouped[ch.DocID] = append(grouped[ch.DocID], ch)
	}
	for docID, group := range grouped {
		first := group[0]
		err := p.IndexChunks(ctx, tenantID, group, store.ManualRecord{
			DocID:           docID,
			Title:           first.ManualTitle,
			EquipmentFamily: first.EquipmentFamily,
			SourceType:      first.SourceType,
		})
		if err != nil {
			return err
		}
	}
	return nil
}

// ChunkPDFBytes extracts text page-by-page from a PDF and creates sliding-window chunks.
func ChunkPDFBytes(data []byte, docID, title, family string) ([]ManualChunk, error) {
	r, err := pdf.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, fmt.Errorf("open pdf: %w", err)
	}
	var chunks []ManualChunk
	total := r.NumPage()
	for pageNum := 1; pageNum <= total; pageNum++ {
		page := r.Page(pageNum)
		if page.V.IsNull() {
			continue
		}
		txt, err := page.GetPlainText(nil)
		if err != nil {
			continue
		}
		for idx, part := range SplitSlidingWindow(txt, chunkTargetWords, chunkOverlapWords) {
			chunks = append(chunks, ManualChunk{
				ID:              fmt.Sprintf("%s-p%d-c%d", docID, pageNum, idx+1),
				DocID:           docID,
				ManualTitle:     title,
				EquipmentFamily: family,
				PageNumber:      pageNum,
				Section:         fmt.Sprintf("Page %d · Segment %d", pageNum, idx+1),
				SafetyLevel:     "OEM_MANUAL_PROCEDURE",
				SourceType:      "OEM_PDF",
				Text:            part,
			})
		}
	}
	return chunks, nil
}

// SplitSlidingWindow splits text into overlapping word windows while skipping empty text.
func SplitSlidingWindow(text string, windowSize, overlap int) []string {
	words := strings.Fields(text)
	if len(words) == 0 {
		return nil
	}
	if windowSize <= 0 || len(words) <= windowSize {
		return []string{strings.Join(words, " ")}
	}
	step := windowSize - overlap
	if step <= 0 {
		step = windowSize
	}
	var out []string
	for start := 0; start < len(words); start += step {
		end := start + windowSize
		if end > len(words) {
			end = len(words)
		}
		out = append(out, strings.Join(words[start:end], " "))
		if end == len(words) {
			break
		}
	}
	return out
}
