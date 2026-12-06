# DESIGN.md — Kramik AI Field Console Design System

## 1. Reference Style Analysis & Design Notes
Derived from the mobile voice-assistant reference while preserving Kramik AI's signature **Obsidian / Cyan-Teal / Ice-Blue / Amber** palette (`--bg`, `--accent`, `--accent-ice`, `--warn`):

1. **Single Continuous Atmospheric Canvas (Zero Boxed Chrome):**
   - Replace rigid `border-t` / `border-b` horizontal compartments with a single full-height vertical canvas (`100dvh`).
   - A soft, multi-layered radial ambient glow in `--accent` (`#4BBED0`) and `--accent-ice` (`#91D9F2`) breathes behind the conversation and waveform, fading smoothly toward the bottom dock.
2. **Editorial Conversational Greeting Header:**
   - Top-left hierarchy uses two clean, unhurried typographic lines:
     - **Line 1 (Light Greeting):** Thin/light weight (`font-light`, `24px–28px`, soft ink) — e.g., `Hello, Tech-104`.
     - **Line 2 (Prompt / Active State):** Regular/medium weight (`26px–30px`, high-contrast ink) — e.g., `Can I help you?` (dynamically shifting to `Listening to you...`, `Checking plant manuals...`, or compacting softly as conversation grows).
   - Minimal floating top bar: borderless plant selector pill on the left; subtle theme toggle and `Ops` switch on the right.
3. **Floating High-Contrast Pill Chat Bubbles:**
   - **User Bubble (Right-Aligned):** Generously rounded (`rounded-[26px] rounded-br-[8px]`), crisp elevated fill, comfortable `px-5 py-3.5` padding, clean `15.5px` body copy, zero technical clutter.
   - **Thinking Pill (Left-Aligned):** Compact floating pill (`rounded-full px-5 py-3.5`) with three subtle pulsing dots (`• • •`) — no repetitive avatar icon.
   - **Agent Bubble (Left-Aligned):** Clean floating rounded card (`rounded-[26px] rounded-bl-[8px]`) without debug latency badges (`TURN ms`, `PINECONE ms`) or avatar clutter. Safety warnings, numbered steps, and OEM manual citations sit cleanly inside the card.
4. **Delicate Multi-Strand Harmonic Waveform (`BioOrganism.svelte`):**
   - Replaces the heavy 3D WebGL biological mesh with a lightweight, 60fps 2D Canvas **spindle-tapered multi-strand harmonic wave**.
   - 5 ultra-thin (`1px–1.5px`) translucent sinusoidal/bezier strands weave across a quiet horizontal baseline and taper smoothly to a single point at both left and right edges ($\sin^2(\pi x)$ envelope).
   - Driven by spring-damped audio telemetry (`rms`, `low`, `mid`, `high`, `onset`) in `--accent-ice` and `--accent` (shifting to `--warn` on barge-in).
5. **Concentric Halo Microphone Trigger (`FieldComposerDock.svelte`):**
   - Centered at the bottom with a translucent outer halo ring (`84px`) and an inner glowing circular microphone button (`60px`).
   - Secondary actions (Camera snap on left, Keyboard/Scenarios on right) sit as quiet, unobtrusive floating circular triggers with zero telemetry pill noise.

---

## 2. Color Tokens (Preserved Palette)

| Token | Dark Mode (`[data-theme="dark"]`) | Light Mode (`[data-theme="light"]`) | Role |
| :--- | :--- | :--- | :--- |
| `--bg` | `#080B0F` | `#F2F6F8` | Primary base canvas |
| `--surface` | `#111820` | `#FFFFFF` | Elevated cards & modals |
| `--surface-alt` | `#161F2A` | `#E7EEF2` | Secondary surfaces |
| `--ink` | `#E5EBED` | `#101921` | Primary typography |
| `--muted` | `#8C9BA4` | `#536570` | Secondary copy & labels |
| `--accent` | `#4BBED0` | `#0E7B8C` | Primary cyan-teal signal & mic orb |
| `--accent-ice` | `#91D9F2` | `#1D6A8A` | Luminous wave strands & highlights |
| `--warn` | `#D9A65A` | `#A66D14` | Read-back safety gate & barge-in |
| `--danger` | `#E06C75` | `#B42318` | Session stop & critical alerts |
