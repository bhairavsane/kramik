<p align="left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/static/brand/kramik-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="frontend/static/brand/kramik-logo-light.svg" />
    <img alt="Kramik AI" src="frontend/static/brand/kramik-logo-dark.svg" height="36" />
  </picture>
</p>

# Kramik AI — Tactile Substation Co-Pilot

Kramik AI is a real-time, hands-free voice-and-vision enterprise knowledge and decision co-pilot built for Indian frontline field technicians (`/field`) and plant maintenance supervisors (`/ops`).

**Live Deployment (GCP Cloud Run):** [Field Console](https://kramik-ai-7vnqd4zhqq-el.a.run.app/field) · [Supervisor Ops](https://kramik-ai-7vnqd4zhqq-el.a.run.app/ops)

## Core Capabilities
- **Bidirectional Voice & Live Video (`/ws/live`):** Streams continuous 16 kHz mono PCM microphone audio (`0x01`), 24 kHz PCM synthesized audio (`0x02`) with deterministic `turn_id` barge-in gating, `1024x768` component snapshots, and live `1 fps` camera video frames via Google GenAI Live (`google.golang.org/genai`).
- **Cross-Lingual Enterprise RAG (`internal/rag`):** Sub-100ms retrieval over OEM PDF manuals (`ledongthuc/pdf`) and pre-seeded Indian industrial documentation (ABB `PVS-100` `E01–E12`, Siemens `3WL` ACB, Kirloskar `KDS` Pump) via Pinecone Serverless v7 with automatic local cosine-similarity fallback when `PINECONE_API_KEY` is omitted.
- **Spoken Read-Back Safety Gate (`internal/live/safety_gate.go`):** Intercepts mutating ERP/FSM calls (`create_sap_work_order`, `reserve_sap_spare_part`, `update_servicenow_ticket`), holds execution in `PENDING_CONFIRMATION` for 30s (`action.confirm_required`), and executes only after explicit voice (`confirm_pending_action`) or UI (`CONFIRM ACTION`) approval.
- **Enterprise Connectors (`internal/connectors`):** SAP S/4HANA PM/MM, ServiceNow FSM, and Tally Prime Stock Journal XML bridge with realistic Indian plant inventory in `ERP_MODE=sandbox` and OData/REST clients for `ERP_MODE=live`.
- **Spoken Knowledge Flywheel (`/ops`):** Captures field-discovered workarounds (`PENDING_REVIEW`) and embeds supervisor-approved fixes directly into Pinecone/vector storage.
- **Dual Persistence (`internal/store`):** Embedded BoltDB (`bbolt`) out of the box, automatically switching to Google Cloud Firestore when `GCP_PROJECT_ID` is set.

## Quickstart (Zero-Config Local Mode)

```bash
# 1. Run backend + frontend dev servers (uses BoltDB, local cosine RAG, SAP/ServiceNow sandbox)
make dev

# 2. Or run via Docker Compose
docker compose up --build
```

Open:
- **Field Technician Console:** `http://localhost:5173/field` (or `http://localhost:3000/field` in Docker)
- **Supervisor Ops Dashboard:** `http://localhost:5173/ops` (or `http://localhost:3000/ops` in Docker)

> **Optional Live Keys:** Copy `.env.example` to `.env` and populate `GEMINI_API_KEY`, `PINECONE_API_KEY`, or `GCP_PROJECT_ID` / SAP / ServiceNow credentials to switch seamlessly from local simulator/sandbox to live cloud endpoints.

## Verification & Tests

```bash
make verify
```

Runs file-size limits, bypass-marker scan, secret scan, `go vet ./...`, `go test -count=1 ./...`, `svelte-check`, and production builds.

## \$0/Month GCP Deployment (GitHub Cloud Build Trigger)

1. **Bootstrap GCP Project (One-Time):**
   ```bash
   bash infra/bootstrap-gcp.sh
   ```
   Enables Cloud Run, Cloud Build, Artifact Registry (with a 2-image cleanup policy under the 512 MB free tier), Firestore Native (`asia-south1`), and Secret Manager (`gemini-key`, `pinecone-key`, `demo-key`).
2. **Connect GitHub Trigger:**
   In **GCP Console → Cloud Build → Triggers**, connect this repository on branch `^main$` pointing to `/cloudbuild.yaml`. Every push runs Go & SvelteKit checks, builds the unified ~40 MB container, deploys to Cloud Run (`asia-south1`, `min-instances=0`, `max-instances=1`), and verifies `/api/readyz`.
3. **Evaluator Magic Link:**
   Share `https://<your-cloud-run-url>/field?key=<DEMO_ACCESS_KEY>` with evaluators — it sets an `HttpOnly` session cookie and strips `?key=` from the address bar automatically.
