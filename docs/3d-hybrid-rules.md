# PROPAGANDA — Authoritative 3D & 2.5D Hybrid Production Rules (v1.0)

> **Philosophy:** PROPAGANDA is an **investigative documentary** studio (ColdFusion / Vox / Johnny Harris / LEMMiNO aesthetic), **NOT a 3D game engine demo**. Every 3D or 2.5D Hybrid shot exists strictly to give **physical scale, spatial depth, or forensic clarity**—never shiny spinning primitives, neon Tron grids, or dizzying camera orbits.

---

## Law 1 — Documentary Telephoto Lens & Real Z-Depth Separation
- **Three.js `PerspectiveCamera` FOV:** Lock `fov` strictly between **`32°` and `38°`** (telephoto investigative documentary lens). **FORBIDDEN:** wide-angle `60°–75°` fisheye distortion.
- **CSS 2.5D `.stage` Perspective:** Static **`900px – 1200px`**, set once on `.stage` and **NEVER tweened** mid-shot.
- **3-Depth Z Stratification:** Every 3D/2.5D shot must separate layers in real Z space:
  - **Far Environment (`Z = -6` to `-3`):** Architectural silhouettes, vault walls, or atmospheric fog bed.
  - **Mid Hero Subject (`Z = -1.5` to `0`):** Evidence slabs, extruded financial monoliths, server racks, or map terrain.
  - **Near Atmosphere (`Z = +0.8` to `+2.0`):** Seeded floating dust motes, subtle light beams, or sacrificial blurred foreground props (never blocking readable content).

---

## Law 2 — CRT Noir 3-Point Lighting, Bounce Fill & Volumetric Fog (Zero Plastic Surfaces)
- **Unified Obsidian Void & Fog:** Scene background `#07080A` matched identically to **`THREE.FogExp2(0x07080A, 0.065–0.12)`** so distant geometry dissolves smoothly into darkness instead of clipping abruptly.
- **Mandatory Hemisphere Bounce Fill:** Never light `MeshStandardMaterial` with a single directional/point light alone (unlit faces collapse into flat black cutouts). Always pair:
  1. **Bounce Fill:** `HemisphereLight(0x284356, 0x0b080c, 0.75–1.0)`
  2. **Cold Cyan Rim (Left):** `DirectionalLight` / `PointLight` `#22D3EE`
  3. **Crimson Danger Rim (Right):** `DirectionalLight` / `PointLight` `#DC2626`
  4. **Warm Amber Key (Top-Front, restrained):** `#F59E0B` or soft `#F4F4F5`
- **Matte/Satin Editorial PBR Materials:** `roughness: 0.58 – 0.90`, `metalness: 0.10 – 0.45`. **FORBIDDEN:** glossy plastic (`roughness < 0.20`), rainbow gradients, or neon wireframe grids.
- **Grounded Physical Floor:** Always place a dark brushed-obsidian floor plane (`#0B0D12`, `roughness: 0.74`, subtle grid/seam lines) under 3D architectures and data pillars so objects carry real gravity and never float in empty space.

---

## Law 3 — Deterministic Camera Physics (`@propaganda/motion-engine` v2.0)
- **Zero `OrbitControls`, Zero `requestAnimationFrame`, Zero `THREE.Clock`.**
- Drive all 3D camera motion exclusively from `tSec` via `evaluateCameraTrack()` in `packages/motion-engine/src/easing.js`:
  - **Perceptual Logarithmic Zoom (`lerpLogZoom`)** on every smooth zoom.
  - **`mode: "arc"` (Van Wijk & Nuij)** for long map/evidence-board travels.
  - **`mode: "spline"` (Catmull-Rom)** when flying continuously through `3+` waypoints (zero velocity stalls).
  - **`mode: "hold"` with subtle `microDrift`** (`noise2D`) so held shots stay alive without repetitive sine loops.
  - **`mode: "cut"`** for deliberate 1-frame `Cut Zoom-In` / `Cut Zoom-Out`.
- **Anti-Nausea Rotation Bounds:** Pitch `|rotX| <= 18°` (Three.js) / `<= 50°` (2.5D tilted evidence desk), smooth yaw sweeps, **NEVER** dizzying `360°` spins or harsh handheld camera shake.

---

## Law 4 — The 4 Approved Documentary 3D/2.5D Archetypes (Zero Toy Primitives)
Every 3D/2.5D scene MUST belong to one of these four storytelling archetypes (random floating cubes/spheres/toruses are strictly banned):

