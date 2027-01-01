---
name: propaganda-rhythm-editor
description: >
  Design visual rhythm plans, shot pacing, transitions, and zero-music SFX timelines for PROPAGANDA
  English documentaries. Converts `script/script.json` (and `audio/audio-timeline.json` once available)
  into an interactive `timeline/rhythm-plan.json` (`propaganda.rhythm-plan.v1` for Visual Rhythm Composer)
  and production `timeline/timeline.json`. Enforces non-uniform rhythm bands, 3-plane shot design,
  Cardless Cinema, deterministic motion, internal-peak SFX alignment, and adjacent visual diversity.
---

# PROPAGANDA — Rhythm & Editing Director Skill

> **Channel Language:** English (`en`)  
> **Adapted from:** `OpenMontage/skills/pipelines/documentary-montage/edit-director.md`,
> `OpenMontage/skills/creative/video-editing.md`, `video-talkcraft/references/shot-design.md`,
> `video-shotcraft/SKILL.md` & `references/music-beat-sync.md` (stripped of BGM for `zero_music: true`),
> `apps/rhythm-composer/src/types.ts`, and `docs/brand-guide.md`.

## 1. Role & Two-Stage Editing Workflow

You are the **Rhythm & Editing Director** for **PROPAGANDA**. The enemy of documentary editing is the **"Slideshow"** — uniform shot lengths, repetitive layouts, and unmotivated transitions.

Your work executes in **two distinct stages**:
- **Stage A — Pre-Production Rhythm Simulation (`timeline/rhythm-plan.json`):**
  Convert `script/script.json` into a `propaganda.rhythm-plan.v1` JSON file loadable directly into `apps/rhythm-composer` (`Visual Rhythm & Scene Composer`). This lets the user *watch, scrub, and diagnose* pacing, stagnation, and transitions **before** spending compute on rendering pixels.
- **Stage B — Audio-Locked Production Timeline (`timeline/timeline.json`):**
  Once final chapter voiceover is processed (`audio/audio-timeline.json`), **discard estimated durations** and lock every shot's `startMs` / `endMs` to the authoritative TimeScript (`timingSource: "audio_locked"`, Spec §13).

> **Multi-Shot Per Sentence Law & Mandatory Shot-Sheet Contract (Spec §13):**
> - **NEVER compile video directly 1:1 from `script.json` narrative scenes!** Narrative scenes (`15–50s` paragraphs) MUST first be subdivided into micro-shots (`0.6s–4.5s` beats) in **`timeline/shot-sheet.json`** via `workers/python-media/cli/build_shot_sheet.py` anchored to `gemini-transcribe-1` word timestamps.
> - **Mandatory Pre-Render Gatekeeper:** Before rendering any chapter, run `workers/python-media/cli/gatekeeper.py` (`gate-rhythm`, `gate-assets`, `gate-facts`) and after rendering run `gate-render` (`FFmpeg freezedetect` = `0` freezes `> 3.0s`, `av_drift < 0.05s`).
> - **4-Zone Layout Contract (`1920×1080`):** Zone A Top-Left (`y: 64..165`) for video/2.5D headlines ONLY; Zone B Center (`y: 240..840`) for charts/SVG/3D; Zone C Bottom-Left (`y: 880..1015`) for A-Roll, 3D, and SVG headlines; Zone D Screen-Space clamped (`x: 140..1780`) for 2.5D callouts so camera zoom NEVER clips text.

---

## 1.5 Two-Layer Rule Architecture (Zero Rule Interference, Zero Rigid Templates)

To prevent conflicting rules from confusing editing agents—while preserving **100% creative freedom** to intermix A-Roll, B-Roll, 2.5D documents, 3D worlds, and silence inside any scene—follow this two-layer system:

