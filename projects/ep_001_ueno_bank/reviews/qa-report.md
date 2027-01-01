# PROPAGANDA — Continuous QA Report (`ep_001_ueno_bank`)

- **Stage & Scope:** Pre-Production Full Audit (`story-blueprint.json` + `script.json` + `rhythm-plan.json` + `assets.json`)
- **Review Authority:** Advisory Only (zero production files modified)
- **Verdict:** **`PASS`** (0 Critical | 2 Warnings | 1 Info)

## 6-Domain Scorecard

| Domain | Status | Evidence |
| :--- | :---: | :--- |
| **1. Visual Pacing & Repetition** | `✓ PASS` | 32 shots across all 5 rhythm bands; `71.9%` hard cuts; `3` flash cuts (at cap); zero adjacent type repeats; zero stagnant non-A-roll holds (`>5s`). |
| **2. Brand Consistency (`Cardless`)** | `✓ PASS` | Zero web cards/pills/dev HUD junk; `25.5%` TV-Head A-Roll (`STAND_*` for impact, `SIT_*` for analysis); all 5 poses verified in `packages/brand-kit`. |
| **3. Motion Quality** | `N/A` | Pre-render stage — deterministic `.seek()` & safe 3D camera bounds enforced for upcoming Stage B render. |
| **4. Audio-Visual Sync (`zero_music`)** | `✓ PASS` *(2 notes)* | Strict `zero_music: true`; 3 deliberate silence/blackout beats (`sh_05`, `sh_24`, `sh_28`); pending Stage B audio lock (`fb_001`) & SFX peak-offset calculation (`fb_003`). |
| **5. Render Artifact** | `N/A` | Pre-render stage — `verify_media.py` (`--sdr`, `h264/yuv420p`, `-14 LUFS`) will run after first render. |
| **6. Narrative Clarity & Factuality** | `✓ PASS` | 100% of figures, dates, and entities verified against `ref_en_001/analysis/transcript.json` + `reference-sheet.jpg`; strict `BUT/THEREFORE` spine. |

## Actionable Findings (`reviews/feedback-queue.json`)

| ID | Severity | Scene | Observation | Concrete Fix |
| :--- | :---: | :---: | :--- | :--- |
| `fb_001` | `warning` | `CH01_SC01` | `rhythm-plan.json` (`67.15s`) is a condensed Stage A pacing cut prior to full chapter voiceover. | Lock Stage B `timeline.json` to `audio-timeline.json` (`timingSource='audio_locked'`) once VO is ready. |
| `fb_002` | `warning` | `CH01_SC01` | 2 stock clips pending (`PIXABAY_API_KEY` not yet set). | Set `PIXABAY_API_KEY` for `mcp/pixabay` or generate dark-noir fallback stills before rendering. |
| `fb_003` | `info` | `CH02_SC02` | `sh_15` `slam_tight` peak at `1.8s` must align by WAV transient peak, not file start. | Apply `sfx_start_ms = target_cut_ms - peak_offset_ms` in Stage B `timeline.json`. |
