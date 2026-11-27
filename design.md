# DESIGN.md — Kramik AI Design System ("Tactile Substation Console")

## 1. Design Philosophy & Anti-Clone Guardrails
**Kramik AI MUST NOT look like Linear, Vercel, Apple, or a generic purple-gradient AI SaaS template.**
- **Visual Identity:** **"Tactile Substation Console"** — inspired by Fluke digital multimeters, Siemens industrial PLC terminals, and ISRO mission-control telemetry strips.
- **Core Principles:**
  1. **Machined Precision over Softness:** Replace blurry frosted glassmorphism and floating drop-shadows with crisp `1px` anodized borders, `4px`–`6px` precision chamfers, and subtle `+` corner registration crosshairs on primary telemetry modules.
  2. **Outdoor Sunlight & High-Noise Legibility:** High-contrast dark obsidian housing (`#0B0E14`) paired with luminous **Phosphor Teal (`#00E5C3`)** and **Safety Amber (`#FFB020`)** signals that remain unmistakable under harsh factory glare.
  3. **Glove-First Ergonomics:** Every primary field action button has a minimum touch target of `64px × 64px` (`76px` for the primary Mic/Live Session trigger) with physical tactile press states (`active:translate-y-[2px]`).
  4. **Telemetry Honesty:** Display real hardware-style metrics (`RTT: 620ms`, `NOISE FLOOR: -38dB`, `PINECONE: 42ms`, `SAP-PM: CONNECTED`) in tabular monospaced type.

---

## 2. Color System & Semantic Tokens

```css
:root {
  /* Surface Hierarchy (Anodized Basalt & Slate) */
  --bg-chassis:         #0B0E14;  /* Primary app background */
  --bg-panel:           #121721;  /* Card / module surface */
  --bg-panel-elevated:  #19202E;  /* Active acoustic strip & modals */
  --bg-recessed:        #080A0F;  /* Oscilloscope & terminal log wells */

  /* Structural Borders & Registration Marks */
  --border-hairline:    #242E3F;  /* Standard 1px machined border */
  --border-active:      #364663;  /* Focused / hover border */
  --tick-mark:          #475875;  /* Corner + crosshair ticks */

  /* Signal & Telemetry Accents */
  --signal-teal:        #00E5C3;  /* Live Gemini audio, verified status, primary CTA */
  --signal-teal-dim:    rgba(0, 229, 195, 0.12);
  --signal-amber:       #FFB020;  /* Read-Back Safety Gate, caution warnings */
  --signal-amber-dim:   rgba(255, 176, 32, 0.14);
  --signal-cobalt:      #3B82F6;  /* Grounded manual citations & RAG sources */
  --signal-cobalt-dim:  rgba(59, 130, 246, 0.14);
  --signal-crimson:     #EF4444;  /* Emergency ABORT, fault codes, offline state */
  --signal-crimson-dim: rgba(239, 68, 68, 0.14);

  /* Typography Ink */
  --ink-primary:        #F1F5F9;  /* High-contrast primary text */
  --ink-secondary:      #94A3B8;  /* Labels & secondary metadata */
  --ink-muted:          #64748B;  /* Timestamps & inactive ticks */
}

/* Industrial Hazard Stripe Utility (Used Exclusively on Read-Back Safety Gate) */
.hazard-stripe-amber {
  background: repeating-linear-gradient(
    -45deg,
    rgba(255, 176, 32, 0.16),
    rgba(255, 176, 32, 0.16) 10px,
    rgba(11, 14, 20, 0.85) 10px,
    rgba(11, 14, 20, 0.85) 20px
  );
  border: 1.5px solid var(--signal-amber);
}
```

---

## 3. Typography & Hierarchy
Load via Google Fonts in `app.html`:
1. **Display & Section Headers:** `'Chakra Petch', sans-serif` (Weights: 600, 700; uppercase tracking `0.06em` for console headers).
2. **Primary UI & Vernacular Transcripts:** `'Plus Jakarta Sans', 'Noto Sans Devanagari', sans-serif` (Weights: 400, 500, 600; line-height `1.55` so Hindi/Hinglish matras never clip).
3. **Telemetry, SKUs, Citations & Timestamps:** `'JetBrains Mono', monospace` (`font-variant-numeric: tabular-nums`).

---

## 4. Signature UI Components

### A. Acoustic Oscilloscope Strip (`Oscilloscope.svelte`)
- Full-width `88px` tall recessed well (`--bg-recessed`) at the top of the `/field` console.
- Renders a real-time **HTML5 Canvas 60fps waveform** driven by Web Audio `AnalyserNode`:
  - **Idle / Listening:** Crisp horizontal phosphor-teal baseline with calibrated `-40dB / -20dB / 0dB` grid ticks.
  - **Technician Speaking:** Dynamic teal waveform bars reacting to mic amplitude.
  - **Kramik AI Speaking:** Smooth cobalt-to-teal harmonic wave.
  - **Barge-In Triggered:** Instant amber flash indicator (`BARGE-IN DETECTED`).