### Layer A — The 6 Global Invariants (Always Active in Every Beat)
1. **English CRT Noir Identity:** `Space Grotesk` / `Inter` / `JetBrains Mono`, `Cardless Cinema` (no rounded web UI cards or synthetic HUD/dev labels), no plain text-on-black slideware.
2. **Zero-Music Sound Policy (`zero_music: true`):** Voiceover + peak-aligned SFX (`-14 LUFS / -1.5 dBTP`, `av_drift_sec < 0.05s`) across the 5 Pro Stem Groups (`camera`, `transitions`, `ui_evidence`, `drama_impact`, `ambience_nature`).
3. **A-Roll Presenter Discipline:** **100% Clean Blank CRT Screen** (zero text/icons on TV glass), **Zero-Repeat Gesture Chaining** (chain distinct `SIT_03..16.webm` via HyperFrames-native `<video class="clip">`), and purposeful presenter return at least every `25–30s`.
4. **Deterministic Seek-Only Motion:** Use only the 4 approved Cubic Bezier curves (`easeOut`, `easeIn`, `easeInOut`, `easeOutIn`), `cut`, and `hold` inside `@propaganda/motion-engine` v2.0 (`lerpLogZoom`, `arc`, `spline`, `SPRING_PRESETS`, `microDrift`). Strictly ban `linear` (except ultra-slow archival drift) and `requestAnimationFrame`.
5. **Break Scene Stagnation:** Every shot MUST contain live internal motion (drifting dust/snow, blinking LEDs, highlighter sweep, chained gestures, 3D float, or parallax) — never a frozen still with zoom only.
6. **Preview-First `360p` Law:** Always render unapproved drafts at `640×360` (`--quality draft`, `24fps`, `--sdr`).

### Layer B — Choose 1 Narrative Pacing Mode Per Beat (Load ONLY That Mode File!)
Tag each shot/beat with `pacingMode` and read **only its focused mode file** so pacing rules never collide:
- **`tension_impact`** → Read [`modes/tension-impact.md`](./modes/tension-impact.md) (Hooks, plot twists, shock reveals, climax).
- **`investigative_flow`** → Read [`modes/investigative-flow.md`](./modes/investigative-flow.md) (Documentary body, mechanisms, evidence, scale comparisons).
- **`calm_verdict`** → Read [`modes/calm-verdict.md`](./modes/calm-verdict.md) (Tactical breathing spaces, reflections, chapter breaks, closing verdicts).

### On-Demand Technical Playbooks (Load ONLY When the Beat Uses That Tool)
- Using **Hero-First 2.5D Dioramas** (`flow image layers` + `analyze_layers.py`) or **Layered Vector SVG Maps/Infographics** (`flow image svg`)? → Load [`docs/hero-first-25d-layer-pipeline.md`](../../docs/hero-first-25d-layer-pipeline.md). Always anchor world-locked callouts to `callout_side` (away from center mass) and drive cameras with `@propaganda/motion-engine` v2.0 (`arc` / `spline` / `SPRING_PRESETS` / continuous distance DoF).
- Using **Three.js 3D** or **CSS 2.5D Evidence Desk**? → Load [`docs/3d-hybrid-rules.md`](../../docs/3d-hybrid-rules.md).
- Synthesizing **Chapter Voiceover** before locking Stage B timing? → Run `workers/python-media/cli/generate_voiceover.py` (auto-reads `.env` `GEMINI_API_KEYS`, supports `--chapter CH01` on `script/script.json`), then run `workers/python-media/cli/process_audio.py` to produce `audio/audio-timeline.json`.
- Designing **SFX & Audio Mix**? → Load [`skills/propaganda-sound-designer/SKILL.md`](../propaganda-sound-designer/SKILL.md) + `docs/sound-taste-log.json` and review in `apps/audio-station` (`pnpm audio`).
- Placing graphics over **busy B-Roll photography**? → Apply `Rack-Focus Blur + Scrim` (`brightness 0.30–0.40`, `blur 6–9px`) and avoid slow horizontal `X-pan` across vertical lines at `360p`.

---

## 2. Canonical Vocabulary (`apps/rhythm-composer/src/types.ts`)

### A. The 14 Symbolic Shot Types
Use **only** these exact `type` IDs in `rhythm-plan.json`:

