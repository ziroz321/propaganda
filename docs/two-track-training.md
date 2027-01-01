# PROPAGANDA — Two-Track Parallel Training Protocol

> **Approved Training Architecture:** Decouple Content Writing from Audio-Driven Visual Editing so both studios train in parallel and benchmark cleanly.

## Parallel Tracks
- **Track 1 — Content Studio (`propaganda-story-architect` + `propaganda-scriptwriter`):**
  - **Input:** Reference YouTube URL + full transcript/research.
  - **Outputs:** `story/story-blueprint.json`, `story/story-review.md`, `script/script.json`, `script/script-av-table.md`.
  - **Focus:** Packaging, 30-second cliff survival, `BUT/THEREFORE` spine, English `150–160 wpm` craft, felt numbers.
- **Track 2 — Blind Audio-Only Editing Studio (`propaganda-rhythm-editor` + `propaganda-asset-director` + `propaganda-qa-reviewer`):**
  - **Input:** **Audio clip ONLY** (`20–30s` real voiceover WAV + word-level `audio-timeline.json`) — blind to the original video's visuals.
  - **Outputs:** `timeline/rhythm-plan.json` (loadable in `Visual Rhythm Composer`), real visual assets (`image-generator` editorial photography, archival captures, SVG maps/charts, TV-Head A-Roll), and a **fast `360p` (`640×360`, `draft`) preview MP4** mixed with SFX (`zero_music: true`, `-14 LUFS`).
  - **Benchmark:** Compare the `360p` blind edit against the original video to grade pacing, visual depth, and storytelling.

## Non-Negotiable Training Guardrails (Lessons Learned)
1. **Preview-First `360p` Law (Spec §14.4):** NEVER render `720p`/`1080p` during drafts or training iterations. Always render **`640×360` (`--quality draft`, `24fps`, `--sdr`)** first until approved.
2. **No Text-on-Black Slideware Law:** Plain text floating on solid black/dark metal is **forbidden** as a primary scene treatment. Every beat MUST carry a real visual layer (editorial photography, archival document/news capture, tactical map, data visualization, or TV-Head A-Roll) with typography acting as disciplined editorial counterpoint.
3. **Zero-Music SFX Policy (`zero_music: true`):** Voiceover + internal-peak-aligned SFX only (`-14 LUFS`, `av_drift_sec < 0.05`).
