# TECH_STACK.md — Kramik AI Architecture & Technology Stack

## 1. High-Level System Architecture

```text
+-----------------------------------------------------------------------+
|  CLIENT EDGE: SvelteKit 5 PWA (TypeScript + Tailwind CSS v4)          |
|  - AudioWorklet (16kHz PCM Capture / 24kHz PCM Jitter Playback)       |
|  - WebRTC Acoustic Echo Cancellation & Noise Suppression              |
|  - HTML5 Canvas 60fps Oscilloscope + Camera JPEG Snapshotter          |
+-----------------------------------+-----------------------------------+
                                    | Binary/JSON WebSocket (WSS /ws/live)
                                    v
+-----------------------------------------------------------------------+
|  ORCHESTRATION CORE: Go 1.23+ Server on Google Cloud Run              |
|  - Goroutine-per-session Multiplexer & Session State Machine          |
|  - Google Gen AI Go SDK (google.golang.org/genai) -> Gemini Live API  |
|  - Safety-Interlock Read-Back Gate (30s TTL confirmation state)       |
+---------------+-----------------------------------+-------------------+
                | gRPC / HTTPS                      | REST / OData
                v                                   v
+-------------------------------+   +-----------------------------------+
|  KNOWLEDGE & VECTOR LAYER     |   |  ENTERPRISE ACTION CONNECTORS     |
|  - Pinecone Serverless (v7)   |   |  - SAP S/4HANA PM & MM Adapter    |
|  - Vertex AI Embeddings       |   |  - ServiceNow FSM Ticket Adapter  |
|  - PDF Chunking & Ingestion   |   |  - Tally Prime XML/JSON Bridge    |
|  - Firestore / BoltDB Store   |   |  - Built-in Realistic ERP Sandbox |
+-------------------------------+   +-----------------------------------+
```

---

## 2. Exact Technology Choices & Versions

### Frontend (`/frontend`)
- **Framework:** **SvelteKit 5** (`@sveltejs/kit` v2.x, Svelte 5 Runes `$state`, `$derived`, `$effect` for zero-virtual-DOM 60fps audio state updates).
- **Styling:** **Tailwind CSS v4** + custom CSS design tokens from `DESIGN.md`.
- **Audio Pipeline:** Native Web Audio API (`AudioWorkletNode` for off-main-thread 16-bit PCM downsampling from 48kHz mic to 16kHz, and scheduled `AudioBufferSourceNode` queue at 24kHz for zero-click streaming playback).
- **Icons:** `lucide-svelte` (used strictly with `stroke-width={1.75}` for crisp technical linework).

### Backend (`/backend`)
- **Language & Runtime:** **Go 1.23+** (chosen for deterministic concurrency, sub-millisecond WebSocket frame routing, and fast Cloud Run cold starts `< 200ms`).
- **HTTP & WebSocket Router:** `github.com/go-chi/chi/v5` + `github.com/coder/websocket` (full context cancellation & binary frame support).
- **Gemini Live API SDK:** `google.golang.org/genai` (official Google Gen AI Go SDK) connecting via stateful bidirectional WebSocket to the **Gemini Live API** (configurable via `GEMINI_LIVE_MODEL` env var, supporting native 16kHz PCM audio input, 24kHz PCM audio output, JPEG vision frames, audio transcriptions, mid-sentence barge-in, and structured tool declarations).
- **Vector Database:** **Pinecone Serverless** via official Go SDK `github.com/pinecone-io/go-pinecone/v7/pinecone` (cosine similarity index `kramik-manuals`, 768 dimensions, namespace-isolated per enterprise tenant).
- **Embeddings & PDF Parsing:**
  - Embeddings via `google.golang.org/genai` (`text-embedding-004` / `gemini-embedding-001`, 768-dim).
  - PDF text extraction via `github.com/ledongthuc/pdf` with sliding-window semantic chunking (`512 tokens`, `64-token overlap`, preserving page numbers & section headers).
- **Operational Persistence:**
  - Dual-mode repository interface (`Store`): uses **Google Cloud Firestore** (`cloud.google.com/go/firestore`) when `GCP_PROJECT_ID` is configured, and automatically falls back to embedded **BoltDB** (`go.etcd.io/bbolt`) when running locally without GCP credentials so zero setup friction occurs.

---

## 3. Repository Directory Structure

