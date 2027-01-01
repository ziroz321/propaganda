# Hero-First 2.5D Layer Pipeline & `gflow-cli` Integration

> **STATUS: ACTIVE PRODUCTION STANDARD (معتمد ومُدمج)**
>
> Validated end-to-end with `projects/test_flow_pipeline/renders/test_flow_pipeline_360p.mp4` (`0` Veo credits, `flow image layers` + `flow image svg` driven by `@propaganda/motion-engine` v2.0) and officially integrated into `workers/python-media/cli/` (`analyze_layers.py`, `slice_asset_grid.py`), `skills/propaganda-asset-director/SKILL.md`, and `skills/propaganda-rhythm-editor/SKILL.md`.

---

## 1. The Core Idea (Hero-First Layer-Based Production)

### The Problem with Pure Code-Built Scenes
Building rich documentary scenes purely in code (HTML/CSS/SVG/Canvas/Three.js) has major bottlenecks:
- **Slow authoring:** Recreating tactile details, lighting, textures, and editorial props in code takes disproportionate time.
- **Lower visual fidelity:** Code-drawn visuals often look flat or synthetic unless massive custom shader/SVG code is written.
- **Layout & placement drift:** Manually positioning many elements in CSS/3D space frequently introduces alignment errors, awkward proportions, and inconsistent lighting/perspective.

### The Proposed Solution: Generate at Peak → Decompose → Animate
Instead of assembling a scene from scratch in code, invert the workflow:

