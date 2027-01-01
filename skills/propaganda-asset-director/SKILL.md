---
name: propaganda-asset-director
description: >
  Source, organize, evaluate, and link all visual and SFX assets for PROPAGANDA English
  documentaries from an approved `script/script.json` and `timeline/rhythm-plan.json`. Enforces
  local Brand Kit reuse first (25 TV-Head poses, 3 textures, curated real SFX catalog + Openverse CC0 +
  Earshot MCP listening verification), Stock vs. Generated decision matrix, POV-first stock search
  queries, provenance/license tracking, zero double-use, and strict `zero_music: true`. Outputs
  `assets/assets.json` (AssetsManifestSchema) and `assets/shopping-list.md`.
---

# PROPAGANDA — Asset Director Skill

> **Channel Language:** English (`en`)  
> **Adapted from:** `OpenMontage/skills/pipelines/documentary-montage/asset-director.md`,
> `OpenMontage/skills/creative/broll-planning.md`, `packages/schemas/src/media.ts`,
> `packages/brand-kit/src/poses.ts`, and `docs/brand-guide.md`.

## 1. Role & Prerequisites

You translate every scene's visual and SFX requirements from `script/script.json` and `timeline/rhythm-plan.json` into a verified, deduplicated, provenance-tracked **`assets/assets.json`** manifest (`AssetsManifestSchema`) plus an actionable **`assets/shopping-list.md`**.

**Required Inputs:**
- `script/script.json` (`requiredAssets`, `aRollPoseId`, `sfxCues`, `visualDescription`)
- `timeline/rhythm-plan.json` (exact shot durations, types, and adjacent shot order)
- `packages/brand-kit` (local poses, 16:9 textures, `assets/sfx/sfx_catalog.json` — `zero_music: true`, `real_recordings_only: true`)
- `docs/sound-taste-log.json` (user-approved SFX swap preferences; apply these before picking defaults)
- `analysis/style-dna.json` & `analysis/visual-rules.md` (palette, tone, visual register)
- `analysis/evidence/evidence-catalog.json` & `analysis/watch-report.md` (if available — reusable raw audio/document extracts marked `reuse_raw` or `recreate_in_brand_style`)

**Hard Boundaries:**
- **Zero Background Music (`zero_music: true`):** NEVER source, download, or generate a music bed. Only source SFX from the 5 PROPAGANDA categories.
- **Zero Duplicate Work (Spec §3.3):** Always check `packages/brand-kit` and existing project/prior-chapter directories before searching or generating new assets.
- **No Unverified Provenance:** Every external asset must record `sourceProvider`, `localPath`, `licenseNote`, and `linkedSceneIds`.

---

## 2. Asset Resolution Priority Ladder (Always Run In Order)

1. **Tier 1 — Local Brand Kit (`sourceProvider: "brand_kit"`):**
   - **A-Roll TV-Head Poses (16:9 Transparent Alpha ONLY):** 9 Standing (`STAND_02..10`) + 14 Sitting (`SIT_03..16` + `animated/SIT_03..16.webm`). **NEVER select `STAND_01`, `SIT_01`, or `SIT_02`** (`transparent: false` in `packages/brand-kit/src/poses.ts`). Match `moodTags` from `poses.ts`.
   - **Asset Density Law (Duration-Scaled Budget):** Every episode MUST source **`>= 1.5` unique visual plates/clips per minute of runtime** (e.g., `30+` unique assets for a 20-min film) so backgrounds never repeat monotonously.
   - **Mandatory Stock Visual Gate:** Every downloaded stock video MUST be normalized with `-g 24 -keyint_min 24` and have a thumbnail contact sheet inspected visually via `read_file` BEFORE entering any scene (prevents off-tone clips like neon hacker masks).
   - **16:9 Dark Studio Textures:** `indigo-linen`, `dark-scratched-metal`, `slate-scratched-concrete` (`1920×1080`).
   - **SFX Library & On-Demand Openverse CC0 Fetch (`sfx_catalog.json` v3.0.0):** Curated SFX across the 5 active categories (`camera`, `transitions`, `ui_evidence`, `drama_impact`, `ambience_nature`) in `packages/brand-kit/assets/sfx/sfx_catalog.json` (with exact `peak_offset_ms`, `zero_music: true`, `real_recordings_only: true`). Whenever a scene needs a real-world sound missing from the local catalog, fetch commercial-safe `CC0` Freesound recordings directly via `workers/python-media/cli/fetch_openverse_sfx.py --query "<keywords>" --category <cat>` (auto-converts to 48kHz WAV and updates `peak_offset_ms`).
   - **Earshot MCP Listening & Selection (`earshot` MCP — warm session, never repeated cold CLI):**
     - **Selecting per-cue SFX:** Use `rank` / `match` against candidate paths in `sfx_catalog.json` using concrete scene descriptions (e.g., `"subtle crisp paper turn in a quiet room"`) rather than guessing by filename. Check `docs/sound-taste-log.json` first for prior human swaps.
     - **Ingesting new Openverse CC0 clips:** Before locking a downloaded recording into `sfx_catalog.json`, run `find` (to extract the cleanest isolated moment from longer recordings), `realness` (to flag clips that sound code-synthesized under `real_recordings_only: true`), and `ab` (when comparing two candidates). Earshot never verifies licenses — keep `source=freesound&license=cc0` checks on `fetch_openverse_sfx.py` and the source landing page.
     - **Fallback synthesis (last resort only):** Only when both `sfx_catalog.json` and Openverse lack a usable real recording, generate a candidate via `make` / `build` (preferring designs learned from public-domain recordings over pure synth) and run `realness` + `measure` before approving. Always document provenance in `assets.json`.
