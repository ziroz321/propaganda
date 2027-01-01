# Visual & Pacing Rules Extracted From Reference Video

- **Source:** `reference` (983.365s — 854x480 @ 29.97fps)
- **Visual Theme:** `balanced_editorial` (Luma `104.39`, Contrast `50.83`, Saturation `75.5`)

## 1. Pacing & Shot Distribution
- Detected shots: **124**
- Cut rate: **7.57** cuts/min
- Average shot length: **7.93s** (Median: `4.35s`)
- Fast cuts (`< 3s`): `34.7%` | Medium (`3–8s`): `32.3%` | Long holds (`> 8s`): `33.1%`
- **Recommended bespoke beat range:** `3.0s – 11.1s`

## 2. Dominant Color Palette
- `#13181F` (background — 22.39%)
- `#827771` (primary — 19.28%)
- `#373131` (secondary — 16.76%)
- `#ACB6B5` (accent — 16.45%)
- `#6B423A` (accent — 12.95%)
- `#E6DFD8` (accent — 12.17%)

## 3. Non-Negotiable Production Rules
- Cardless Cinema (`cardlessCinema: true`) — floating typography and data, zero web cards or pill badges.
- Zero synthetic dev/HUD junk labels (`forbidDevAndEnglishJunkLabels: true`).
- Zero background music — voiceover + SFX only (`zeroMusic: true`).
- Safe 3D camera bounds: `zoom <= 1.1`, `|x| <= 36`, `|y| <= 20`, `padding >= 56px`.

> **Next Step:** Use this document + `contact_sheets/reference-sheet.jpg` to guide free `bespoke` scenes; selectively promote standout approved shots into `templates/`.

## 4. Directing Notes Extracted From `Contact Sheet` Inspection
- **Reference Title & Source:** ColdFusion — *How 3 Million People Got Locked Out of their Bank* (`https://www.youtube.com/watch?v=pjNnDQgAvOw`, ~956K views, `16:23`).
- **Balanced 1/3 – 1/3 – 1/3 Documentary Rhythm:** `34.7%` fast cuts (`< 3s`), `32.3%` medium (`3–8s`), `33.1%` long holds (`> 8s`) at `7.57 cuts/min` (median `4.35s`). Never flattens into uniform slideshow timing.
- **Pure Cardless Stat Reveals (Frames 6 & 14):** Oversized warm amber/orange figures (`20%`, `$120,000 / Person`) floating directly over darkened, low-contrast textured B-roll (`#13181F`) with one crisp white subtitle line underneath — zero cards, zero borders, zero pills. Matches PROPAGANDA's `Cardless Cinema` law directly.
- **Editorial Quote Over Darkened Broadcast (Frame 16):** Centered italic serif quote floating cleanly over dimmed archival broadcast footage — ideal for investigative executive/politician quotes.
- **Document & News Proof Reveals (Frames 3 & 10):** Crisp full-width newspaper headlines and financial press releases (`US$ 350 million senior notes`, `Over One Million Depositors...`) used as hard documentary evidence.
- **Textured Tactical Maps (Frame 2):** Vintage/paper-textured map with warm highlight fill zooming onto country/city (`PARAGUAY / Asuncion`) for geopolitical/financial grounding.
- **High-Contrast Color Pattern Interrupt (Frame 7):** Full-frame saturated brand color + clean centered phone UI (`ueno bank`) used sparingly to break dark-noir stretches and reset viewer attention.
- **Historical Parallel B-Roll (Frames 9, 12, 13):** Mixes modern protest/broadcast clips with historical archival comparisons (`Iceland Financial Crisis`) to widen the stakes.
- **PROPAGANDA Adaptation:** Keep ColdFusion's cardless stat reveals, darkened-footage quotes, tactical maps, news proof, and 1/3–1/3–1/3 rhythm; swap ColdFusion's faceless narration stretches selectively with PROPAGANDA's **TV-Head A-Roll** (`15%–30%`), shift primary danger accents to **Signature Crimson (`#DC2626`)** + **Amber Gold (`#F59E0B`)**, and replace background music with **zero-music SFX + deliberate silence** (`zero_music: true`, `-14 LUFS`).

## 5. Speech Rhythm & Silence Profile (from `faster-whisper` — `transcript.json`)
- Detected language: `en` (confidence `1.0`)
- Total words: **2976** words across **181** segments
- Active speech ratio: **`94.9%`** (speech: `933.35s` | silence/pauses: `50.01s`)
- Active speaking rate: **`191.3 wpm`** (overall rate: `181.6 wpm`)
- Average segment length: `5.16s`
- Dramatic / clear pauses (`>= 0.7s`): **`15`** (longest: `10.5s`)