1. **Generate the Scene at Its Visual Peak (Hero Frame):**
   Use a high-resolution image generation model (e.g., Google Flow's `Nano Banana 3` at 2K `2720×1530`) to generate the finished hero composition with unified lighting, perspective, depth, and tactile editorial style — **with no baked-in text**.
2. **Decompose into Full-Canvas Layers:**
   Split the hero frame into an **inpainted clean background** plus **independent transparent PNG foreground layers** (all sharing the exact same full canvas dimensions and pixel coordinates).
3. **Auto-Extract Layout Metadata (`layers.json`):**
   Run a lightweight script over the transparent PNG alpha channels to automatically compute each layer's bounding box (`bbox_pct`) and visual centroid (`centroid_pct`). These centroids become exact CSS/3D `transform-origin` anchors and callout target coordinates — **zero manual coordinate guessing**.
4. **Animate & Compose in Code (Hybrid Rule):**
   - **AI Layers own:** environments, tactile dioramas, editorial collages, props, and depth planes.
   - **Code owns:** camera moves (`2.5D` / `3D` parallax), staggered physical entrances, dynamic drop shadows, typography, animated counters, vector leader lines, highlights, and data charts.

### Three Key Use Cases
1. **Vox-Style Editorial & 2.5D Parallax Scenes:**
   Place the extracted layers on distinct `Z` depth planes (CSS 3D `translateZ` or Three.js image planes) and drive a slow cinematic camera push-in/orbit. Because every layer shares identical lighting and perspective from the original hero frame, the result achieves studio-grade 2.5D depth with minimal code.
2. **Asset Grid / Sprite Sheet Acceleration (الصورة الشبكية):**
   When a scene needs multiple standalone props, icons, or collage cutouts, request them together in a **single high-resolution grid image** (with uniform solid background and clear margins), then slice them automatically. One 0-credit 2K call yields 6–12 style-matched assets instead of generating them one by one.
3. **3D Environments & Surface Wrapping:**
   Generate orthographic/flat textures or projection plates for 3D floors, walls, desks, and environmental surfaces in Three.js / Blender (`2.5D` & `3D` hybrid scenes), dramatically reducing manual 3D modeling and texturing overhead.

---

## 2. The New Tool: `gflow-cli`

**Repository:** `https://github.com/ffroliva/gflow-cli`  
**Installed Version:** `0.125.0` (Python 3.12)  
**Binary Path:** `C:\Users\moh15\AppData\Local\Programs\Python\Python312\Scripts\gflow.exe` (available globally on `PATH` as `gflow`)  
**Antigravity MCP Config:** Registered as `"gflow"` (`gflow mcp run`, 48 MCP tools) in `C:\Users\moh15\.gemini\antigravity\mcp_config.json`.

### What It Does
`gflow-cli` is an open-source CLI and 48-tool MCP server that automates **Google Flow** (`flow.google.com`) using the user's own signed-in Google account and Flow credits (no pay-per-use external video API). On Windows, it uses **headless direct HTTP transport** by default (opening a headless browser only to mint reCAPTCHA tokens), making it fast and scriptable for automated pipelines.

### Key Benefits for `PROPAGANDA`

| Capability | Command / MCP Tool | Cost (Veo Credits) | Why It Matters |
|---|---|---|---|
| **2K Hero Frame Generation** | `gflow image t2i --model nano3 --aspect 16:9` (`gflow_generate_image`) | **0 credits** | Generates crisp `2720×1530` tactile dioramas, editorial collages, textures, and asset grids headlessly in ~40s. |
| **Multi-Layer Extraction** | `gflow image layers <src> --prompt "..."` (`gflow_decompose_image_layers`) | **0 credits** | Splits any flat image (local or Flow UUID) into an inpainted background + transparent full-canvas PNG layers in a single request (~90s). |
| **Layered Vector SVG** | `gflow image svg` (`gflow_generate_svg_layers`) | **0 credits** | Generates layered SVGs ideal for flat Vox-style maps, diagrams, and crisp vector animations. |
| **Image-to-Image & Character Consistency** | `gflow image i2i`, `gflow character create` | **0 credits** | Keeps recurring characters/styles consistent across scenes using `@Name` or reference UUIDs. |
| **Video Generation & Editing** | `gflow video t2v \| i2v \| r2v \| extend \| edit` | Flow credits (capped via `--max-credits`) | Accesses `Omni 1.2 Flash` (up to 15s, 7 refs) and `Veo 3.1 Lite` (up to 8s) with pre-submit credit quote checks. |
| **Local HTTP & OpenAI-Compatible Endpoint** | `gflow serve` (`http://127.0.0.1:8000`) | — | Exposes Streamable HTTP MCP (`/mcp`) and OpenAI-compatible image endpoints (`/v1/models`, `/v1/images/generations`). |

### Essential Commands for Agents
```powershell
# Check auth & credit balance
gflow auth status
gflow credits user

# Generate a 0-credit 2K hero frame (no text)
gflow image t2i "<prompt>, no text" --model nano3 --aspect 16:9 -n 1 --out-file hero.jpg --json

# Decompose a generated image into transparent full-canvas layers (0 credits)
gflow image layers <media_id_or_path> --project <project_id> --prompt "Split into background, subject A, subject B" --out-dir ./layers --json
```

*(Note: A companion Node.js MCP server, `GTAI-1/flow-mcp`, is also installed at `C:\Users\moh15\flow-mcp` and registered as `"flow"` in `mcp_config.json`, providing an optional local web control panel at `http://127.0.0.1:8787`.)*

---

## 3. Validated R&D Prototypes

Two end-to-end prototypes have already been built and verified in this workspace at **0 Veo credits**:

1. **Interactive 2.5D Parallax & Exploded 3D Layer Inspector:**
   - Location: `projects/test_25d_layers_proto/`
   - Files: `analyze_layers.py` (auto-manifest generator), `layers.json`, `index.html` (16:9 2.5D stage with Mouse Parallax, Vox callouts, and an **Exploded 3D Z-Stack View**).
2. **Full 12-Second 2-Scene 1080p MP4 Video (HyperFrames):**
   - Location: `projects/vox_subsea_cables/`
   - Output: `projects/vox_subsea_cables/renders/vox_subsea_cables.mp4` (`1920×1080`, `30fps`, `12.0s`, `15.7 MB`, 0 credits).
   - Demonstrates two distinct 5-layer 2.5D scenes (War Room Globe & Deep Ocean Cutaway) with deterministic GSAP timeline, auto-extracted centroids (`analyze_scenes.py` → `scenes_manifest.json`), animated Arabic Vox typography, and SVG leader callouts.

---

## 4. Production Tools & Integration Status

- [x] **Layer Centroid & Z-Plane Analyzer:** `workers/python-media/cli/analyze_layers.py` (`propaganda.layers-manifest.v1` with `cx_1920`, `cy_1080`, `z_plane`, and `callout_side`).
- [x] **Automated Sprite-Sheet / Asset Grid Slicer:** `workers/python-media/cli/slice_asset_grid.py` (`propaganda.asset-grid.v1`, auto corner chroma-key + trim).
- [x] **Skill Integration:** Wired into `skills/propaganda-asset-director/SKILL.md` and `skills/propaganda-rhythm-editor/SKILL.md` (with `--max-credits` guardrails for surgical `flow video i2v`).
- [x] **3D / 2.5D Camera Rig Alignment:** Verified live in `projects/test_flow_pipeline/index.html` using `@propaganda/motion-engine` v2.0 (`arc`, `spline`, `SPRING_PRESETS`, continuous distance DoF, `microDrift`).
- [x] **Vector Layer Evaluation:** Verified `flow image svg` (`909b54be-669_layered.svg` — 4 semantic hub nodes + 7 animated flow arcs at 0 credits).
