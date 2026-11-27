# Kramik AI — Architecture & Implementation Plan: Native Android Field App + Web Ops Console

## 1. Platform Recommendation: Should Ops Be Web?

**Yes — keep Ops as a Web App, and build Field as a Native Android App.**

| Surface | Recommended Platform | Why |
| :--- | :--- | :--- |
| **Field Technician App** (`Persona A`) | **Native Android** (`android/`, Kotlin + Jetpack Compose) | Needs background `ForegroundService` audio streaming when screen locks in a pocket, hardware AEC/NS (`AcousticEchoCanceler`, `NoiseSuppressor`), Bluetooth industrial headset (`SCO`/HFP) routing, CameraX + flashlight torch for dark switchgear panels, Volume/PTT physical button barge-in for insulated gloves, haptics for Read-Back Safety Gate, and `Room` + `WorkManager` offline caching in zero-signal substations. |
| **Ops Supervisor Console** (`Persona B`) | **Web App** (existing `frontend/`, SvelteKit 5 + Tailwind) | Supervisors work at desks managing multi-plant operations: drag-and-drop OEM PDF uploads (`POST /api/manuals/upload`), wide audit tables (`GET /api/audit`), bilingual SOP review/editing (`POST /api/insights/{id}/approve`), and plant health monitoring (`GET /api/health`). Keeping Ops on Web reuses the existing SvelteKit dashboard with zero rewrite overhead. |

---

## 2. System Architecture & Contract Reuse

The existing Go backend (`backend/cmd/server/main.go`, `backend/internal/api/router.go`) **already exposes the exact transport needed by both clients**:

```text
+-----------------------------------+        WSS /ws/live (0x01 / 0x02 PCM + JSON)        +----------------------------------+
|  Android Field App (Kotlin)       | <=================================================> |  Go Orchestrator (:8080)         |
|  - AudioRecord 16kHz / Track 24kHz|                                                     |  - Gemini Live bridge            |
|  - CameraX 1024x768 JPEG frames   |        REST /api/health, /api/manuals, /api/audit   |  - SafetyGate (30s TTL)          |
|  - Room DB + WorkManager offline  | <-------------------------------------------------> |  - Pinecone / Local Cosine RAG   |
+-----------------------------------+                                                     |  - SAP / ServiceNow / Tally      |
                                                                                          +----------------------------------+
+-----------------------------------+        REST /api/* (+ live WS/SSE fleet feed)                      ^
|  Ops Web Console (SvelteKit)      | <------------------------------------------------------------------+
|  - PDF Manual Upload & Indexing   |
|  - Audit Log + Insight Approval   |
|  - Live Field Session Telemetry   |
+-----------------------------------+
```

### Existing Backend Contracts Reused As-Is (`backend/internal/live/protocol.go`, `backend/internal/api/router.go`)
- **WebSocket `/ws/live`:**
  - Binary `0x01` + `16,000 Hz`, 16-bit mono PCM (client -> server)
  - Binary `0x02` + `24,000 Hz`, 16-bit mono PCM (server -> client)
  - Client JSON: `session.init`, `vision.frame`, `text.turn`, `action.decision`
  - Server JSON: `telemetry`, `transcript.user`, `transcript.agent` (with `citations`), `audio.interrupt`, `action.confirm_required`, `action.executed`
- **REST `/api/*`:**
  - `GET /api/health`, `GET /api/manuals`, `POST /api/manuals/upload`, `GET /api/audit`, `GET /api/insights`, `POST /api/insights/{id}/approve`, `POST /api/insights/{id}/discard`

---

## 3. Target Repository Layout & Key Modules

All new Android files will follow the repository's `<= 250` lines/file guideline (`antigravity-engineering-skills-v2-hybrid`).