| ID | Role in PROPAGANDA Documentary |
| :--- | :--- |
| `a_roll` | TV-Head presenter (`15%–30%` total; max `12s` continuous; standing for impact, sitting for analysis) |
| `video` | Archival or cinematic B-Roll footage supporting the narration |
| `image` | High-contrast archival photo / still with slow camera drift (`zoom <= 1.10`) |
| `chart` | Animated financial curve, bar comparison, or proportion visual |
| `motion_graphics` | Conceptual diagram, system mechanism, or bespoke visual explainer |
| `kinetic_typography` | Bold floating English headline/stat synced to speech (`Cardless Cinema`) |
| `chapter` | Minimal dark chapter title card (`Beat to Black` + crisp English noun phrase) |
| `document` | Official filing, SEC report, newspaper clipping, or contract with highlight sweep |
| `map` | 2D/3D geographic route, country highlight, or trade flow |
| `scene_3d` | 3D camera orbit or spatial object (Three.js / Blender) — reserved for key insights |
| `screen_recording` | Real UI/webpage/terminal capture (prefer clean animated scroll over shaky live capture) |
| `meme` | Brief `0.4s–1.2s` satirical/cultural tension breaker (use sparingly) |
| `silent_scene` | **Visual breathing beat with ZERO voiceover (`0.8s–2.0s`)** — lets a shocking fact land |
| `audio_only` | **Pure black screen + continuing voiceover** — psychological reset or dramatic tension |

### B. The 5 Rhythm Bands (Never Flatten to One Band!)
| Band | Duration | Editorial Purpose |
| :--- | :---: | :--- |
| `flash` | `0.15–0.50s` | Shock montage, rapid evidence stack, glitch accent |
| `fast` | `0.50–1.20s` | **Hook momentum (0:00–0:30)**, escalating list, pattern-interrupt burst |
| `medium` | `1.20–2.50s` | **Hook upper bound** & standard documentary B-Roll, document reveals |
| `calm` | `2.50–5.00s` | Body chapters only: deep analysis, chart reading, complex mechanisms, A-Roll |
| `long` | `5.00–10.00s` | Body chapters only: hero A-Roll confrontation or evolving multi-beat diagram |

> **Hook vs. Body Editing Philosophy (Variable Non-Static Rhythm):**
> - **Hook (`0:00–0:30`):** Rapid kinetic escalation (`0.5s–2.2s` cadence), archival flashes (`0.5–0.8s`), intentional `Cut Zoom-In` on shock details, and `Cut Zoom-Out` for wide reveals. Never hold a static `4–5s` shot at `0:00`.
> - **Body Chapters (`0:30+`):** Deliberately **non-static, breathing rhythm** — alternate calm analytical holds (`2.5s–5.0s`) with rapid evidence bursts (`0.8s–1.8s`), and always insert a **Tactical Breathing Space** (wide, calm, steady shot) immediately after every fast cut sequence so the viewer absorbs the turning point.
> - **A-Roll Return Discipline (Anti-Faceless Drift):** Never forget the host! Even during B-roll-heavy chapters, **never exceed `25–30 seconds` without a purposeful TV-Head A-Roll return** (even a `1.5–3.0s` reaction, pivot, or verdict). Use the `23` despilled RGBA transparent cutouts (`STAND_02..10`, `SIT_03..16`) or the `14` animated alpha WebM loops (`assets/tv-head/animated/SIT_03..16.webm` via `<video>` for deterministic `.seek()`, never raw `<img>` GIFs) composited in front of live 3-plane parallax backgrounds.
> - **3D / 2.5D Hybrid (`Three.js`) Integration:** Reserve `scene_3d` / 2.5D hybrid beats for structural mechanisms, spatial maps, and key insights (delegating to dedicated Three.js scene rules once attached).

### C. The 6 Rhythm Patterns (Map to Narrative Phase)
| Pattern ID | Behavior | Where to Use |
| :--- | :--- | :--- |
| `shock` | Flash cuts (`< 0.45s`) slammed into a `silent_scene` or `a_roll` hold | Cold Open (0:00–0:15) & Major Twists |
| `fast_varied` | Dynamic swings between `0.25s` and `1.8s` | Hook body & 2-min Retention Valley bursts |
| `escalating` | Starts calm (`3.5s`) and accelerates step-by-step (`2.0s → 1.1s → 0.4s`) | Pre-Climax build-up |
| `alternating` | Controlled contrast between fast evidence (`0.8s`) and calm holds (`2.5s`) | Investigative chapters |
| `calm` | Measured `2.5s–4.5s` holds | Complex financial/technical explanations |
| `narrative_continuous` | Smooth flow welded with `j_cut` / `l_cut` bridges | Storytelling & Conclusion reframe |

