# PROPAGANDA — Project State Snapshot

**Project Root:** `C:\Users\moh15\propaganda`  
**Engine Mode:** Universal Reference-Driven AI Video Production Engine (`config/formats/*.json` + `config/brand_kits/*.json`)  
**Default Format:** `reference-adaptive` (with `investigative-doc` preserved for classic PROPAGANDA episodes)  
**Last Updated:** 2027-01-01

## Completed & Verified Milestones

1. **Architecture, Identity, Motion & Strategy Docs (`docs/`):**
   - [architecture-and-stack.md](architecture-and-stack.md) — Approved system architecture (Local Modular Monolith + SQLite + HyperFrames/Remotion + Python `uv`).
   - [brand-guide.md](brand-guide.md) — CRT Noir visual identity, English typography (`Space Grotesk` / `Inter` / `JetBrains Mono`), `Cardless Cinema`, **Clean Blank CRT Screen** (zero text overlays on TV glass), Anti-Faceless A-Roll Return (`<= 25–30s`), `zero_music: true` (`-14 LUFS`).
   - [motion-easing-guide.md](motion-easing-guide.md) — Authoritative 4-curve Cubic Bezier easing system (`easeOut`, `easeIn`, `easeInOut`, `easeOutIn`), `cut`/`hold`, and 4-layer Hierarchical 3D Camera Rig.
   - [production-strategy.md](production-strategy.md) — Reversed Creative-First Strategy (Reference Analysis → Visual Rules → Bespoke Production → Selective Template Promotion).
   - [two-track-training.md](two-track-training.md) — Parallel Track 1 (Content Studio) & Track 2 (Blind Audio-Only `360p` Editing Studio).
   - [LESSONS_LEARNED_REFERENCE.md](LESSONS_LEARNED_REFERENCE.md) — Production pitfalls and deterministic fixes imported from VIS.

2. **Monorepo Packages, Engines & Workers:**
   - `packages/brand-kit` — Design tokens synced with the 4 authoritative easing curves, 25 16:9 TV-Head poses (`23` despilled RGBA cutouts + `14` VP9 alpha `.webm` loops `SIT_03..16`), 3 landscape 16:9 textures, 40 SFX files + catalog.
   - `packages/schemas` — 11 Zod v4 schemas + exported JSON Schemas (`source`, `project-config`, `story-blueprint`, `script` with `semanticWeight`, `rhythm-plan`, `assets`, `audio-timeline`, `timeline`, `template-manifest`, `feedback-item`, `style-dna`).
   - `packages/motion-engine` — Unified zero-dependency exports for `SmoothEasing`, `createCubicBezier`, `anim`, `evaluateCameraTrack` (`./easing`), and `computeCameraTransform` / `createCameraRig` (`./camera-rig`).
   - `packages/render-adapters` — TypeScript `renderComposition` (enforcing `--sdr`, `HYPERFRAMES_RENDER_LOCK=off`, system Chrome) + `listTemplates` / `generateTemplateContactSheet`.
   - `workers/python-media/.venv` — Python 3.12 (`scenedetect`, `opencv`, `yt-dlp`, `faster-whisper`, `vcsi`, `pillow`, `jsonschema`) + `analyze_reference.py`, `concat_master.py`, `mix_sfx_master.py`, `verify_media.py`.
   - `mcp/pixabay` — Built (`dist/index.js`), awaiting `PIXABAY_API_KEY` in `.env`.
   - `engines/hyperframes` & `engines/remotion-composer` — Cleaned of `~122 MB` of legacy demo bloat.

3. **Core Agent Skills (`skills/` — All 5 Skills in English):**
   - [skills/README.md](../skills/README.md)
   - [skills/propaganda-story-architect/SKILL.md](../skills/propaganda-story-architect/SKILL.md)
   - [skills/propaganda-scriptwriter/SKILL.md](../skills/propaganda-scriptwriter/SKILL.md)
   - [skills/propaganda-rhythm-editor/SKILL.md](../skills/propaganda-rhythm-editor/SKILL.md)
   - [skills/propaganda-asset-director/SKILL.md](../skills/propaganda-asset-director/SKILL.md)
   - [skills/propaganda-qa-reviewer/SKILL.md](../skills/propaganda-qa-reviewer/SKILL.md)

4. **Active Benchmarks & Projects (`projects/`):**
   - `projects/ref_en_001/` — Primary English reference benchmark (ColdFusion — *How 3 Million People Got Locked Out of their Bank*, `16:23`, `124` shots, `style-dna.json`, `visual-rules.md`).
   - `projects/ep_001_ueno_bank/` — Complete 5-skill English episode validation.
   - `projects/train_r1/` — Parallel Two-Track Training Round 1:
     - `track1_content/` — 5-chapter English investigative script (`1,461` words, 30 scenes).
     - `track2_editing/` — Blind audio-only `360p` previews (`00:00–01:00` + `01:00–02:00` with 4-curve easing, 3D camera rig, alpha WebM A-Roll, `0.0s` A/V drift).
   - `projects/_archive/` — Archived early Arabic & camera-rig sandboxes (`ref_001`, `demo_001_bespoke`, `test_aroll_3d_rig`).
   - `apps/rhythm-composer` — Interactive **Visual Rhythm & Scene Composer** (`http://127.0.0.1:5173/` via `pnpm rhythm`).
