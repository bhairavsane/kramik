package store

import (
	"context"
	"fmt"

	"cloud.google.com/go/firestore"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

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
	q := s.client.Collection("kramik_audits").OrderBy("CreatedAt", firestore.Desc)
	return collectDocs[AuditRecord](ctx, q.Documents(ctx))
}

func (s *FirestoreStore) SaveManual(ctx context.Context, rec ManualRecord) error {
	_, err := s.client.Collection("kramik_manuals").Doc(rec.DocID).Set(ctx, rec)
	return err
}

func (s *FirestoreStore) ListManuals(ctx context.Context) ([]ManualRecord, error) {
	q := s.client.Collection("kramik_manuals").OrderBy("IndexedAt", firestore.Desc)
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
	q := s.client.Collection("kramik_insights").OrderBy("CreatedAt", firestore.Desc)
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