```text
kramik-ai/
├── backend/                 # Existing Go server + minor Ops live-telemetry & LAN CORS/config updates
├── frontend/                # Refocused purely on Ops Supervisor Web Console (`/` -> `/ops`)
└── android/                 # New Native Android Studio / Gradle project (Kotlin, Min SDK 26, Target SDK 35)
    ├── gradle/libs.versions.toml
    ├── build.gradle.kts
    └── app/src/main/
        ├── AndroidManifest.xml
        └── java/ai/kramik/field/
            ├── KramikApp.kt
            ├── MainActivity.kt
            ├── data/
            │   ├── remote/LiveWebSocketClient.kt      # OkHttp WS: 0x01/0x02 binary framing + JSON control
            │   ├── remote/KramikApiClient.kt          # Health, manuals cache sync, offline insight replay
            │   ├── remote/ProtocolModels.kt           # Kotlinx.serialization DTOs matching protocol.go
            │   └── local/OfflineManualStore.kt        # Room entities/DAO for offline SOPs & queued notes
            ├── audio/
            │   ├── FieldAudioService.kt               # ForegroundService (microphone) for pocket/gloved use
            │   ├── PcmCaptureEngine.kt                # AudioRecord 16kHz mono + AEC/NS + RMS/VAD barge-in
            │   └── PcmPlaybackEngine.kt               # AudioTrack 24kHz mono ring buffer + instant flush
            ├── vision/
            │   ├── ComponentCameraSheet.kt            # CameraX preview + torch + 1024x768 JPEG capture
            │   └── ImageEncoder.kt                    # Resize/compress JPEG (q=82) -> base64 vision.frame
            └── ui/
                ├── theme/Theme.kt                     # Space Dark + high-contrast Outdoor Sunlight mode
                ├── state/FieldViewModel.kt            # StateFlow orchestrator (Idle/Listening/Thinking/Speaking/Gate)
                ├── screen/FieldScreen.kt              # Voice-first screen, big glove-friendly controls, chat cards
                ├── components/VoiceActivityOrb.kt     # Native Jetpack Compose Canvas organic voice visualizer
                ├── components/ReadBackGateSheet.kt    # ModalBottomSheet + 30s countdown + haptic alert + confirm/abort
                ├── components/CitationSheet.kt        # Grounded manual excerpt & safety level drawer
                └── components/SettingsSheet.kt        # Plant selector, technician ID, backend URL (LAN/Tailscale/TLS)
```

---

## 4. Phased Implementation Plan

### Phase 0: Environment & Git Baseline Cleanup
1. **Clean workspace baseline:** Confirm whether to retain or supersede the web `/field` UI before refocusing `frontend/` on Ops.
2. **Android toolchain setup:** Currently `OpenJDK 17.0.15` is installed on this machine, while `Android Studio`, `Android SDK` (`sdkmanager`), `adb`, and `gradle` are not yet installed.
   - Install Android SDK (`platform-tools`, `platforms;android-35`, `build-tools;35.0.0`), Gradle wrapper, and configure an Android Emulator (`API 35`) or USB physical device via `adb`.
   - Ensure `Makefile` supports `make android-build`, `make android-test`, and `make ops-dev`.

### Phase 1: Go Backend Enhancements for Mobile + Live Ops Sync
Keep 100% backward compatibility with existing REST and `/ws/live` contracts, plus targeted additions:
1. **Live Ops Session Feed (`backend/internal/api/`):** Add a lightweight `GET /api/sessions` / `GET /api/ops/stream` (SSE or read-only WebSocket) so the Ops Web Console shows active Android technicians online in real time (plant, latency `rtt_ms`, noise floor `noise_db`, pending safety gate alerts).
2. **Mobile Network Ergonomics (`backend/internal/api/ws_handler.go`, `router.go`):**
   - Add WebSocket heartbeat/ping-pong keepalive for spotty 4G/5G cell handoffs at solar plants.
   - Ensure `AllowedOrigin` and Docker port forwarding (`0.0.0.0:8080`) allow a physical Android phone on LAN (`http://<mac-ip>:8080`) or emulator (`10.0.2.2:8080`) to connect smoothly.
3. **Offline Manual Sync Endpoint (`backend/internal/api/handlers.go`):** Optional `GET /api/manuals/{docId}/chunks` (or cached summary feed) so the Android app can pre-download plant manuals into Room DB before technicians drive to zero-connectivity sites.

### Phase 2: Android Core Networking & Bidirectional Audio Pipeline
1. **Protocol & WebSocket Client (`LiveWebSocketClient.kt`):**
   - Implement OkHttp WebSocket client connecting to `ws(s)://<host>/ws/live`.
   - Auto-send `session.init` on connect (`tenant_id`, `technician_id`, `language_hint`).
   - Parse incoming `0x02` binary frames directly into audio playback queue and JSON frames into sealed Kotlin `ServerEvent` models.
   - Reconnect with exponential backoff + session status indicator (`Connected` / `Reconnecting` / `Offline Cache`).
2. **Low-Latency 16kHz/24kHz PCM Audio Engine (`PcmCaptureEngine.kt`, `PcmPlaybackEngine.kt`, `FieldAudioService.kt`):**
   - Capture `AudioFormat.ENCODING_PCM_16BIT`, `16000 Hz`, mono (`CHANNEL_IN_MONO`) in 40 ms (`1,280 byte`) frames prefixed with `0x01`.
   - Enable hardware `AcousticEchoCanceler` and `NoiseSuppressor`, plus `AudioSource.VOICE_COMMUNICATION` so `AudioTrack` (`24000 Hz` output) doesn't trigger self-barge-in.
   - Compute real-time RMS dB & local VAD threshold; when user speaks during AI TTS playback, flush `AudioTrack` within `< 80 ms` and handle `audio.interrupt`.
   - Support Bluetooth headset SCO routing and **Volume-Down Push-to-Talk / Barge-In** (`onKeyDown` in `MainActivity.kt`) so technicians wearing heavy insulated gloves never need to tap glass mid-job.