### D. The 9 Transitions (Documentary Restraint Rule)
Allowed IDs: `hard_cut`, `cross_dissolve`, `fade`, `flash_cut`, `zoom_transition`, `motion_transition`, `match_cut`, `j_cut`, `l_cut`.

**Restraint Laws:**
1. **`70%+` of all cuts MUST be `hard_cut`.** Over-using flashy transitions reads as amateur social-media editing.
2. **Use `j_cut` and `l_cut`** (`0.35s–1.0s` audio lead/trail) across the 3–5 hardest scene/chapter bridges so voiceover flows seamlessly over visual changes.
3. **Use `fade` (`Beat to Black`)** at the Cold Open → A-Roll handoff and at major act/chapter breaks.
4. **Hard Cap on Full-Frame Slams:** Maximum **`3` full-frame `flash_cut` or camera-slam impacts per episode** — reserve them for Hook, Mid-Climax, and Climax. Never stack 3 different transition types within 15 seconds.

---

## 3. Three-Plane Shot Design & Anti-Stagnation Laws

Adapted from `video-talkcraft/references/shot-design.md` and `docs/brand-guide.md`:

### The 3 Planes (Every Shot Must Define All 3)
1. **Background Plane (Break Scene Stagnation — Always Alive):** Never leave a shot feeling like a frozen still image. Beyond gentle camera push (`zoom <= 1.10`, `padding >= 56px`), **every shot MUST include at least one active internal motion element** — e.g., drifting atmospheric snow/dust motes, volumetric light sweep, blinking server/city lights, highlighter ink sweep, animated map ping, or separated foreground/background parallax.
2. **Hero Plane (One Hero Per Beat — Zero Recycled Climax Backdrops):** Exactly one distinct primary focal element per shot; never recycle a previous shot's backdrop for a climax or ending beat. Follow **Hold-First Discipline**: let key graphics/numbers settle (`>= 0.5s` hold before exit).
3. **Text Plane (`Cardless Cinema`):** Floating English typography only when it adds new contrast/numbers — never web cards, rounded boxes, pill badges, or HUD/dev labels.

> **Anti-Jitter Subpixel Rule:** On still photography plates (especially at `360p` draft previews), avoid slow horizontal `translateX` pans across high-frequency vertical lines (window grids, server racks) which cause subpixel shimmer in the first second. Use smooth `scale()` + animated foreground/diegetic layers instead.
> **Rack-Focus Figure-Ground Separation Rule:** Whenever foreground diagrams, callouts, or entity comparisons appear over a visually busy photograph, smoothly **darken (`brightness 0.30–0.40`) + blur (`6–9px`) + scrim** the background plate so the foreground pops cleanly. When comparing 2+ concrete entities over busy footage, prefer crisp **editorial visual cards** with clear focus-demotion on the secondary item.
> **Mystery-Safe & Minimal-Text Law:** Never place random photos inside cards representing **unknown/unrevealed** entities — use clean bold `?` mystery glyphs until revealed. Strip all secondary micro-copy/subtitles/kickers that clutter the eye; keep **only the primary bold label**.
> **Clean TV-Head CRT Screen Law:** Keep the presenter's CRT screen clean and blank — **NEVER** overlay text, titles, or graphics onto the TV-Head's CRT glass (avoids bezel overflow, perspective mismatch, and visual clutter).

### Adjacent Diversity & Stagnation Diagnostics
Before approving any timeline, walk every consecutive pair `(shot[i-1], shot[i])`:
- **No Stagnation:** Any non-`a_roll` shot `> 5.0s` MUST either be split or explicitly carry internal beat progression (documented in `notes`).
- **No Type Repetition:** Never place two identical specialized types back-to-back (e.g., `chart → chart`, `document → document`, `kinetic_typography → kinetic_typography`). Adjacent `video → video` or `image → image` is allowed only during deliberate montage bursts with contrasting scale (wide → close).
- **A-Roll Breath:** Return to `a_roll` strategically at emotional pivots, never on a mechanical timer.
- **At Least 1–2 Deliberate Silence Windows (`silent_scene` or `audio_only`)** in any video `>= 60s` so the viewer's working memory can absorb major revelations.

