package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"kramik-ai/backend/internal/api"
	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/rag"
	"kramik-ai/backend/internal/store"
)

func main() {
	ctx := context.Background()
	cfg := config.Load()

	st, err := initStore(ctx, cfg)
	if err != nil {
		log.Fatalf("store init: %v", err)
	}
	defer st.Close()

	idx := initVectorIndex(ctx, cfg)
	pipe := &rag.Pipeline{
		Embedder: rag.NewEmbedder(ctx, cfg.GeminiAPIKey, cfg.GeminiEmbedModel),
		Index:    idx,
		Store:    st,
	}

	seedDemoState(ctx, st, pipe)
	regs := connectors.NewRegistry(cfg, st)
	tracker := api.NewSessionTracker()
	h := &api.Handler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs, Tracker: tracker}
	ws := &api.WSHandler{Cfg: cfg, Store: st, RAG: pipe, Connectors: regs, Tracker: tracker}

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           api.NewRouter(h, ws),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("kramik-ai backend listening on :%s (store=%s rag=%s erp=%s gemini=%v)",
			cfg.Port, st.BackendName(), idx.BackendName(), regs.Mode, cfg.GeminiAPIKey != "")
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("http server: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	tracker.CloseAll()
	_ = srv.Shutdown(shutCtx)
}

func initStore(ctx context.Context, cfg config.Config) (store.Store, error) {
	if cfg.GCPProjectID != "" {
		probeCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		defer cancel()
		fs, err := store.NewFirestoreStore(ctx, cfg.GCPProjectID)
		if err != nil {
			if cfg.AppEnv == "production" {
				return nil, err
			}
			log.Printf("firestore init failed (%v), using local bbolt fallback", err)
		} else if _, probeErr := fs.ListManuals(probeCtx); probeErr != nil {
			_ = fs.Close()
			if cfg.AppEnv == "production" {
				return nil, probeErr
			}
			log.Printf("firestore unavailable (%v), using local bbolt fallback", probeErr)
		} else {
			return store.NewCachedStore(fs), nil
		}
	}
	if cfg.AppEnv == "production" {
		return nil, errors.New("GCP_PROJECT_ID is required when APP_ENV=production")
	}
	return store.NewBoltStore(cfg.BoltPath)
}

func initVectorIndex(ctx context.Context, cfg config.Config) rag.VectorIndex {
	if cfg.PineconeAPIKey == "" {
		return rag.NewLocalIndex()
	}
	pc, err := rag.NewPineconeIndex(ctx, cfg.PineconeAPIKey, cfg.PineconeIndexName, cfg.PineconeCloud, cfg.PineconeRegion)
	if err != nil {
		if cfg.AppEnv == "production" {
			log.Fatalf("pinecone init failed in production: %v", err)
		}
		log.Printf("pinecone init failed, using local cosine fallback: %v", err)
		return rag.NewLocalIndex()
	}
	return pc
}

func seedDemoState(ctx context.Context, st store.Store, pipe *rag.Pipeline) {
	existingManuals, _ := st.ListManuals(ctx)
	if len(existingManuals) < 3 || pipe.Index.BackendName() == "local-cosine" {
		seedPath := filepath.Join("seed_data", "sample_manuals.json")
		if _, err := os.Stat(seedPath); err != nil {
			seedPath = filepath.Join("backend", "seed_data", "sample_manuals.json")
		}
		if err := pipe.SeedFromFile(ctx, "plant-pune-02", seedPath); err != nil {
			log.Printf("seed manuals warning: %v", err)
		}
	}
	insights, _ := st.ListInsights(ctx)
	if len(insights) == 0 {
		_ = st.SaveInsight(ctx, store.FieldInsight{
			ID: "ins_seed01", TenantID: "plant-pune-02", TechnicianID: "TECH-104",
			EquipmentModel: "ABB PVS-100-TL",
			Symptom:        "Inverter E06 thermal trip even at 32C ambient in Pune Bay 3",
			RootCause:      "Fine sugarcane bagasse dust clogged intake filter mesh behind rear fan guard",
			ResolutionSteps: "Isolate AC/DC via LOTO, blow dry compressed air from inside out, verify fan SKU-FAN-80MM RPM > 2200",
			Language: "hinglish", Status: "PENDING_REVIEW", CreatedAt: time.Now().Add(-2 * time.Hour).UTC(),
		})
	}
	audits, _ := st.ListAudits(ctx)
	if len(audits) == 0 {
		_ = st.SaveAudit(ctx, store.AuditRecord{
			ID: "aud_seed01", ActionID: "act_seed01", System: "SAP_PM", Operation: "CREATE_WORK_ORDER",
			TechnicianID: "TECH-108", TenantID: "plant-pune-02", Status: "CONFIRMED", ReferenceID: "SAP-WO-4009181",
			Summary:   "Create SAP PM Work Order for ACB-PUNE-02 (Siemens 3WL ETU76B check)",
			Payload:   map[string]any{"equipment_id": "ACB-PUNE-02", "priority": "MEDIUM"},
			CreatedAt: time.Now().Add(-3 * time.Hour).UTC(),
		})
	}
}
