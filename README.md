# PROPAGANDA

**Universal Reference-Driven AI Video Production Engine**  
*(Produce any video format — Reels/Shorts, Ads, Explainers, Tutorials, Stories, News, Podcast Clips, or Documentaries — starting from any reference video or format profile)*

## Repository Layout

```text
propaganda/
├── apps/
│   ├── audio-station/         # Interactive SFX Timing, Mix & Taste-Log UI (React + Vite + local FFmpeg API)
│   ├── core/                  # Core orchestration API server (Fastify) & CLI
│   └── rhythm-composer/       # Interactive Visual Rhythm & Scene Composer (React + Vite)
├── config/
│   ├── formats/               # Pluggable Format Profiles (reference-adaptive, short-vertical, commercial-ad, explainer, tutorial, story, news, podcast, investigative-doc)
│   ├── brand_kits/            # Swappable visual identity configs (universal-clean, propaganda-noir)
│   ├── model_tiers.json       # Multi-provider LLM tier routing
│   └── scene_types_catalog.json # Universal scene types & Ratio-Based Motion Triggers
├── data/                      # Local SQLite runtime state (gitignored)
├── docs/                      # Architecture, Brand Identity, Motion Easing, Strategy & Lessons
├── engines/
│   ├── hyperframes/           # HyperFrames reference compositions & deterministic patterns
│   └── remotion-composer/     # Remotion 4 documentary charts, maps, KPI & terminal components
├── mcp/
│   └── pixabay/               # Local Pixabay stock photo/video MCP server
├── packages/
│   ├── brand-kit/             # Design tokens, TV-Head PNG cutouts & textures, SFX catalog (heavy videos local-only)
│   ├── model-router/          # Multi-provider LLM tier routing package
│   ├── motion-engine/         # 4-curve Cubic Bezier easing & continuous 3D camera track engine
│   ├── render-adapters/       # Local HyperFrames SDR render runner & template contact-sheet builder
│   └── schemas/               # Canonical Zod v4 contracts + exported JSON Schemas
├── projects/                  # Episode blueprints, scripts, HTML scenes, JSON manifests (heavy media gitignored)
│   ├── ref_en_001/            # English ColdFusion benchmark (style-dna.json + visual-rules.md)
│   ├── ep_001_ueno_bank/      # End-to-end 5-skill English episode benchmark
│   ├── ep_001_one_man_crisis/ # Multi-chapter episode workspace (code & manifests tracked; media local-only)
│   ├── train_r1/              # Parallel Two-Track Training (Track 1 Content + Track 2 Blind 360p Edit)
│   └── _archive/              # Archived early prototypes & rig sandboxes (gitignored)
├── skills/                    # Production Agent Skills (Story, Script, Rhythm, Assets, Sound, Watch, QA)
├── templates/                 # 43 reference scene templates (HTML + JSON + preview PNGs)
└── workers/
    └── python-media/          # Python 3.12 deterministic media worker (PySceneDetect, Whisper, VCSI, FFmpeg)
```

## Core Commands

```powershell
# Typecheck & build all TypeScript workspace packages
pnpm typecheck
pnpm build

# Re-export canonical JSON Schemas from Zod
pnpm schemas:export

# Validate reference templates
pnpm validate:templates

# Launch the Visual Rhythm & Scene Composer UI (http://127.0.0.1:5173)
pnpm rhythm

# Launch the Audio Station UI (http://127.0.0.1:5174, requires local Python + FFmpeg)
pnpm audio

# Start core API server / CLI
pnpm core
pnpm core:cli
```

## Hybrid Development (GitHub + Local)
- **Tracked on GitHub:** All TypeScript/React/Python code, skills, docs, configs, JSON schemas, templates, lightweight PNG cutouts, SFX, and project scripts/manifests (under `1,000` files).
- **Local-only (gitignored):** `.env`, SQLite databases in `data/`, Python `.venv`/`.models`, heavy TV-Head video/GIF animations (`packages/brand-kit/assets/tv-head/`), `projects/_archive/`, all project media (`.mp4/.webm/.wav/.mp3/.png/.jpg`), and duplicated vendored JS inside `projects/`.
- After cloning on another machine, copy `.env.example` to `.env`, run `pnpm install`, and set up `workers/python-media/.venv` + local FFmpeg/Chrome for rendering.

## Core Production Principles (Configurable per Format Profile)
1. **Reference-Driven Any-Format Engine:** Start from any reference video (`analyze_reference.py` → `style-dna.json` → `deriveFormatProfileFromStyleDna()`) or choose a preset in `config/formats/*.json` (`reference-adaptive`, `investigative-doc`, `short-vertical`, `explainer-educational`, `commercial-ad`, `story-cinematic`, `tutorial-demo`, `news-recap`, `podcast-clip`).
2. **Swappable Brand Kits & Languages:** Identity packs live in `config/brand_kits/*.json` (`universal-clean`, `propaganda-noir`) — `language`, `rtl`, `aspectRatio` (`16:9` / `9:16` / `1:1` / `4:5`), `wpmRange`, `captions`, and `presenterPolicy` (`none` / `tv-head` / `talking-head` / `avatar`) are configured per project.
3. **Preview-First `360p` (`draft`, `24fps`, `--sdr`):** Never render `720p`/`1080p` until the preview is approved.
4. **Profile-Aware Audio Policy:** Supports both `allowMusic: true` (with `-14 dB` ducking defaults) and strict `zero_music` presets like `investigative-doc` (`-14 LUFS`, `av_drift_sec < 0.05s`).
5. **Deterministic Motion & 4-Curve Easing:** `.seek()` only (`easeOut`, `easeIn`, `easeInOut`, `easeOutIn` in `docs/motion-easing-guide.md`), hierarchical 4-layer 3D camera rig, zero `requestAnimationFrame`.
