package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/connectors"
	"kramik-ai/backend/internal/rag"
	"kramik-ai/backend/internal/store"
)

const maxPDFBytes = 15 * 1024 * 1024

// Handler serves REST API endpoints for the /ops Supervisor Dashboard and /field console.
type Handler struct {
	Cfg        config.Config
	Store      store.Store
	RAG        *rag.Pipeline
	Connectors *connectors.Registry
	Tracker    *SessionTracker
}

func (h *Handler) ListManuals(w http.ResponseWriter, r *http.Request) {
	manuals, err := h.Store.ListManuals(r.Context())
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"manuals": manuals})
}

func (h *Handler) UploadManual(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxPDFBytes+1024*1024)
	if err := r.ParseMultipartForm(maxPDFBytes); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid multipart upload or file exceeds 15MB")
		return
	}
	file, hdr, err := r.FormFile("file")
	if err != nil {
		writeErr(w, http.StatusBadRequest, "missing pdf file field")
		return
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxPDFBytes+1))
	if err != nil || len(data) > maxPDFBytes || !bytes.HasPrefix(data, []byte("%PDF-")) {
		writeErr(w, http.StatusBadRequest, "file must be a valid PDF under 15MB")
		return
	}

	title := strings.TrimSpace(r.FormValue("title"))
	if title == "" {
		title = strings.TrimSuffix(hdr.Filename, ".pdf")
	}
	family := strings.TrimSpace(r.FormValue("equipment_family"))
	if family == "" {
		family = "PLANT_EQUIPMENT"
	}
	tenantID := strings.TrimSpace(r.FormValue("tenant_id"))
	if tenantID == "" {
		tenantID = "plant-pune-02"
	}
	docID := "MAN-" + strings.ToUpper(uuid.NewString()[:8])

	chunks, err := rag.ChunkPDFBytes(data, docID, title, family)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	rec := store.ManualRecord{
		DocID:           docID,
		Title:           title,
		EquipmentFamily: family,
		SourceType:      "OEM_PDF",
		IndexedAt:       time.Now().UTC(),
	}
	if err := h.RAG.IndexChunks(r.Context(), tenantID, chunks, rec); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	rec.Namespace = rag.NamespaceForTenant(tenantID)
	rec.ChunkCount = len(chunks)
	writeJSON(w, http.StatusCreated, map[string]any{"manual": rec})
}

func (h *Handler) ListAudit(w http.ResponseWriter, r *http.Request) {
	audits, err := h.Store.ListAudits(r.Context())
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"audits": audits})
}

func (h *Handler) ListInsights(w http.ResponseWriter, r *http.Request) {
	insights, err := h.Store.ListInsights(r.Context())
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"insights": insights})
}

func (h *Handler) ApproveInsight(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	ins, err := h.Store.GetInsight(r.Context(), id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "insight not found")
		return
	}
	if ins.Status == "APPROVED" {
		writeErr(w, http.StatusConflict, "insight already approved")
		return
	}
	if r.Body != nil {
		var body struct {
			ResolutionSteps string `json:"resolution_steps"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&body); err == nil {
			if edited := strings.TrimSpace(body.ResolutionSteps); edited != "" {
				ins.ResolutionSteps = edited
			}
		}
	}
	chunkText := fmt.Sprintf("Field-verified SOP for %s. Symptom: %s. Root cause: %s. Fix: %s",
		ins.EquipmentModel, ins.Symptom, ins.RootCause, ins.ResolutionSteps)
	chunk := rag.ManualChunk{
		ID:              "SOP-" + ins.ID,
		DocID:           "SOP-FLYWHEEL",
		ManualTitle:     "Field Knowledge Flywheel Verified SOPs",
		EquipmentFamily: ins.EquipmentModel,
		PageNumber:      1,
		Section:         "Approved Field Fix · " + ins.EquipmentModel,
		SafetyLevel:     "SUPERVISOR_APPROVED_SOP",
		SourceType:      "FIELD_CAPTURED_SOP",
		Text:            chunkText,
	}
	allChunks := h.mergeFlywheelChunks(r, chunk)
	rec := store.ManualRecord{
		DocID:           "SOP-FLYWHEEL",
		Title:           "Field Knowledge Flywheel Verified SOPs",
		EquipmentFamily: "MULTI_ASSET",
		SourceType:      "FIELD_CAPTURED_SOP",
		IndexedAt:       time.Now().UTC(),
	}
	if err := h.RAG.IndexChunks(r.Context(), ins.TenantID, []rag.ManualChunk{chunk}, rec); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if len(allChunks) > 1 {
		if raw, err := json.Marshal(allChunks); err == nil {
			_ = h.Store.SaveChunks(r.Context(), "SOP-FLYWHEEL", raw)
		}
		rec.Namespace = rag.NamespaceForTenant(ins.TenantID)
		rec.ChunkCount = len(allChunks)
		_ = h.Store.SaveManual(r.Context(), rec)
	}
	ins.Status = "APPROVED"
	ins.ApprovedAt = time.Now().UTC()
	if err := h.Store.SaveInsight(r.Context(), *ins); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"insight": ins})
}

func (h *Handler) mergeFlywheelChunks(r *http.Request, next rag.ManualChunk) []rag.ManualChunk {
	var existing []rag.ManualChunk
	if raw, err := h.Store.LoadChunks(r.Context(), "SOP-FLYWHEEL"); err == nil {
		_ = json.Unmarshal(raw, &existing)
	}
	for i, ch := range existing {
		if ch.ID == next.ID {
			existing[i] = next
			return existing
		}
	}
	return append(existing, next)
}

func (h *Handler) DiscardInsight(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	ins, err := h.Store.GetInsight(r.Context(), id)
	if err != nil {
		writeErr(w, http.StatusNotFound, "insight not found")
		return
	}
	ins.Status = "DISCARDED"
	if err := h.Store.SaveInsight(r.Context(), *ins); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"insight": ins})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
