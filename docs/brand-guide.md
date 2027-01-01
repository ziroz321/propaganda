# PROPAGANDA — Brand & Audio-Visual Identity Guide (v1.1)

> **Channel Language:** English (`en`)  
> All visual tokens are codified in `packages/brand-kit/src/tokens.ts` for automatic consumption by render engines and templates.

## 1. Color Palette (CRT Noir Documentary)
Derived directly from the TV-Head presenter identity:

| Role | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Primary Background | Obsidian Black | `#07080A` | Studio backdrop and dramatic documentary scenes |
| Secondary Surface | Deep Charcoal | `#111318` | Archival documents, charts, terminal simulations |
| Primary Accent | Signature Crimson | `#DC2626` | Tie accent, shocking stats, warning lines, turning points |
| Secondary Accent | CRT Glitch Cyan | `#22D3EE` | Glitch accents, cold rim light, AI/tech elements |
| Wealth & Finance Accent | Amber Gold | `#F59E0B` | Major financial figures, macro indicators |
| Primary Text | Crisp Off-White | `#F4F4F5` | Headlines and primary floating copy |
| Secondary Text | Muted Slate | `#A1A1AA` | Dates, source citations, footnotes |

## 2. Typography (English Channel)
- **Display & Headlines:** `Space Grotesk` (Bold 700 – Black 900)
- **Clean Supporting Copy:** `Inter` (Regular 400 – SemiBold 600)
- **Numbers, Financial Figures & Timecodes:** `JetBrains Mono` (Medium 500 – Bold 700)

## 3. A-Roll Presenter Rules (TV-Head Character)
- **Long-Form Static Assets (16:9):** `25` approved poses (`STAND_01..10` + `SIT_02..16`) at `1344×756`.
  - **Transparent RGBA Cutouts (`23` poses):** `STAND_02..10` (9 poses) and `SIT_03..16` (14 poses) are true despilled PNG RGBA cutouts preserving cyan left rim light and warm red right rim light for direct compositing over any backdrop or B-roll. (`STAND_01` and `SIT_02` remain opaque studio-black backdrops.)
- **Animated Seated Loops (16:9 Alpha WebM — Gesture Chaining Law):** `14` unique transparent loops (`SIT_03..16`, `640×360`, `10 FPS`, `3.0s`, VP9 `yuva420p`) in `packages/brand-kit/assets/tv-head/animated/SIT_XX.webm` (with clean GIF sources in `animated/gif/`). Always use the `.webm` files via HyperFrames-owned `<video class="clip" muted playsinline loop data-start="..." data-duration="...">` (never mutate `video.currentTime` in inline JS and never use raw `<img>` GIFs). **Zero-Repeat Gesture Chaining:** NEVER loop the exact same `SIT_XX.webm` clip back-to-back during continuous talking; because all 14 seated clips share matched posture and framing, chain different expressive gestures (`SIT_04 → SIT_05 → SIT_08 → SIT_11...`) every `2.5–3.0s` to sustain natural, non-repetitive delivery even across long `15–30s` segments.
- **Shorts Assets (9:16):** `ORIG_01` and `SIT_01`.
- **Clean Blank CRT Screen (Zero Screen Text Overlays):** Keep the presenter's CRT glass clean and blank — **NEVER** overlay floating text, labels, icons, or waveforms onto the TV-Head's CRT screen (prevents bezel overflow, perspective mismatch, and visual clutter).
- **Screen-Time Budget & Return Discipline:** `15%–30%` of total video duration, driven by narrative need (never `> 12s` continuous without a cut, framing shift, or supporting visual overlay). **Anti-Faceless Drift Rule:** never exceed `25–30s` without a purposeful presenter return (even a brief `1.5–3.0s` reaction or verdict keeps human presence behind the documentary).
  - **Standing (`STAND_01..10`):** Hooks, warnings, turning points, climax, closing.
  - **Sitting (`SIT_02..16` + animated `SIT_03..16`):** Analytical breakdowns, mechanisms, evidence walkthroughs.

## 4. Camera, Motion & Cinematography Laws (Non-Negotiable)
- **Cardless Cinema:** Text, numbers, and graphics float directly over clean backdrops (`#000000` / `#FFFFFF` / graded footage). **Strictly forbidden:** rounded web cards, pill badges, or dashboard-like UI boxes.
- **Zero Dev / HUD Junk Labels:** Never render synthetic filler like `LIVE TELEMETRY`, `ALERT //`, `LOG #01`, `SCENE 04`, or template IDs. Display only concise, complete English documentary phrases (no mid-sentence truncation, no dangling prepositions).
- **Deterministic Seek-Only Motion (Authoritative 4-Curve Easing — see [`docs/motion-easing-guide.md`](./motion-easing-guide.md)):**
  - `easeOut` (Entrances, Highlighter Sweeps, Post-Cut Settles): `cubic-bezier(0.16, 1, 0.3, 1)`
  - `easeIn` (Exits, Whip Transitions): `cubic-bezier(0.55, 0.05, 0.85, 0.15)`
  - `easeInOut` (Camera Pan/Travel, 3D Maps): `cubic-bezier(0.65, 0, 0.35, 1)`
  - `easeOutIn` (Inverted S-Curve Pass-Through with Mid-Frame Focus Pause): `cubic-bezier(0.15, 0.85, 0.85, 0.15)`
  - `cut` (1-frame intentional `Cut Zoom-In` / `Cut Zoom-Out`); `hold` (deliberate breathing lock).
  - Strict ban on `linear` for primary animations (reserved exclusively for ultra-slow archival background drift); zero `requestAnimationFrame` in render compositions; all engines run via deterministic `.seek()` (`window.__timelines[id]`).
- **Hierarchical 4-Layer 3D Camera Rig & Continuity:** Separate 3D camera motion into `Orbit/Rotation Null` (subtle tilt/yaw, zero harsh shake) → `Pan & Tilt Null` (`X`/`Y`) → `Depth/Zoom Null` (`Z`) → `Camera`. Every pan starts from the exact prior `(cx, cy, zoom)` coordinates (no unintentional zoom jumps); reserve `Cut Zoom-In`/`Cut Zoom-Out` for dramatic shock or wide reveal.
- **Frame-Rate Separation (`24/30/60fps` vs `8–12fps`):** Smooth camera & hero motion at `24/30/60fps`; tactile texture boil & animated `10fps` `SIT_03..16.webm` loops at `8–12fps`.
- **Safe 3D Camera Bounds (`camera-rig`):** Gentle float on the camera container only, capped at `zoom <= 1.10`, `|x| <= 36`, `|y| <= 20`, `padding >= 56px`, with separate `overscan` (`1.12–1.20`) on video beds.
- **Render Technical Standard:** `24fps` or `30fps` (never `15fps`), `--sdr` forced in HyperFrames, uniform `h264 / yuv420p`, integrated loudness `-14 LUFS`, A/V drift `< 0.05s`.

## 5. Audio Policy & SFX Library (`zero_music: true`)
- **Strict Zero-Music Policy:** No background music beds (`zero_music: true`). Sound design relies exclusively on **English Voiceover (`150–160 wpm`) + deliberate silence + SFX** from `packages/brand-kit/assets/sfx` mixed to `-14 LUFS`.
- **5 SFX Categories:**
  1. `transitions` (whoosh, CRT glitch switch, paper slide)
  2. `ui_motion` (clicks, typing, chart ticks, counter rolls)
  3. `impact_surprise` (sub-bass hit, boom, slam)
  4. `suspense_tension` (riser, dark drone, heartbeat)
  5. `environment_ambience` (subtle room tone, CRT hum, newsroom ambience)
