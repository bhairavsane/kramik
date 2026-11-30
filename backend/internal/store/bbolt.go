package store

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"

	bolt "go.etcd.io/bbolt"
)

var (
	bucketAudits   = []byte("audits")
	bucketManuals  = []byte("manuals")
	bucketInsights = []byte("insights")
	bucketERPState = []byte("erp_state")
	bucketChunks   = []byte("chunks")
)

// BoltStore implements Store using an embedded bbolt database file.
type BoltStore struct {
	db *bolt.DB
}

// NewBoltStore opens or creates the bbolt database and initializes required buckets.
func NewBoltStore(path string) (*BoltStore, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, fmt.Errorf("create bolt dir: %w", err)
	}
	db, err := bolt.Open(path, 0o600, nil)
	if err != nil {
		return nil, fmt.Errorf("open bolt db: %w", err)
	}
	err = db.Update(func(tx *bolt.Tx) error {
		for _, b := range [][]byte{bucketAudits, bucketManuals, bucketInsights, bucketERPState, bucketChunks} {
			if _, err := tx.CreateBucketIfNotExists(b); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		_ = db.Close()
		return nil, err
	}
	return &BoltStore{db: db}, nil
}

func (s *BoltStore) BackendName() string { return "bbolt" }
func (s *BoltStore) Close() error        { return s.db.Close() }

func (s *BoltStore) SaveAudit(_ context.Context, rec AuditRecord) error {
	return s.putJSON(bucketAudits, rec.ID, rec)
}

func (s *BoltStore) ListAudits(_ context.Context) ([]AuditRecord, error) {
	items, err := listJSON[AuditRecord](s.db, bucketAudits)
	if err != nil {
		return nil, err
	}
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt.After(items[j].CreatedAt) })
	return items, nil
}

func (s *BoltStore) SaveManual(_ context.Context, rec ManualRecord) error {
	return s.putJSON(bucketManuals, rec.DocID, rec)
}

func (s *BoltStore) ListManuals(_ context.Context) ([]ManualRecord, error) {
	items, err := listJSON[ManualRecord](s.db, bucketManuals)
	if err != nil {
		return nil, err
	}
	sort.Slice(items, func(i, j int) bool { return items[i].IndexedAt.After(items[j].IndexedAt) })
	return items, nil
}

func (s *BoltStore) SaveInsight(_ context.Context, ins FieldInsight) error {
	return s.putJSON(bucketInsights, ins.ID, ins)
}

func (s *BoltStore) GetInsight(_ context.Context, id string) (*FieldInsight, error) {
	var out FieldInsight
	err := s.db.View(func(tx *bolt.Tx) error {
		raw := tx.Bucket(bucketInsights).Get([]byte(id))
		if raw == nil {
			return ErrNotFound
		}
		return json.Unmarshal(raw, &out)
	})
	if err != nil {
		return nil, err
	}
	return &out, nil
}

func (s *BoltStore) ListInsights(_ context.Context) ([]FieldInsight, error) {
	items, err := listJSON[FieldInsight](s.db, bucketInsights)
	if err != nil {
		return nil, err
	}
	sort.Slice(items, func(i, j int) bool { return items[i].CreatedAt.After(items[j].CreatedAt) })
	return items, nil
}

func (s *BoltStore) SaveERPState(_ context.Context, key string, data []byte) error {
	return s.db.Update(func(tx *bolt.Tx) error {
		return tx.Bucket(bucketERPState).Put([]byte(key), data)
	})
}

func (s *BoltStore) LoadERPState(_ context.Context, key string) ([]byte, error) {
	var out []byte
	err := s.db.View(func(tx *bolt.Tx) error {
		raw := tx.Bucket(bucketERPState).Get([]byte(key))
		if raw == nil {
			return ErrNotFound
		}
		out = append([]byte(nil), raw...)
		return nil
	})
	return out, err
}

func (s *BoltStore) SaveChunks(_ context.Context, docID string, data []byte) error {
	return s.db.Update(func(tx *bolt.Tx) error {
		return tx.Bucket(bucketChunks).Put([]byte(docID), data)
	})
}

func (s *BoltStore) LoadChunks(_ context.Context, docID string) ([]byte, error) {
	var out []byte
	err := s.db.View(func(tx *bolt.Tx) error {
		raw := tx.Bucket(bucketChunks).Get([]byte(docID))
		if raw == nil {
			return ErrNotFound
		}
		out = append([]byte(nil), raw...)
		return nil
	})
	return out, err
}

func (s *BoltStore) putJSON(bucket []byte, key string, val any) error {
	raw, err := json.Marshal(val)
	if err != nil {
		return err
	}
	return s.db.Update(func(tx *bolt.Tx) error {
		return tx.Bucket(bucket).Put([]byte(key), raw)
	})
}

func listJSON[T any](db *bolt.DB, bucket []byte) ([]T, error) {
	items := make([]T, 0)
	err := db.View(func(tx *bolt.Tx) error {
		return tx.Bucket(bucket).ForEach(func(_, v []byte) error {
			var item T
			if err := json.Unmarshal(v, &item); err != nil {
				return err
			}
			items = append(items, item)
			return nil
		})
	})
	return items, err
}
