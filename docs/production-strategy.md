# PROPAGANDA — Reversed Creative-First Production Strategy

> **Approved Architectural Decision:** Reverse the traditional template-first pipeline so rigid templates never bottleneck creative direction.

## Approved 3-Stage Cycle

```text
1. Reference Video
       ↓  (analyze_reference.py + Core Analysis Agent)
   Style DNA & Visual Rules (style-dna.json + visual-rules.md)
       ↓
2. Bespoke Video Production (free creative scenes guided only by visual rules & brand identity)
       ↓  (User Review & Approval)
3. Promote to Template (selectively promote proven approved shots into templates/)
```

## Core Principles
1. **Identity & Rules Come From Evidence, Not Guesswork:** Reference videos are analyzed deterministically first (`PySceneDetect`, OpenCV palette/contrast, `VCSI` contact sheet, `faster-whisper` pacing) before extracting high-level directing rules.
2. **Templates Are a Byproduct, Not a Cage:** The 8 existing templates in `templates/` serve strictly as **optional reference examples**, not mandatory constraints.
3. **Selective Promotion on Approval:** Any bespoke scene that performs strongly and receives user approval can be refactored into `template.html` + `schema.json` + `default.config.json` + `preview/contact-sheet.png` for reuse.
4. **Non-Negotiable Production Invariants:**
   - **Channel Language:** English (`en`) — `150–160 wpm` documentary cadence.
   - **Cardless Cinema:** Zero web cards, pill badges, or synthetic dev/HUD labels.
   - **Deterministic Motion:** `cubicBezier` entry/exit via `.seek()` only (no `linear` or `requestAnimationFrame`).
   - **Zero-Music Sound Design:** Voiceover + SFX only (`zero_music: true`, `-14 LUFS`, `av_drift_sec < 0.05`).
   - **Uniform Video Output:** `--sdr` forced in HyperFrames, `h264 / yuv420p` across all clips.