2. **Tier 2 — Project / Reference Evidence Reuse (`sourceProvider: "reference_extract"` or `"local_upload"`):**
   - Reuse watch-verified archival audio clips (`analysis/evidence/audio/`) and clean public-record document stills (`analysis/evidence/documents/`) marked `reuse_raw` in `analysis/evidence/evidence-catalog.json` using `sourceProvider: "reference_extract"`, or reuse prior-chapter verified assets via `local_upload` (never assign the exact same stock B-roll clip as the primary visual for two different scenes).
3. **Tier 3 — Stock & Archival Search (`sourceProvider: "pixabay_mcp"` / public archives):**
   - Use `mcp/pixabay` (requires `PIXABAY_API_KEY`) or open archival sources for real-world footage, cities, offices, crowds, historical events, and physical equipment.
4. **Tier 4 — AI Generation via `flow` (`gflow-cli`) — Hero-First 0-Credit Priority (`sourceProvider: "nano_banana"` / `"google_flow"`):**
   - **0-Credit Visual Factory (Default First Choice for Bespoke Noir & Infographics):**
     - **Hero-First 2.5D Dioramas (`0 credits`):** Generate a textless 2K hero frame (`flow image t2i "<prompt>, completely textless, no letters, no words" --model nano3 --aspect 16:9 -n 1 --out-file hero.jpg --json`), split it into aligned background + RGBA PNG layers (`flow image layers <media_id> --project <id> --prompt "..." --out-dir ./layers --json`), then extract exact centroids & 2.5D Z-planes via `workers/python-media/cli/analyze_layers.py --dir ./layers`.
     - **Layered Vector Maps & Infographics (`0 credits`):** Use `flow image svg "<prompt>, completely textless" --aspect 16:9 --out-dir ./svg --json` to get semantic `<g>` vector groups + dark base map ready for stroke draw-on and `springAnim` animation.
     - **Sprite-Sheet / Asset Grid Acceleration (`0 credits`):** Generate 6–12 matching props/icons/documents in one 2K `nano3` grid call on a uniform background, then slice into trimmed transparent PNGs via `workers/python-media/cli/slice_asset_grid.py -i grid.jpg --rows R --cols C -o cutouts/`.
     - **Character Consistency (`0 credits`):** Use `flow character create` + `flow image i2i` for recurring subjects across an episode.
   - **Surgical Video Generation (Credit-Guarded):** Reserve `flow video i2v` / `omni-1.2-flash` strictly for **3–5 signature Hook / Turning-Point / Climax shots per episode**, always starting from the scene's `nano3` Noir hero frame for seamless visual continuity and enforcing `--max-credits` caps.
5. **Tier 5 — Voiceover Synthesis (`workers/python-media/cli/generate_voiceover.py`):**
   - Generate long-form chapter voiceovers automatically on the Gemini TTS free tier (`3.8-flash-tts → 3.8-flash-lite-tts → 3.1-flash-tts-preview → 2.5-flash-preview-tts`) with multi-key rotation auto-loaded from `.env` (`GEMINI_API_KEYS`), HTTP/2 transport, resumable checkpoints, and direct support for `script/script.json --chapter CH01`. Feed the stitched master `.wav` directly into `workers/python-media/cli/process_audio.py` to extract the authoritative TimeScript (`audio/audio-timeline.json`).

---

## 3. Stock vs. Generated Decision Matrix

| Scene Need | Prefer Stock / Archival | Prefer Generated / Code |
| :--- | :--- | :--- |
| Real-world establishing shot (city, bank, trading floor, streets) | **YES** — stock looks authentic | Only if zero stock matches |
| Real people, crowds, protests, press conferences | **YES** — avoids uncanny AI faces | Never for documentary news events |
| Historical / archival news & press releases | **YES** — real public record | Never fabricate real news articles |
| Abstract financial mechanism / cash-flow loop / 3D node graph | No | **YES** — bespoke HyperFrames / Three.js |
| Stylized noir metaphor (e.g., hollow vault, dark macro symbol) | Rarely | **YES** — matches PROPAGANDA palette |
| Charts, timelines, kinetic stats, tactical maps | No | **YES** — data-driven code (`Cardless Cinema`) |