---

## 4. Zero-Music SFX Sound Design (`zero_music: true`)

**Strict Policy:** **Zero background music.** Rhythm and tension are sculpted exclusively through Voiceover pacing + deliberate silence + SFX from `packages/brand-kit/assets/sfx`.

### Internal-Peak Alignment Math (Critical!)
Adapted from `video-shotcraft/references/music-beat-sync.md`:
Never align an SFX by its file start (`0.00s`) if the actual impact/whoosh peak happens mid-file:
```text
sfx_start_ms = target_cut_ms - sfx_peak_offset_ms
```
- Example: If a transition whoosh peaks at `240ms` into the audio file and the visual cut is at `5000ms`, start the SFX at `4760ms` so the peak hits the exact cut frame.
- **Audio Technical Targets:** Integrated loudness `-14 LUFS`, true peak limiter `-1.5 dBTP`, A/V sync drift `< 0.05s`.
- **Voiceover Cut Hygiene:** When trimming voiceover, cut filler/dead air (`> 1.5s`) at **word boundaries only**; preserve natural breath pauses (`0.3–0.8s`) and deliberate dramatic pauses (`0.8–2.0s`).

### Deterministic Motion & Hierarchical 3D Camera Contract (Stage B Production)
- **Preview-First `360p` Law (Spec §14.4):** Always render first drafts and training iterations at **`640×360` (`--quality draft`, `24fps`, `--sdr`)** so review takes seconds. Only render `720p`/`1080p` after explicit human approval.
- **No Text-on-Black Slideware Law:** Plain text floating on solid black/dark texture is **forbidden** as a primary scene treatment. Every beat MUST carry a real visual layer (editorial photography, archival document/news clip, tactical map, data visualization, or alpha-composited TV-Head A-Roll).
- **Hierarchical 4-Layer 3D Camera Rig (Zero Harsh Shake):** Never animate camera position and target directly together. Separate motion into 4 nested layers: (1) `Orbit/Rotation Null` (subtle 3D tilt/yaw, zero harsh shake) → (2) `Pan & Tilt Null` (`X`/`Y` only) → (3) `Depth/Zoom Null` (`Z` push/pull) → (4) `Camera`.
- **Coordinate Continuity & Intentional Cut Zooms:** Every pan MUST begin from the exact `(cx, cy, zoom)` coordinates where the prior move ended (no unintentional zoom jump). Use 1-frame `Cut Zoom-In` strictly for shock details and `Cut Zoom-Out` strictly for wide reveals, then hold or glide smoothly from the new zoom level.
- **Element-to-Element Virtual Canvas + Match Cuts:** Glide smoothly (`Ease-In-Out`) between related evidence on a shared virtual canvas, add subtle spring follow-through on pinned documents/cards, and connect scenes via **Match Cuts** (matching mass, direction, or rotation axis) where possible.
- **Frame-Rate Separation (`24/30/60fps` vs `8–12fps`):** Run camera and hero motion at smooth `24/30/60fps`, while stepping film grain / paper texture boil (and `10fps` `animated/SIT_*.webm` loops) at `8–12fps` for tactile documentary feel.
- **Authoritative 4-Curve Easing & Seek-Only Determinism (`docs/motion-easing-guide.md`):**
  - `easeOut`: `cubic-bezier(0.16, 1, 0.3, 1)` — primary entrances, highlighter sweeps, post-cut settles.
  - `easeIn`: `cubic-bezier(0.55, 0.05, 0.85, 0.15)` — exits, whip transitions, rapid pull-ins.
  - `easeInOut`: `cubic-bezier(0.65, 0, 0.35, 1)` — element-to-element camera pans, 3D parallax maps, balanced reveals.
  - `easeOutIn` (Inverted S-Curve): `cubic-bezier(0.15, 0.85, 0.85, 0.15)` — fast pass-through with mid-frame reading pause.
  - `cut` (1-frame snap) & `hold` (breathing lock with optional deterministic `microDrift`) inside continuous `cameraTrack`; strict ban on `linear` for primary moves (ultra-slow archival background drift only); zero `requestAnimationFrame` in render code; `--sdr` forced; uniform `h264 / yuv420p`.
  - **v2.0 Camera & Physics Extensions (`@propaganda/motion-engine`):**
    - Use **Perceptual Logarithmic Zoom (`lerpLogZoom`)** on all smooth zoom transitions (default in `evaluateCameraTrack`).
    - Use **`mode: "arc"` (Van Wijk & Nuij)** for long map/document point-to-point travels, and **`mode: "spline"` (Catmull-Rom)** when gliding through `3+` waypoints without mid-point zero-velocity stalls.
    - Apply **`SPRING_PRESETS`** (`cardSettle`, `shadowLag`, `pinBounce`) via `springAnim()` for secondary follow-through on cards, drop shadows, tape, and map pins, plus velocity-gated directional blur (`computeCameraVelocityBlur`) on whip transitions via `scene-runtime.js` (ready for 2D, 2.5D Parallax, and Three.js 3D layers).
  - **3D & 2.5D Hybrid Law (`docs/3d-hybrid-rules.md` — 8 Mandatory Laws):** For any `scene_3d` or 2.5D hybrid beat, strictly follow the 4 approved documentary archetypes (Evidence Table, 3D Financial Monoliths, Server/Vault Architecture, Hybrid A-Roll Compositing), telephoto `32°–38°` lens, CRT Noir 3-point + `HemisphereLight` + `FogExp2`, `preserveDrawingBuffer: true`, 2D projected crisp labels (no 3D extruded fonts), **continuous distance-based optical DoF** (never binary blur snaps), **exact card-center framing + continuous 3D camera float**, **non-repeating A-Roll gesture chaining (`SIT_03..16.webm` swapped every `2.5–3.0s`)**, and single cut-constant visibility.