1. **Archetype A — 2.5D Evidence Table / Dossier Flight:** Tilted archival documents, highlighted evidence clauses, physical pushpins/stamps (`SPRING_PRESETS.pinBounce` + `shadowLag`), rack-focus Depth-of-Field (`--dof` on leaf cards only), and spline/arc camera glides.
2. **Archetype B — 3D Extruded Data & Financial Scale Monoliths:** Real 3D bar/tower/pillar sculptures visualizing massive ratios (e.g., `$48M` vs `$32B`), rising deterministically via `easeOut` / `SPRING_PRESETS.cardSettle` on a grounded studio floor.
3. **Archetype C — 3D Architectural / Server Vault Environment:** Procedural server corridors with deterministic blinking status LEDs (breaking scene stagnation), glass security vaults, or brutalist corporate monolith blocks receding into obsidian fog.
4. **Archetype D — 2.5D/3D Hybrid A-Roll Compositing:** Live Three.js `<canvas>` (with `alpha: true`) layered seamlessly **behind** transparent TV-Head A-Roll (`STAND_02..10.png` or HyperFrames-native `<video class="clip">` `SIT_03..16.webm`) with matched camera parallax, **zero repeated loops** (chain distinct `SIT_03..16.webm` gestures every `2.5–3.0s` since all 14 seated clips share identical posture/framing), and a **100% Clean Blank CRT Screen**.

---

## Law 5 — Mandatory HyperFrames WebGL Determinism Contract
- **Renderer Creation:**
  ```js
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true, // MANDATORY for HyperFrames headless capture!
    powerPreference: "high-performance",
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1); // Pin pixelRatio=1 for deterministic video output
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace; // Matches --sdr H.264
  ```
- **Local Offline `three` Only (No `.pnpm` Symlinks):** Copy `three.module.min.js` + `three.core.min.js` into `packages/motion-engine/vendor/three/` (or the scene's `./vendor/three/`) — HyperFrames' file server blocks symlinks resolving into `node_modules/.pnpm/`. Never rely on remote CDN fetches during render.
- **Root `data-duration` Required:** Always declare `data-duration="<seconds>"` on `[data-composition-id]`, listen to `hf-seek`, and bind `window.__timelines[id]`.
- **Seeded PRNG Only:** Never use `Math.random()` for dust particles, building heights, or blinking server LEDs.

---

## Law 6 — Crisp 2D Projected Typography (Never Blurry 3D Extruded Text)
- All headlines, financial numbers, and evidence callouts MUST render as crisp **2D HTML/SVG `Cardless Cinema`** elements layered above the WebGL `<canvas>`.
- When anchoring a label to a moving 3D object (e.g., top of a 3D financial tower), project its 3D world anchor to screen pixels each seek using `anchor.clone().project(camera)`:
  ```js
  const ndc = worldPos.clone().project(camera);
  const sx = (ndc.x * 0.5 + 0.5) * width;
  const sy = (-ndc.y * 0.5 + 0.5) * height;
  ```
- Zero 3D extruded mesh fonts, zero rounded web cards, zero synthetic HUD/dev junk labels.

---

## Law 7 — Clean CSS 2.5D `preserve-3d` Hierarchy (No Flattening Traps)
- `.stage` holds static `perspective` AND optional velocity-gated travel blur (`filter: url(#prop-vblur)`).
- `.world` holds `transform-style: preserve-3d` and **MUST stay clean**: NEVER apply `filter`, `opacity < 1`, `overflow: hidden`, or `clip-path` directly on `.world` (any of these silently collapses `preserve-3d` into flat 2D!).
- **Fixed Transform Order:** Always write `translate3d(x, y, z) rotateX(rx) rotateY(ry)` (translation **outside** rotations so pan axes stay screen-aligned at any tilt).
- **Leaf-Only Continuous Optical Depth-of-Field (`--dof`):** **NEVER** switch blur with a hard binary `if/else` snap (`0px` ↔ `4.5px`) between cards. Compute every card's `--dof` continuously from its live Euclidean distance to the camera's focal center (`smoothstep(focalRadius, maxRadius, dist) * maxBlur`) so cards drift smoothly out of focus as the camera leaves and sharpen continuously as the lens centers directly over the next target!
- **Exact Target Centering & Continuous 3D Camera Float:** Compute camera pan coordinates directly from each card's exact center in world space (never off-center guesswork), and fold continuous subtle 3D orbital float (`dx, dy, rotX, rotY, rotZ`) through the single camera writer throughout holds so evidence tables never feel frozen.

---

## Law 8 — Single Cut-Constant & Frame-Boundary Discipline
- When one Three.js canvas hosts multiple camera shots, declare every cut timestamp **once** as a single constant (`CUT_1`, `CUT_2`, `CUT_3`) and read that exact constant for BOTH the camera selector AND every group's `.visible = t >= start && t < end`.
- Never write slightly offset visibility literals (`t > 5.95` vs `t < 6.0`) that cause 1–2 frame ghost pop-ins at cut boundaries.
- Always inspect rendered key frames visually (`hyperframes snapshot` + `read_file`) before signing off any 3D/2.5D scene.
