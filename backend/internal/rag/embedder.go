package rag

import (
	"context"
	"fmt"
	"hash/fnv"
	"math"
	"regexp"
	"strings"

	"google.golang.org/genai"
)

const EmbedDimension = 768

var tokenRegex = regexp.MustCompile(`[a-z0-9\-]+`)

// GenAIEmbedder embeds text via Google GenAI, falling back to deterministic local hashing.
type GenAIEmbedder struct {
	client *genai.Client
	model  string
}

// NewEmbedder initializes a GenAI embedder when apiKey is present, or local deterministic embedder.
func NewEmbedder(ctx context.Context, apiKey, model string) *GenAIEmbedder {
	e := &GenAIEmbedder{model: model}
	if apiKey == "" {
		return e
	}
	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:      apiKey,
		Backend:     genai.BackendGeminiAPI,
		HTTPOptions: genai.HTTPOptions{APIVersion: "v1beta"},
	})
	if err == nil {
		e.client = client
	}
	return e
}

// Embed generates a 768-dimension normalized embedding vector.
func (e *GenAIEmbedder) Embed(ctx context.Context, text string, isQuery bool) ([]float32, error) {
	if e.client != nil {
		dim := int32(EmbedDimension)
		taskType := "RETRIEVAL_DOCUMENT"
		if isQuery {
			taskType = "RETRIEVAL_QUERY"
		}
		resp, err := e.client.Models.EmbedContent(ctx, e.model, []*genai.Content{
			genai.NewContentFromText(text, genai.RoleUser),
		}, &genai.EmbedContentConfig{
			TaskType:             taskType,
			OutputDimensionality: &dim,
		})
		if err != nil {
			return nil, fmt.Errorf("gemini embed: %w", err)
		}
		if resp != nil && len(resp.Embeddings) > 0 && len(resp.Embeddings[0].Values) == EmbedDimension {
			return normalize(resp.Embeddings[0].Values), nil
		}
	}
	return localHashEmbed(text), nil
}

// localHashEmbed projects normalized tokens and character trigrams into 768 dims for zero-config cosine search.
func localHashEmbed(text string) []float32 {
	vec := make([]float32, EmbedDimension)
	lower := strings.ToLower(text)
	tokens := tokenRegex.FindAllString(lower, -1)
	for _, tok := range tokens {
		w := float32(1.2)
		if hasDigit(tok) {
			w = 4.5 // Boost fault/model/SKU codes (e.g. e04, 3wl, sku-igbt-402)
		}
		addFeature(vec, "w:"+tok, w)
		for i := 0; i+3 <= len(tok); i++ {
			addFeature(vec, "g:"+tok[i:i+3], 0.5)
		}
	}
	return normalize(vec)
}

func hasDigit(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] >= '0' && s[i] <= '9' {
			return true
		}
	}
	return false
}

func addFeature(vec []float32, feat string, weight float32) {
	h := fnv.New32a()
	_, _ = h.Write([]byte(feat))
	sum := h.Sum32()
	idx := int(sum % EmbedDimension)
	sign := float32(1.0)
	if (sum>>31)&1 == 1 {
		sign = -1.0
	}
	vec[idx] += sign * weight
}

func normalize(v []float32) []float32 {
	var norm float64
	for _, x := range v {
		norm += float64(x * x)
	}
	if norm == 0 {
		return v
	}
	inv := float32(1.0 / math.Sqrt(norm))
	out := make([]float32, len(v))
	for i, x := range v {
		out[i] = x * inv
	}
	return out
}