### Phase 3: Android Field UI, Multimodal CameraX & Read-Back Safety Gate
1. **Glove-First, Sunlight-Readable Jetpack Compose UI (`FieldScreen.kt`, `Theme.kt`):**
   - Default high-contrast Dark + one-tap **Outdoor Sunlight** theme (pure white surface `#FFFFFF`, `#111827` ink, bold borders) tested for direct sun visibility.
   - Minimum `56dp-72dp` primary voice button, compact plant/connection header, and quick diagnostic chips (`Diagnose inverter E04`, `Check IGBT stock`, `ABB manual`, `Create SAP work order`) plus optional text input fallback.
   - Smooth 60fps Jetpack Compose `Canvas` voice visualizer driven directly by real `PcmCaptureEngine` / `PcmPlaybackEngine` RMS amplitude.
2. **CameraX "Snap & Ask" (`ComponentCameraSheet.kt`):**
   - CameraX `PreviewView` + `ImageCapture` with one-tap Flashlight/Torch toggle (critical inside dark electrical panels), tap-to-focus on inverter error LEDs/nameplates, and optional short voice/text caption.
   - Resize to `<= 1024x768` JPEG (`quality = 82`) and send over `/ws/live` as `vision.frame`.
3. **Read-Back Safety Gate (`ReadBackGateSheet.kt`):**
   - On `action.confirm_required`, vibrate device (`VibrationEffect`) + open high-visibility Safety Gate sheet showing system (`SAP_PM` / `ServiceNow`), summary, payload fields, and 30-second countdown bar.
   - Allows pure hands-free voice confirmation (*"Haan confirm karo"*) **or** oversized `CONFIRM` / `ABORT` buttons emitting `action.decision`.
4. **Offline Resilience (`OfflineManualStore.kt` + `WorkManager`):**
   - Cache retrieved citations and manual fault procedures in Room DB so steps stay readable offline.
   - Queue field notes / photos if signal drops and upload automatically once connectivity returns.

### Phase 4: Refocus Web Frontend as Ops Supervisor Console
1. **Make Ops the primary Web experience (`frontend/`):**
   - Redirect `/` directly to `/ops` (or render Ops Console at `/`), removing web `/field` duplication (or keeping a minimal deprecation/QR download banner pointing technicians to the Android APK).
2. **Upgrade Ops Console (`frontend/src/routes/ops/+page.svelte`):**
   - Add **Live Field Units** panel fed by the Phase 1 backend stream (active Android technician IDs, plant, audio RTT, noise dB, pending Read-Back actions).
   - Keep and polish OEM PDF upload (`POST /api/manuals/upload`), SAP/ServiceNow/Tally audit table (`GET /api/audit`), and Spoken Knowledge Flywheel bilingual insight approval (`GET /api/insights` -> approve/discard).

### Phase 5: Verification & Release
1. **Unit & Integration Tests:**
   - Android JVM unit tests (Protocol binary framing `0x01`/`0x02`, state machine transitions, offline Room queue, safety countdown).
   - Backend `go test -count=1 ./...` covering new `/api/sessions` & `/api/manuals/{id}/chunks` endpoints.
   - Web Ops `npm run check && npm run build`.
2. **End-to-End Field + Ops Verification:**
   - Run Go backend (`docker compose up` or `make dev`) + Android APK on Emulator/USB phone connected over ADB reverse (`adb reverse tcp:8080 tcp:8080`) or LAN IP.
   - Verify end-to-end voice/text query (`Diagnose inverter E04`), camera JPEG snap (`vision.frame`), SAP Read-Back Safety Gate (`action.confirm_required` -> `CONFIRMED`), and watch the resulting SAP Audit Log + Field Insight appear live in the Ops Web Console (`http://localhost:3000/ops`).

---

## 5. Open Decisions Needed Before Implementation Starts
1. **Android target environment:** Emulator (via Android SDK CLI / Android Studio) or physical Android phone over USB/LAN.
2. **Ops Web updates:** Add the **Live Field Units telemetry stream** in Ops now, or keep the current Ops endpoints (`audit`, `manuals`, `insights`) as-is for v1.