- Top-right corner telemetry pills: `RTT 615ms` | `PINECONE 38ms` | `16kHz PCM`.

### B. Corner-Tick Telemetry Card (`TelemetryCard.svelte`)
- Every structural module uses `rounded-[4px]`, `1px solid var(--border-hairline)`, and tiny `6px` SVG `+` crosshairs positioned at the 4 corners (`top-1.5 left-1.5`, etc.) in `--tick-mark`.

### C. Safety-Interlock Read-Back Gate (`ReadBackGate.svelte`)
- Slides into prominence whenever `ACTION_CONFIRM_REQUIRED` fires.
- Wrapped in `.hazard-stripe-amber` header bar with pulsing status dot: `SAFETY INTERLOCK // VOICE CONFIRMATION REQUIRED`.
- Displays structured JSON-to-Human summary:
  - **System:** `SAP S/4HANA PM`
  - **Operation:** `CREATE_WORK_ORDER + RESERVE_PART`
  - **Asset:** `INV-BLR-04 (ABB PVS-100)`
  - **Part SKU:** `SKU-IGBT-402 × 1`
- Two oversized tactile buttons (`64px` height):
  - Left (65% width): **`CONFIRM ACTION [SAY "HAAN"]`** (`--signal-teal` fill, `#051B16` bold text).
  - Right (35% width): **`ABORT [ESC]`** (`--signal-crimson-dim` fill, `--signal-crimson` border & text).

### D. Inline Grounded Citation Strip (`CitationBadge.svelte`)
- Appears directly below Kramik AI's spoken transcript bubble.
- Displays clickable chips: `[DOC] ABB_PVS100_Manual.pdf · p.45 · 96% MATCH` — tapping opens a high-contrast slide-over drawer showing the exact highlighted manual excerpt and safety warning box.

---

## 5. Screen Layouts & Navigation Architecture

### Route 1: `/field` — Frontline Technician Console (Mobile-First, Single-Column Ergonomic)
- **Top Status Rail (`48px`):** Kramik AI custom SVG Acoustic-K monogram + Active Site Selector (`PLANT-PUNE-02`) + Switch to `/ops` button.
- **Acoustic Oscilloscope Strip (`88px`):** Live waveform + latency & noise floor telemetry.
- **Live Conversation & Diagnostic Feed (Flex-1 Scrollable):**
  - Alternating **Technician** (right-aligned, amber accent bar, Hinglish transcript + optional thumbnail of snapped photo) and **Kramik AI** (left-aligned, teal accent bar, Hinglish response + structured numbered repair steps + `CitationBadge` chips).
- **Sticky Bottom Tactile Dock (`116px`):**
  - Left (`72px × 72px`): **SNAP PHOTO** camera button (opens live viewfinder modal or uploads test equipment image).
  - Center (Flex-1, `72px` height): **START LIVE SESSION / MUTE MIC** primary hardware toggle with live state label (`LISTENING — SPEAK HINGLISH` / `AI SPEAKING — INTERRUPT ANYTIME`).
  - Right (`72px × 72px`): **QUICK DEMO PROMPT** drawer button (lets judges/testers trigger realistic noisy field voice/text scenarios with one tap if testing without a mic).

### Route 2: `/ops` — Supervisor & Knowledge Operations Command (Desktop Split-Grid)
- **KPI Telemetry Strip (4 equal cards):** `ACTIVE FIELD SESSIONS`, `AVG RESOLUTION MTTR (4.2m vs 46m)`, `SAP/SNOW ACTIONS EXECUTED`, `PENDING KNOWLEDGE CAPTURES`.
- **Main 2-Column Workspace:**
  - **Left Column (60%):**
    - **Tab 1 — Enterprise Action Audit Log:** Real-time table of SAP Work Orders, Part Reservations, and ServiceNow ticket closures with status (`CONFIRMED_BY_VOICE`, `ABORTED`), technician ID, timestamp, and expandable JSON payload.
    - **Tab 2 — Knowledge Base & Manual Ingestion:** Drag-and-drop PDF uploader + list of indexed manuals in Pinecone (`ABB PVS-100`, `Siemens 3WL`, `Kirloskar KDS`) with chunk counts and namespace status.
  - **Right Column (40%):**
    - **Spoken Knowledge Flywheel Queue:** Cards showing technician-captured field fixes awaiting supervisor sign-off, with `[APPROVE & INDEX TO PINECONE]` and `[DISCARD]` actions.