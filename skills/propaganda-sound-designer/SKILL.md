---
name: propaganda-sound-designer
description: Zero-music investigative documentary SFX design, taste-calibrated sound selection, Openverse CC0 expansion, and Audio Station human-in-the-loop review for PROPAGANDA.
---

# PROPAGANDA — Sound Designer Skill (`zero_music: true`)

## 1. Mission & Taste-First Philosophy
Sound design in PROPAGANDA carries **100% of the sonic pacing** because background music is strictly forbidden (`zero_music: true`). Because SFX selection is deeply creative and taste-driven, **never guess blindly**:
1. **Read `docs/sound-taste-log.json` FIRST** (if it exists) before choosing SFX for any new episode — honor every human swap, deletion, and preferred `gain_db` recorded in `PROPAGANDA Audio Station`.
2. Draft a clean, restrained `sfx_events.json` using `packages/brand-kit/assets/sfx/sfx_catalog.json` (`48+` verified SFX with measured `peak_offset_ms`).
3. Hand off to the user inside **`apps/audio-station`** (`pnpm audio`) for rapid real-time auditioning, hot-swapping, and final `-14 LUFS / -1.5 dBTP` mastering.

---

## 2. Core Sound-Design Rules (Restraint Over Noise)
- **Zero Background Music:** Strictly VO + curated SFX + deliberate silence.
- **Peak-Aligned Cut Discipline:** Every impact, whoosh, swipe, and paper turn uses `align_to_peak: true` (`sfx_start = target_cut_ms - peak_offset_ms`).
- **Anti-Crowding Rule:** Never stack `> 3` SFX cues within a `3.0s` window unless designing an intentional fast montage burst.
- **Default Gain Ladder (Pre-Loudnorm — 5 Pro Stem Groups, 100% Real CC0 Recordings):**
  - `ambience_nature` (real rain, server fan hum, wind ambience): `-17 dB` to `-22 dB`
  - `camera` (soft lens zoom air, smooth pan swishes): `-10 dB` to `-13 dB`
  - `ui_evidence` (real paper turn, typewriter, camera shutter, pen writing, keyboard click): `-8.5 dB` to `-11 dB`
  - `transitions` (real fast whoosh, swish cut, short CRT static): `-7.5 dB` to `-9.5 dB`
  - `drama_impact` (real cinematic boom, riser, clock tick, deep thud): `-5.5 dB` to `-8.0 dB` (sparingly on real turning points!)
- **On-Demand Real Recordings:** When a scene calls for a real-world texture not in `sfx_catalog.json`, fetch commercial-safe `CC0` Freesound audio via:
  ```powershell
  workers\python-media\.venv\Scripts\python.exe workers\python-media\cli\fetch_openverse_sfx.py --query "<keywords>" --category <cat> --limit 1
  ```

---

## 3. Mastering & Human Review Loop
Run `workers/python-media/cli/mix_sfx_master.py` with `--sfx-stem-out` and `--audit-out` to produce:
- `-14.0 LUFS` / `-1.5 dBTP` mastered WAV
- Isolated `sfx_stem.wav`
- `sfx_audit_report.json` listing the **Top 5 Critical Listening Checkpoints** for instant review inside `apps/audio-station`.