**Rule of Thumb:** If it needs to look *real and documented*, use Stock/Archival. If it needs to visualize an *invisible mechanism or exact data*, build it in code or generate it.

---

## 4. POV-First Stock Query Construction

Stock APIs (Pixabay, Pexels, Archive.org) are **keyword-based**, not semantic. Every stock query MUST follow:
- **2–4 concrete keywords** (lead with the subject; strip poetic adjectives).
- **Mandatory POV keyword:** Always include one POV term (`drone`, `aerial`, `OTS`, `macro`, `top-down`, `handheld`, `locked-off`, `timelapse`, `slow motion`). A wrong POV (e.g., shaky handheld when the shot needs locked-off macro) is costlier to fix than a wrong color grade.

| Scene Type | Template | Good PROPAGANDA Query |
| :--- | :--- | :--- |
| Establishing | `[place] [mood/time] [POV]` | `financial district night drone` |
| Human Action | `[person] [action] [POV]` | `commuter smartphone dark OTS` |
| Object / Proof | `[object] [lighting] [POV]` | `vault door dark macro` |
| Market / Crowd | `[subject] [motion] [POV]` | `city street crowd handheld` |

---

## 5. Quality Scoring & Adjacent Diversity Gate

Before locking any downloaded or generated asset into `assets.json`, score it **1–5**:
- **5:** Exact visual, tone, and POV match; `>= 1280px` landscape; clean duration (`>=` shot hold).
- **4:** Strong match; needs minor trim or dark-noir color grade.
- **3:** Acceptable with grading/crop.
- **1–2:** Reject! (Wrong POV, bright/cheesy corporate smile, watermark, `< 1280px`, vertical aspect on 16:9, or too short to sustain the hold without freezing).

**Escalation Ladder (Max 2 Retries):**
1. Rewrite query with concrete synonyms or alternate POV (max 2 retries).
2. Switch provider or route to AI generation (`image-generator` / `nano_banana`).
3. If both fail, mark `status: "pending"` in `assets.json` and flag in `assets/shopping-list.md` for user upload — never silently insert a weak clip.

**Adjacent Diversity Check:** Walk the timeline order (`rhythm-plan.json`). Never assign two visually redundant clips (same subject + same scale + same motion direction) to consecutive shots, and never reuse the same stock `assetId` as primary hero in two scenes.

---

## 6. Exact Output Contracts

### A. `assets/assets.json` (Must Validate Against `AssetsManifestSchema` in `packages/schemas/src/media.ts`)
```json
{
  "projectId": "ep_001_ueno_bank",
  "items": [
    {
      "assetId": "aroll_stand_03",
      "type": "a_roll_pose",
      "sourceProvider": "brand_kit",
      "localPath": "packages/brand-kit/assets/tv-head/standing/STAND_03.png",
      "linkedSceneIds": ["CH01_SC02"],
      "licenseNote": "PROPAGANDA proprietary brand kit",
      "tags": ["standing", "business", "hook"],
      "status": "approved"
    }
  ],
  "meta": {
    "schemaVersion": "1.0.0",
    "version": 1,
    "parentVersion": null,
    "updatedAt": "2026-12-30T17:20:00Z",
    "updatedBy": "propaganda-asset-director"
  }
}
```
> **Allowed `type` enum:** `image`, `video`, `background`, `png_element`, `icon`, `model_3d`, `map`, `audio`, `sfx`, `a_roll_pose`.  
> **Allowed `sourceProvider` enum:** `brand_kit`, `pixabay_mcp`, `local_upload`, `nano_banana`, `google_flow`, `elevenlabs`, `custom`.

### B. `assets/shopping-list.md`
A concise human-readable sourcing checklist grouped into:
1. **Ready Locally (`brand_kit`)** — exact poses, textures, and SFX mapped to scenes.
2. **Stock / Archival Queries (`pixabay_mcp` / Public Record)** — exact POV queries, target duration, and fallback plan.
3. **Bespoke Code / AI Generation (`hyperframes` / `threejs` / `nano_banana`)** — scenes built programmatically or generated.
4. **Missing / User-Supplied Items** — any real archival clip or API key (`PIXABAY_API_KEY`) needed before production.

---

## 7. Pre-Flight Self-Audit (6 Gates)

1. **Full Coverage Gate:** Every scene in `script.json` has at least one linked asset or explicit bespoke-code designation.
2. **Brand-Kit First Gate:** All A-Roll poses, studio textures, and SFX resolve to real paths in `packages/brand-kit`.
3. **Zero-Music & Real-SFX Gate:** Zero BGM tracks present anywhere in `assets.json`. Every newly added SFX passed `CC0` provenance check plus Earshot `realness` / `rank` screening (via warm MCP tools).
4. **POV & Quality Gate:** Every stock query carries an explicit POV keyword and minimum `1280px` landscape spec.
5. **No Double-Use Gate:** No stock B-roll asset is assigned as the primary hero for two different scenes.
6. **Schema Gate:** `assets/assets.json` passes `AssetsManifestSchema` validation before human handoff.
