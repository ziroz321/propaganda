# Asset Shopping List — `ep_001_ueno_bank`

> **Audio Policy:** `zero_music: true` (Voiceover + SFX only — zero BGM tracks requested).

## 1. Ready Locally (`brand_kit` — Zero Cost, Verified)
- **TV-Head A-Roll Poses (16:9 Blank CRT):**
  - `STAND_03` → `CH01_SC02` (Hook confrontation)
  - `SIT_04` → `CH01_SC05` (2-min mini-payoff)
  - `STAND_07` → `CH02_SC04` (Causal bridge to CH03)
  - `SIT_09` → `CH04_SC01` (Payout cap breakdown)
  - `STAND_01` → `CH05_SC03` (Closing reframe verdict)
- **16:9 Dark Studio Textures:** `dark-scratched-metal.jpg`, `slate-scratched-concrete.jpg`
- **SFX Library:** `whoosh_soft_01.wav`, `whoosh_fast_01.wav`, `swipe_clean_01.wav` (+ remaining impact/UI cues from `packages/brand-kit/assets/sfx/sfx_catalog.json`)

## 2. Stock Video Queries (`pixabay_mcp` — Needs `PIXABAY_API_KEY`)
| Asset ID | Scenes | POV Stock Query | Spec | Fallback |
| :--- | :--- | :--- | :--- | :--- |
| `broll_commuter_phone_dark` | `CH01_SC01`, `CH05_SC02` | `commuter smartphone dark OTS` | 16:9 `>=1280px`, `>=5s` | AI image (`nano_banana`) + slow push |
| `broll_city_aerial_dark` | `CH05_SC02` | `financial district night drone` | 16:9 `>=1280px`, `>=6s` | Darkened `dark-scratched-metal.jpg` |

## 3. Archival / Documentary Proof (Public Record / Fair Use)
- `archival_ueno_news_pack`: Shuttered Ueno branch exterior, Asunción protest banners, March 2026 `$350M` bond press release, Santiago Peña stage clip, Fitch warning headline, Ueno executives arrest broadcast, Horacio Cartes impeachment quote frame.

## 4. Bespoke Code Scenes (`HyperFrames --sdr` / `Three.js`)
- `bespoke_tactical_maps` (`CH01_SC02` Paraguay zoom, `CH05_SC01` global bank failures map)
- `bespoke_regulatory_3d` (`CH03_SC02` 3D obsidian regulatory capture triangle)
- Cardless kinetic typography & animated charts (`CH01_SC04`, `CH02_SC01..03`, `CH03_SC03`, `CH04_SC03`, `CH05_SC02`)