```text
kramik-ai/
├── docs/
│   ├── SPEC.md
│   ├── DESIGN.md
│   ├── TECH_STACK.md
│   └── INTEGRATIONS.md
├── backend/
│   ├── cmd/server/main.go               # Entrypoint, HTTP/WS server, graceful shutdown
│   ├── internal/
│   │   ├── config/config.go             # Env config & fallback toggles
│   │   ├── live/
│   │   │   ├── session.go               # Bidirectional client <-> Gemini Live bridge
│   │   │   ├── tools.go                 # Gemini Live tool declarations & dispatcher
│   │   │   └── safety_gate.go           # Spoken Read-Back confirmation state machine
│   │   ├── rag/
│   │   │   ├── pinecone.go              # Pinecone v7 serverless client, upsert & query
│   │   │   ├── embedder.go              # Google GenAI embedding generator
│   │   │   └── ingest.go                # PDF parser, chunker & seed data loader
│   │   ├── connectors/
│   │   │   ├── registry.go              # Enterprise connector interface
│   │   │   ├── sap.go                   # SAP S/4HANA PM Work Order & MM Inventory adapter
│   │   │   ├── servicenow.go            # ServiceNow FSM Incident/Task adapter
│   │   │   └── tally.go                 # Tally Prime stock & voucher bridge
│   │   ├── store/
│   │   │   ├── store.go                 # Repository interface (AuditLogs, Insights, Manuals)
│   │   │   ├── bbolt.go                 # Zero-config local embedded database
│   │   │   └── firestore.go             # GCP Firestore production store
│   │   └── api/
│   │       ├── handlers.go              # REST endpoints (/api/health, /api/manuals, /api/audit, /api/insights)
│   │       └── ws_handler.go            # WebSocket upgrade & protocol framing
│   ├── seed_data/
│   │   └── sample_manuals.json          # Pre-built ABB, Siemens & Kirloskar SOP chunks
│   ├── go.mod
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app.html                     # Fonts (Chakra Petch, Plus Jakarta Sans, JetBrains Mono)
│   │   ├── app.css                      # Tactile Substation Console tokens & utility classes
│   │   ├── lib/
│   │   │   ├── audio/
│   │   │   │   ├── pcm-capture.worklet.js
│   │   │   │   ├── audio-engine.ts      # Mic capture, jitter-free 24kHz playback, VAD barge-in
│   │   │   │   └── ws-client.ts         # Typed WebSocket client & reconnection manager
│   │   │   ├── components/
│   │   │   │   ├── KramikLogo.svelte    # Custom SVG Acoustic-K monogram
│   │   │   │   ├── Oscilloscope.svelte  # 60fps Canvas audio waveform & RTT telemetry
│   │   │   │   ├── TelemetryCard.svelte # Corner-tick machined card wrapper
│   │   │   │   ├── ReadBackGate.svelte  # Amber hazard-striped voice confirmation gate
│   │   │   │   ├── CitationBadge.svelte # Grounded manual page citation & drawer
│   │   │   │   └── CameraSnapModal.svelte
│   │   │   └── stores/session.svelte.ts # Svelte 5 Runes reactive session state
│   │   └── routes/
│   │       ├── +layout.svelte
│   │       ├── +page.svelte             # Redirects to /field with mode switcher
│   │       ├── field/+page.svelte       # Frontline Technician Voice & Vision Console
│   │       └── ops/+page.svelte         # Plant Supervisor & Knowledge Ops Dashboard
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
├── Makefile
└── README.md
```

---

## 4. Environment Variables (`.env.example`)

```env
# Google Gemini API / Vertex AI
GEMINI_API_KEY=your_gemini_api_key
GEMINI_LIVE_MODEL=gemini-2.5-flash-native-audio-preview-09-2025
GEMINI_EMBED_MODEL=text-embedding-004

# Pinecone Serverless
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=kramik-manuals
PINECONE_CLOUD=aws
PINECONE_REGION=us-east-1

# Enterprise Connectors ("sandbox" uses built-in realistic simulator; "live" hits real endpoints)
ERP_MODE=sandbox
SAP_BASE_URL=[https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap](https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap)
SAP_API_KEY=
SERVICENOW_INSTANCE_URL=
SERVICENOW_TOKEN=

# Optional GCP Production Persistence (leave blank for automatic local BoltDB)
GCP_PROJECT_ID=
PORT=8080
```