package rag

import (
	"context"
	"sort"
	"strings"
	"sync"
)

type storedVector struct {
	chunk  ManualChunk
	values []float32
}

// LocalIndex provides an in-memory cosine-similarity vector index fallback.
type LocalIndex struct {
	mu         sync.RWMutex
	namespaces map[string]map[string]storedVector
}

// NewLocalIndex creates an empty thread-safe in-memory vector store.
func NewLocalIndex() *LocalIndex {
	return &LocalIndex{
		namespaces: make(map[string]map[string]storedVector),
	}
}

func (l *LocalIndex) BackendName() string { return "local-cosine" }

func (l *LocalIndex) Upsert(_ context.Context, namespace string, chunks []ManualChunk, vectors [][]float32) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	ns, ok := l.namespaces[namespace]
	if !ok {
		ns = make(map[string]storedVector)
		l.namespaces[namespace] = ns
	}
	for i, ch := range chunks {
		if i >= len(vectors) {
			break
		}
		ns[ch.ID] = storedVector{chunk: ch, values: vectors[i]}
	}
	return nil
}

func (l *LocalIndex) Query(_ context.Context, namespace string, vector []float32, topK int, equipmentFamily string) ([]Match, error) {
	l.mu.RLock()
	defer l.mu.RUnlock()
	ns := l.namespaces[namespace]
	if len(ns) == 0 {
		return nil, nil
	}
	results := make([]Match, 0, len(ns))
	for _, sv := range ns {
		if equipmentFamily != "" && !strings.EqualFold(sv.chunk.EquipmentFamily, equipmentFamily) {
			continue
		}
		score := cosine(vector, sv.values)
		results = append(results, Match{Chunk: sv.chunk, Score: score})
	}
	sort.Slice(results, func(i, j int) bool { return results[i].Score > results[j].Score })
	if topK > 0 && len(results) > topK {
		results = results[:topK]
	}
	return results, nil
}

func cosine(a, b []float32) float32 {
	if len(a) != len(b) || len(a) == 0 {
		return 0
	}
	var dot float32
	for i := range a {
		dot += a[i] * b[i]
	}
	return dot
}
