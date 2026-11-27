# SPEC.md — Kramik AI Product & Functional Specification

## 1. Product Overview
**Kramik AI** is a hands-free, bidirectional voice-and-vision enterprise knowledge and decision agent built for frontline field technicians, solar/telecom site engineers, and factory maintenance staff operating in high-noise environments.

Unlike passive text-based RAG chatbots, Kramik AI operates as a **closed-loop field co-pilot**:
1. **Listen & See:** Streams raw 16 kHz microphone audio and on-demand camera frames over WebSocket/WebRTC to the **Gemini Live API**, understanding natural code-switched speech (**Hinglish, Tanglish, Marathi-English, and Indian English**) amid 75–90 dB industrial background noise.
2. **Retrieve & Reason:** Executes sub-100ms cross-lingual semantic retrieval against **Pinecone Serverless** to synthesize answers from dense English OEM manuals, SOPs, and historical fault logs into concise, step-by-step spoken vernacular instructions.
3. **Verify & Execute:** Converts spoken technician intent into deterministic enterprise API calls (**SAP PM/MM**, **ServiceNow FSM**, **Tally ERP**) protected by a mandatory **Spoken Read-Back Safety Gate**.
4. **Capture & Evolve:** Automatically structures spoken technician resolution notes into verified troubleshooting entries and upserts them back into the enterprise knowledge base.

---

## 2. Target Personas & User Journeys

### Persona A: Frontline Field Technician (`/field`)
- **Profile:** Rakesh (32), Senior Solar & Substation Maintenance Engineer in Pune/Bengaluru. Speaks conversational Hinglish/Marathi; reads technical codes (`ERR-402`, `IGBT`, `MPPT`) in English; wears insulated work gloves outdoors in bright sunlight.
- **Primary Goals:**
  - Diagnose inverter/breaker faults hands-free while holding a multimeter.
  - Snap a photo of a burned relay or LED blink pattern and ask *"Yeh kaunsa fault code hai aur iska reset step kya hai?"*
  - Order a replacement part in SAP or close a ServiceNow ticket purely by voice with zero form typing.

### Persona B: Plant Maintenance Supervisor & Knowledge Admin (`/ops`)
- **Profile:** Ananya (38), Reliability & Maintenance Lead monitoring 45 field engineers across 3 plants.
- **Primary Goals:**
  - Monitor live field sessions, real-time latency telemetry, and Mean Time to Repair (MTTR) metrics.
  - Upload new OEM PDF manuals and SOPs into Pinecone namespaces.
  - Audit all SAP/ServiceNow mutations triggered by voice agents.
  - Approve or edit field-captured tribal knowledge before publishing to the global index.

---

## 3. Core Functional Requirements

### FR-01: Bidirectional Voice Streaming & Barge-In
- **Audio Capture:** Browser/PWA captures microphone input via `AudioWorklet` at **16,000 Hz, 16-bit mono PCM (little-endian)** and streams binary frames over a persistent WebSocket (`WSS /ws/live`).
- **Audio Playback:** Plays **24,000 Hz, 16-bit mono PCM** audio chunks streamed from Gemini Live via a jitter-buffered Web Audio API ring buffer.
- **Mid-Sentence Interruption (Barge-In):** If the technician speaks while Kramik AI is speaking (`VAD energy > threshold`), the client immediately flushes the local audio playback buffer within `< 80ms` and sends an interrupt signal so the model pivots cleanly without talking over the user.
- **Acoustic Resilience:** System prompt and client-side `WebRTC` noise suppression (`echoCancellation: true`, `noiseSuppression: true`, `autoGainControl: true`) isolate human speech from turbine/generator hum.

### FR-02: Multimodal "Snap & Ask" Visual Diagnostics
- Technicians can tap the oversized **SNAP COMPONENT** trigger (or say *"Photo dekho"*) to capture a `1024x768` JPEG frame (`quality: 0.82`).
- The JPEG frame is injected inline into the active Gemini Live session alongside the spoken audio stream.
- The model cross-references visual indicators (LED blink sequences, charred terminal blocks, pressure gauge needles, nameplate model numbers) against retrieved Pinecone manual chunks.

### FR-03: Cross-Lingual Enterprise RAG (Pinecone Serverless)
- When a technical query is detected, the Go orchestrator invokes the `search_technical_manuals` tool:
  1. Translates/expands the code-switched Hinglish query into technical English search queries while preserving exact equipment model IDs and error codes.
  2. Queries **Pinecone Serverless** using dense embeddings (`text-embedding-004` / `gemini-embedding-001`, 768 dims) filtered by `tenant_id` and `equipment_family`.
  3. Returns top-4 grounded chunks with `manual_title`, `doc_id`, `page_number`, `safety_warning`, and `confidence_score`.
  4. Kramik AI speaks the step-by-step fix in natural Hinglish while pushing structured **Citation Cards** to the screen.

### FR-04: Grounded Action Execution & Spoken Read-Back Safety Gate
- Supported enterprise tools:
  - `check_sap_inventory(part_sku, plant_code)` — Read-only; executes immediately.
  - `create_sap_work_order(equipment_id, fault_code, priority, description)` — **Mutating; requires Read-Back Gate.**
  - `reserve_sap_spare_part(part_sku, quantity, work_order_id, plant_code)` — **Mutating; requires Read-Back Gate.**
  - `update_servicenow_ticket(ticket_id, state, resolution_notes)` — **Mutating; requires Read-Back Gate.**
- **Read-Back Gate State Machine:**
  1. `PENDING_CONFIRMATION`: Backend intercepts mutating tool call, holds payload in session state (`TTL: 30s`), emits `ACTION_CONFIRM_REQUIRED` event to UI, and instructs Gemini to read back exact parameters aloud (e.g., *"Main SAP mein Breaker B-2 ke liye Work Order aur 1 unit SKU-8841 reserve kar raha hoon. Kya main confirm karoon?"*).
  2. `CONFIRMED`: Technician says *"Haan, confirm karo"* / *"Yes, proceed"* (or taps **CONFIRM**). Backend executes the ERP REST call, logs an immutable audit record, and speaks the generated SAP/ServiceNow reference ID.
  3. `ABORTED` / `TIMED_OUT`: Technician says *"Nahi, cancel karo"* or taps **ABORT [ESC]**, or 30 seconds elapse without confirmation. Payload is discarded safely.

### FR-05: Spoken Knowledge Flywheel (Auto-Capture)
- At ticket closure, if the technician describes a workaround or root cause not covered in the OEM manual, Kramik AI calls `capture_field_insight(equipment_id, symptom, root_cause, fix_steps, language)`.
- The insight is structured into clean bilingual metadata (English + Hinglish) and queued in `/ops` (`status: PENDING_REVIEW`). Once approved by a supervisor, it is embedded and upserted into Pinecone so every technician benefits immediately.

---

## 4. Non-Functional Requirements & SLAs
- **End-to-End Voice Turn Latency (p50):** `< 850 ms` from end-of-speech to first audio byte playback.
- **Pinecone Retrieval Latency (p90):** `< 100 ms`.
- **Offline / Poor-Network Graceful Degradation:** If cellular connectivity drops (`3G/edge`), the PWA caches the active session's retrieved manual steps locally in IndexedDB and queues pending voice notes for sync upon reconnection.
- **Zero-Config Local Demo Mode:** Must run locally out-of-the-box with a single command (`docker compose up` or `make dev`) using built-in realistic SAP/ServiceNow sandboxes and pre-seeded Indian industrial manuals (ABB Solar Inverter `PVS-100`, Siemens `3WL` Air Circuit Breaker, Kirloskar Industrial Pump SOPs).