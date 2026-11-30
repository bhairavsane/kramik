package store

import (
	"context"
	"sync"
)

// CachedStore wraps a durable Store (e.g. Firestore) with an in-memory read-through cache
// for single-instance Cloud Run deployments, giving sub-millisecond reads and minimizing quota usage.
type CachedStore struct {
	inner    Store
	mu       sync.RWMutex
	audits   []AuditRecord
	manuals  []ManualRecord
	insights []FieldInsight
	chunks   map[string][]byte
	erpState map[string][]byte
}

func NewCachedStore(inner Store) *CachedStore {
	return &CachedStore{
		inner:    inner,
		chunks:   make(map[string][]byte),
		erpState: make(map[string][]byte),
	}
}

func (c *CachedStore) BackendName() string { return c.inner.BackendName() }
func (c *CachedStore) Close() error        { return c.inner.Close() }

func (c *CachedStore) SaveAudit(ctx context.Context, rec AuditRecord) error {
	if err := c.inner.SaveAudit(ctx, rec); err != nil {
		return err
	}
	c.mu.Lock()
	c.audits = nil
	c.mu.Unlock()
	return nil
}

func (c *CachedStore) ListAudits(ctx context.Context) ([]AuditRecord, error) {
	c.mu.RLock()
	if c.audits != nil {
		out := append([]AuditRecord(nil), c.audits...)
		c.mu.RUnlock()
		return out, nil
	}
	c.mu.RUnlock()
	items, err := c.inner.ListAudits(ctx)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.audits = append([]AuditRecord(nil), items...)
	c.mu.Unlock()
	return items, nil
}

func (c *CachedStore) SaveManual(ctx context.Context, rec ManualRecord) error {
	if err := c.inner.SaveManual(ctx, rec); err != nil {
		return err
	}
	c.mu.Lock()
	c.manuals = nil
	c.mu.Unlock()
	return nil
}

func (c *CachedStore) ListManuals(ctx context.Context) ([]ManualRecord, error) {
	c.mu.RLock()
	if c.manuals != nil {
		out := append([]ManualRecord(nil), c.manuals...)
		c.mu.RUnlock()
		return out, nil
	}
	c.mu.RUnlock()
	items, err := c.inner.ListManuals(ctx)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.manuals = append([]ManualRecord(nil), items...)
	c.mu.Unlock()
	return items, nil
}

func (c *CachedStore) SaveInsight(ctx context.Context, ins FieldInsight) error {
	if err := c.inner.SaveInsight(ctx, ins); err != nil {
		return err
	}
	c.mu.Lock()
	c.insights = nil
	c.mu.Unlock()
	return nil
}

func (c *CachedStore) GetInsight(ctx context.Context, id string) (*FieldInsight, error) {
	c.mu.RLock()
	for i := range c.insights {
		if c.insights[i].ID == id {
			cp := c.insights[i]
			c.mu.RUnlock()
			return &cp, nil
		}
	}
	c.mu.RUnlock()
	return c.inner.GetInsight(ctx, id)
}

func (c *CachedStore) ListInsights(ctx context.Context) ([]FieldInsight, error) {
	c.mu.RLock()
	if c.insights != nil {
		out := append([]FieldInsight(nil), c.insights...)
		c.mu.RUnlock()
		return out, nil
	}
	c.mu.RUnlock()
	items, err := c.inner.ListInsights(ctx)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.insights = append([]FieldInsight(nil), items...)
	c.mu.Unlock()
	return items, nil
}

func (c *CachedStore) SaveERPState(ctx context.Context, key string, data []byte) error {
	if err := c.inner.SaveERPState(ctx, key, data); err != nil {
		return err
	}
	c.mu.Lock()
	c.erpState[key] = append([]byte(nil), data...)
	c.mu.Unlock()
	return nil
}

func (c *CachedStore) LoadERPState(ctx context.Context, key string) ([]byte, error) {
	c.mu.RLock()
	if raw, ok := c.erpState[key]; ok {
		out := append([]byte(nil), raw...)
		c.mu.RUnlock()
		return out, nil
	}
	c.mu.RUnlock()
	raw, err := c.inner.LoadERPState(ctx, key)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.erpState[key] = append([]byte(nil), raw...)
	c.mu.Unlock()
	return raw, nil
}

func (c *CachedStore) SaveChunks(ctx context.Context, docID string, data []byte) error {
	if err := c.inner.SaveChunks(ctx, docID, data); err != nil {
		return err
	}
	c.mu.Lock()
	c.chunks[docID] = append([]byte(nil), data...)
	c.mu.Unlock()
	return nil
}

func (c *CachedStore) LoadChunks(ctx context.Context, docID string) ([]byte, error) {
	c.mu.RLock()
	if raw, ok := c.chunks[docID]; ok {
		out := append([]byte(nil), raw...)
		c.mu.RUnlock()
		return out, nil
	}
	c.mu.RUnlock()
	raw, err := c.inner.LoadChunks(ctx, docID)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.chunks[docID] = append([]byte(nil), raw...)
	c.mu.Unlock()
	return raw, nil
}
