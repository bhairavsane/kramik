package rag

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"kramik-ai/backend/internal/store"
)

func TestSlidingWindowChunker(t *testing.T) {
	words := make([]string, 0, 500)
	for i := 0; i < 500; i++ {
		words = append(words, "voltage")
	}
	chunks := SplitSlidingWindow(strings.Join(words, " "), 380, 48)
	if len(chunks) != 2 {
		t.Fatalf("expected 2 overlapping chunks, got %d", len(chunks))
	}
	if len(strings.Fields(chunks[0])) != 380 {
		t.Fatalf("expected first chunk 380 words, got %d", len(strings.Fields(chunks[0])))
	}
}

func TestSeedAndSemanticRetrievalFallback(t *testing.T) {
	st, err := store.NewBoltStore(filepath.Join(t.TempDir(), "rag.db"))
	if err != nil {
		t.Fatalf("bolt open: %v", err)
	}
	defer st.Close()

	pipe := &Pipeline{
		Embedder: NewEmbedder(context.Background(), "", "gemini-embedding-001"),
		Index:    NewLocalIndex(),
		Store:    st,
	}
	seedPath := filepath.Join("..", "..", "seed_data", "sample_manuals.json")
	if err := pipe.SeedFromFile(context.Background(), "plant-pune-02", seedPath); err != nil {
		t.Fatalf("SeedFromFile: %v", err)
	}

	manuals, err := st.ListManuals(context.Background())
	if err != nil || len(manuals) != 3 {
		t.Fatalf("expected 3 seeded manuals, got %d (err=%v)", len(manuals), err)
	}

	matches, _, err := pipe.Search(context.Background(), "plant-pune-02", "ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?", "", 3)
	if err != nil || len(matches) == 0 {
		t.Fatalf("search failed: matches=%d err=%v", len(matches), err)
	}
	if matches[0].Chunk.DocID != "MAN-ABB-PVS100" || matches[0].Chunk.PageNumber != 45 {
		t.Fatalf("expected top hit MAN-ABB-PVS100 p.45, got %s p.%d", matches[0].Chunk.DocID, matches[0].Chunk.PageNumber)
	}
}