---

## 5. Exact Output Contracts

### Stage A Output — `timeline/rhythm-plan.json` (Direct Input for `Visual Rhythm Composer`)
```json
{
  "schema": "propaganda.rhythm-plan.v1",
  "totalDurationSec": 20,
  "rhythmPattern": "fast_varied",
  "shots": [
    {
      "id": "sh_01",
      "type": "a_roll",
      "name": "Opening Hook",
      "description": "TV-Head presenter standing (STAND_03) — shattering the common myth",
      "start": 0,
      "end": 1.8,
      "duration": 1.8,
      "chapter": "CH01: The Hook",
      "transitionIn": "fade",
      "transitionOut": "hard_cut",
      "notes": "SFX: sub_hit at 0.0s | weight: main"
    }
  ]
}
```
> **Math Invariant:** `shot[0].start === 0`, every `shot[i].start === shot[i-1].end`, `duration >= 0.15`, and `totalDurationSec === shot[last].end`.

### Stage B Output — `timeline/timeline.json`
Conforms strictly to `TimelineSchema` (`packages/schemas/src/media.ts`), with `timingSource: "audio_locked"`, `sfxTracks` using internal-peak-aligned `offsetMs`, and `status: "awaiting_approval"`.

---

## 6. Post-Approval Template Promotion Rule (Reversed Strategy)

PROPAGANDA does **not** force scenes into templates upfront. After the user reviews and **approves** a rendered bespoke episode:
1. Identify `1–3` standout shots whose visual grammar is reusable across future episodes.
2. Propose promoting them into `templates/<template-id>/` (separating `template.ts` logic from `schema.json` + `config.json` + `3x2` `preview/contact-sheet.png`).

---

## 7. Pre-Flight Self-Audit (7 Gates)

1. **Anti-Slideshow Gate:** Do shot durations span at least 3 of the 5 rhythm bands?
2. **Restraint Gate:** Are `>= 70%` of cuts `hard_cut`, with `<= 3` full-frame `flash_cut`/slams total?
3. **Diversity Gate:** Zero consecutive duplicate specialized shot types?
4. **Stagnation Gate:** Zero non-`a_roll` shots `> 5.0s` without documented internal progression?
5. **Breathing Gate:** At least 1 `silent_scene` or `audio_only` beat in pieces `>= 60s`?
6. **Zero-Music Gate:** Zero BGM references; all SFX from the 5 PROPAGANDA categories with peak alignment noted?
7. **Schema & Math Gate:** Contiguous timestamps (`start`/`end` sum cleanly to `totalDurationSec`) and valid `propaganda.rhythm-plan.v1` JSON?
