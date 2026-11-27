# INTEGRATIONS.md — Protocol, Tool Calling & ERP Integration Contracts

## 1. Client ↔ Backend WebSocket Protocol (`WSS /ws/live`)

### Client → Server Messages
1. **Binary Frame (`0x01` prefix + raw PCM bytes):**
   - `16,000 Hz`, 16-bit signed integer, mono, little-endian audio frames sent every `40ms` (`1,280 bytes`).
2. **JSON Control Frames:**
   - `{"type": "session.init", "tenant_id": "plant-pune-02", "technician_id": "TECH-104", "language_hint": "hinglish"}`
   - `{"type": "vision.frame", "mime_type": "image/jpeg", "data_base64": "<base64>", "caption": "Inverter LED blinking red 3 times"}`
   - `{"type": "text.turn", "text": "ABB PVS-100 inverter mein E04 fault aa raha hai, kya karoon?"}` *(Fallback/demo text turn injected directly into Gemini Live)*
   - `{"type": "action.decision", "action_id": "act_9921", "decision": "CONFIRMED" | "ABORTED"}` *(Triggered by UI button or voice intent)*

### Server → Client Messages
1. **Binary Frame (`0x02` prefix + raw PCM bytes):**
   - `24,000 Hz`, 16-bit signed integer, mono, little-endian synthesized speech from Gemini Live.
2. **JSON Event Frames:**
   - `{"type": "telemetry", "rtt_ms": 612, "pinecone_ms": 38, "noise_db": -34}`
   - `{"type": "transcript.user", "text": "Inverter B-2 mein E04 error aa raha hai", "final": true}`
   - `{"type": "transcript.agent", "text": "E04 DC bus overvoltage fault hai. Pehle DC isolator switch off karein...", "citations": [...]}`
   - `{"type": "audio.interrupt"}` *(Instructs client to flush playback ring buffer immediately on barge-in)*
   - `{"type": "action.confirm_required", "action_id": "act_9921", "system": "SAP_PM", "summary": "Create SAP Work Order for INV-B2 & Reserve 1x SKU-IGBT-402", "payload": {...}, "expires_in_sec": 30}`
   - `{"type": "action.executed", "action_id": "act_9921", "status": "SUCCESS", "reference_id": "SAP-WO-4009182", "details": {...}}`

---

## 2. Gemini Live System Instruction & Tool Declarations

### System Prompt (`internal/live/session.go`)

```text
You are Kramik AI, a hands-free industrial field co-pilot assisting Indian technicians and plant engineers.
- LANGUAGE: Mirror the user's natural code-switched language (Hinglish, Tanglish, or Indian English). Keep spoken responses crisp, calm, and structured into short actionable steps (max 2-3 sentences per turn) suitable for noisy factory floors.
- GROUNDING: Always call `search_technical_manuals` before giving repair procedures, voltage tolerances, or torque specs. Never guess safety steps. Cite the manual name and page number naturally.
- SAFETY INTERLOCK: Whenever the user asks to create a work order, reserve spare parts, or close a ticket, call the corresponding tool. The system will pause execution and ask you to read back the exact details aloud. Ask the user clearly: "Kya main ise confirm karoon?" and wait for explicit confirmation (`confirm_pending_action`) before proceeding.
```

### Tool Function Schemas
1. `search_technical_manuals(query: string, equipment_model?: string)`
2. `check_sap_inventory(part_sku: string, plant_code: string)`
3. `create_sap_work_order(equipment_id: string, fault_code: string, priority: "HIGH"|"MEDIUM"|"LOW", summary: string)`
4. `reserve_sap_spare_part(part_sku: string, quantity: number, equipment_id: string, plant_code: string)`
5. `update_servicenow_ticket(ticket_number: string, status: "IN_PROGRESS"|"RESOLVED", resolution_note: string)`
6. `confirm_pending_action(action_id: string, approved: boolean)` *(Allows pure hands-free voice confirmation when user says "Haan confirm karo" or "Cancel karo")*
7. `capture_field_insight(equipment_model: string, symptom: string, root_cause: string, resolution_steps: string)`

---

## 3. Pinecone Serverless Schema (`github.com/pinecone-io/go-pinecone/v7`)
- **Index Name:** `kramik-manuals`
- **Metric:** `IndexMetricCosine` | **Dimension:** `768`
- **Namespace Strategy:** `tenant_<tenant_id>` (e.g., `tenant_plant-pune-02`)
- **Metadata Schema per Vector:**

```json
{
  "doc_id": "MAN-ABB-PVS100",
  "manual_title": "ABB PVS-100-TL String Inverter Service Manual",
  "equipment_family": "SOLAR_INVERTER",
  "page_number": 45,
  "section": "4.2 Fault Code E04 - DC Bus Overvoltage",
  "safety_level": "HIGH_VOLTAGE_PPE_REQUIRED",
  "source_type": "OEM_PDF | FIELD_CAPTURED_SOP",
  "text": "Fault E04 indicates DC link voltage exceeded 1050V..."
}
```

---

## 4. Enterprise ERP / FSM Connectors (`internal/connectors/`)

### A. SAP S/4HANA Plant Maintenance & Material Management (`sap.go`)
- **Live Mode Endpoints:**
  - `POST /API_MAINTENANCEORDER/MaintenanceOrder` (OData v4 Work Order creation)
  - `GET /API_MATERIAL_STOCK_SRV/A_MatlStkInAcctCast?$filter=Material eq '{part_sku}'`
  - `POST /API_RESERVATION_DOCUMENT_SRV/A_ReservationDocumentHeader`
- **Sandbox Mode (`ERP_MODE=sandbox`):**
  - Stateful in-memory + BoltDB SAP simulator pre-loaded with realistic Indian plant assets (`INV-BLR-04`, `ACB-PUNE-02`, `PUMP-CHN-09`) and spare SKUs (`SKU-IGBT-402` — 6 units in Pune Store, `SKU-RELAY-24V` — 14 units, `SKU-FAN-80MM` — 2 units). Returns authentic SAP document numbers (`SAP-WO-4009xxx`, `SAP-RES-7001xxx`).

### B. ServiceNow Field Service Management (`servicenow.go`)
- **Live Mode Endpoint:** `PATCH /api/now/table/wm_order/{sys_id}`
- **Sandbox Mode:** Pre-seeded with open tickets (`INC0041902`, `INC0041908`), updates state to `Resolved`, appends bilingual voice transcript summary, and returns audit confirmation.

### C. Tally Prime Bridge (`tally.go`)
- Generates Tally-compatible XML/JSON Stock Journal & Material Outward voucher payloads for mid-sized Indian manufacturing plants using Tally Prime alongside or instead of SAP.

---

## 5. REST API Endpoints for `/ops` Supervisor Dashboard
- `GET  /api/health` — Returns status of Gemini Live key, Pinecone index connection, and ERP mode.
- `GET  /api/manuals` — Lists indexed OEM manuals and chunk statistics.
- `POST /api/manuals/upload` — Accepts multipart `.pdf` upload, extracts text page-by-page, generates embeddings, and upserts to Pinecone.
- `GET  /api/audit` — Lists all SAP/ServiceNow/Tally actions with Read-Back Gate status (`CONFIRMED`, `ABORTED`, `EXPIRED`).
- `GET  /api/insights` — Lists field-captured insights (`PENDING_REVIEW` / `APPROVED`).
- `POST /api/insights/{id}/approve` — Approves a field insight, embeds it, and upserts it into Pinecone as `FIELD_CAPTURED_SOP`.