package store

import (
	"bytes"
	"context"
	"fmt"
	"strconv"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const maxFirestoreChunkBytes = 800 * 1024

// FirestoreStore implements Store using Google Cloud Firestore.
type FirestoreStore struct {
	client *firestore.Client
}

// NewFirestoreStore creates a Firestore-backed Store for the given GCP project.
func NewFirestoreStore(ctx context.Context, projectID string) (*FirestoreStore, error) {
	client, err := firestore.NewClient(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("create firestore client: %w", err)
	}
	return &FirestoreStore{client: client}, nil
}

func (s *FirestoreStore) BackendName() string { return "firestore" }
func (s *FirestoreStore) Close() error        { return s.client.Close() }

func (s *FirestoreStore) SaveAudit(ctx context.Context, rec AuditRecord) error {
	_, err := s.client.Collection("kramik_audits").Doc(rec.ID).Set(ctx, rec)
	return err
}

func (s *FirestoreStore) ListAudits(ctx context.Context) ([]AuditRecord, error) {
	q := s.client.Collection("kramik_audits").OrderBy("CreatedAt", firestore.Desc).Limit(100)
	return collectDocs[AuditRecord](ctx, q.Documents(ctx))
}

func (s *FirestoreStore) SaveManual(ctx context.Context, rec ManualRecord) error {
	_, err := s.client.Collection("kramik_manuals").Doc(rec.DocID).Set(ctx, rec)
	return err
}

func (s *FirestoreStore) ListManuals(ctx context.Context) ([]ManualRecord, error) {
	q := s.client.Collection("kramik_manuals").OrderBy("IndexedAt", firestore.Desc).Limit(100)
	return collectDocs[ManualRecord](ctx, q.Documents(ctx))
}

func (s *FirestoreStore) SaveInsight(ctx context.Context, ins FieldInsight) error {
	_, err := s.client.Collection("kramik_insights").Doc(ins.ID).Set(ctx, ins)
	return err
}

func (s *FirestoreStore) GetInsight(ctx context.Context, id string) (*FieldInsight, error) {
	snap, err := s.client.Collection("kramik_insights").Doc(id).Get(ctx)
	if status.Code(err) == codes.NotFound {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	var ins FieldInsight
	if err := snap.DataTo(&ins); err != nil {
		return nil, err
	}
	return &ins, nil
}

func (s *FirestoreStore) ListInsights(ctx context.Context) ([]FieldInsight, error) {
	q := s.client.Collection("kramik_insights").OrderBy("CreatedAt", firestore.Desc).Limit(100)
	return collectDocs[FieldInsight](ctx, q.Documents(ctx))
}

func (s *FirestoreStore) SaveERPState(ctx context.Context, key string, data []byte) error {
	_, err := s.client.Collection("kramik_erp_state").Doc(key).Set(ctx, map[string]any{"data": data})
	return err
}

func (s *FirestoreStore) LoadERPState(ctx context.Context, key string) ([]byte, error) {
	snap, err := s.client.Collection("kramik_erp_state").Doc(key).Get(ctx)
	if status.Code(err) == codes.NotFound {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	raw, ok := snap.Data()["data"].([]byte)
	if !ok {
		return nil, ErrNotFound
	}
	return raw, nil
}

func (s *FirestoreStore) SaveChunks(ctx context.Context, docID string, data []byte) error {
	docRef := s.client.Collection("kramik_chunks").Doc(docID)
	if len(data) <= maxFirestoreChunkBytes {
		_, err := docRef.Set(ctx, map[string]any{"data": data, "parts": 0})
		return err
	}
	parts := 0
	for start := 0; start < len(data); start += maxFirestoreChunkBytes {
		end := start + maxFirestoreChunkBytes
		if end > len(data) {
			end = len(data)
		}
		if _, err := docRef.Collection("parts").Doc(strconv.Itoa(parts)).Set(ctx, map[string]any{"data": data[start:end]}); err != nil {
			return err
		}
		parts++
	}
	_, err := docRef.Set(ctx, map[string]any{"parts": parts})
	return err
}

func (s *FirestoreStore) LoadChunks(ctx context.Context, docID string) ([]byte, error) {
	docRef := s.client.Collection("kramik_chunks").Doc(docID)
	snap, err := docRef.Get(ctx)
	if status.Code(err) == codes.NotFound {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	m := snap.Data()
	if parts, ok := m["parts"].(int64); ok && parts > 0 {
		var buf bytes.Buffer
		for i := 0; i < int(parts); i++ {
			pSnap, err := docRef.Collection("parts").Doc(strconv.Itoa(i)).Get(ctx)
			if err != nil {
				return nil, err
			}
			if part, ok := pSnap.Data()["data"].([]byte); ok {
				buf.Write(part)
			}
		}
		return buf.Bytes(), nil
	}
	raw, ok := m["data"].([]byte)
	if !ok {
		return nil, ErrNotFound
	}
	return raw, nil
}

func collectDocs[T any](_ context.Context, iter *firestore.DocumentIterator) ([]T, error) {
	defer iter.Stop()
	out := make([]T, 0)
	for {
		doc, err := iter.Next()
		if err == iterator.Done {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
		var item T
		if err := doc.DataTo(&item); err != nil {
			return nil, err
		}
		out = append(out, item)
	}
}
