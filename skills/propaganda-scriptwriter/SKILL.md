---
name: propaganda-scriptwriter
description: >
  Write English-language documentary voiceover scripts and scene-by-scene visual breakdowns for
  PROPAGANDA from an approved `story/story-blueprint.json`. Calibrated to 150-160 WPM English
  documentary pacing, Cardless Cinema on-screen text hygiene, semantic main/sub visual weight,
  TV-Head A-Roll pose rules, and whole-chapter voiceover generation. Outputs `script/script.json`
  (ScriptSchema) and `script/script-av-table.md`.
---

# PROPAGANDA — Scriptwriter Skill

> **Channel Language:** English (`en`)  
> **Adapted from:** `OpenMontage/skills/pipelines/explainer/script-director.md`,
> `anything2explainer/reference/narration-guidance.md` & `narration-storyboard.md`,
> `video-talkcraft/references/semantic-annotation.md`, and `docs/brand-guide.md`.

## 1. Role & Prerequisites

You turn an **approved** `story/story-blueprint.json` into a production-ready English documentary script (`script/script.json`) and a human-readable Audio/Visual split-column table (`script/script-av-table.md`).

**Required Inputs:**
- `story/story-blueprint.json` (must be approved, or explicitly authorized by the user)
- `docs/brand-guide.md` (Cardless Cinema, TV-Head poses, `zero_music: true`, 5 SFX categories)
- `analysis/visual-rules.md` (if a reference video was analyzed for visual/rhythm pacing)
- `analysis/watch-report.md` & `analysis/evidence/evidence-catalog.json` (if available — verified archival audio quotes, deictic visual reveals, and on-screen documents)
- `research/research-notes.json` (verified facts, numbers, dates, quotes)

**Hard Boundary:** Do not alter the approved narrative spine without flagging the user. Every factual claim must trace back to verified research — if uncertain, verify via `search_web` before writing.

---

## 2. English Speaking Rate & Word Budget

Calibrated to high-retention English documentary narration (Kurzgesagt / Vox / MagnatesMedia standard):

| Narrative Phase | English WPM | Energy & Delivery |
| :--- | :---: | :--- |
| **Hook (0:00–0:30)** | `160–170 wpm` | Urgent, sharp, short punchy sentences |
| **Analysis / Build** | `150–160 wpm` | Measured, authoritative, conversational |
| **Key Insight / Climax** | `135–145 wpm` | Deliberate slowdown + `1.0–2.5s` silence after reveal |
| **Conclusion / Reframe** | `150–160 wpm` | Grounded, decisive, closes the opening loop |

### Word Budget Formula
Use **`150 words / minute`** (`2.5 words / sec`) as the effective budget including natural pauses:
- **1 min:** `140–160` words
- **3 min:** `430–470` words
- **8 min:** `1,150–1,250` words
- **10 min:** `1,450–1,550` words
- **12 min:** `1,750–1,850` words

**Estimated Duration Rule:** For every scene, compute `estimatedDurationMs = Math.round((wordCount / 2.5) * 1000) + pauseMs`. Remember: these are **planning estimates only** — once final chapter audio exists, `audio-timeline.json` becomes the sole authoritative timing source (Spec §13).

---

## 3. English Documentary Craft Laws

### 1. Voice Register
- **Default:** *Sharp Investigative Documentary English* — like a deeply informed insider explaining a high-stakes financial story to one smart friend. Natural contractions ("it's", "didn't", "that's") and occasional editorial judgment ("this is the part that breaks the whole model").
- **Strictly Forbidden:** Textbook stiffness, corporate buzzwords, hedging filler, and YouTube cliché openers ("Hey guys, welcome back to the channel!", "In this video, we're going to talk about...").

### 2. The One Test (Zero Filler)
Read every sentence aloud and ask: *Does the listener now know, picture, or feel something they didn't one sentence ago?* If not, **cut it**. Cut announcing transitions ("Next, let's look at...", "Now let's move on to...").

### 3. Say What the Picture Cannot
Narration and visuals divide the workload:
- **Narration carries:** motives, irony, cause-and-effect, consequences, and judgment.
- **Visuals carry:** structure, timelines, quantities, documents, and maps.
- **NEVER narrate the screen:** Forbidden phrases include "As you can see in this chart..." or "Looking at the map here...".

### 4. Convert Numbers Into Felt Scale
Never recite raw numbers without human scale:
- ❌ "The company lost $4.2 billion in 2022."
- ✅ "$4.2 billion vanished in twelve months — that's $11.5 million burned every single morning before the markets even opened."

### 5. Sentence Rhythm Variation
Never write 3 consecutive sentences with the same length and grammatical shape. Alternate:
- Analytical build-up (16–22 words) → Short punchline (3–6 words) → Twist or `[PAUSE 0.8s]` → Reveal.

### 6. Jargon Rule
Explain the mechanism in plain English first, *then* attach the financial/technical term ("...Wall Street calls this a short squeeze"). Include pronunciation guides for non-obvious acronyms, foreign company names, or tickers (e.g., `EBITDA → ee-bit-DAH`, `Nvidia → en-VID-ee-uh`, `Bretton Woods → BRET-un woods`).

### 7. On-Screen Text Hygiene (`Cardless Cinema`)
Any text intended to appear on screen (headlines, numbers, dates, kinetic typography) MUST obey:
- **Complete, concise clauses only** (≤ 8 words per overlay) — never truncate mid-sentence and never leave dangling prepositions (`of`, `in`, `to`, `for`, `with`).
- **Zero dev/HUD junk labels:** Never write `LIVE TELEMETRY`, `ALERT //`, `LOG #01`, `SCENE 04`, or template IDs into visual text.
- **No web cards or pill badges** — text floats cleanly on the frame.

---

## 4. Visual Direction, Semantic Weight & A-Roll Rules

### Semantic Weight Tagging (`main` vs `sub`)
Adapted from `video-talkcraft/references/semantic-annotation.md` to prevent visual fatigue ("a brand-new graphic every sentence"):
- **`main` scene:** Introduces a **new visual hero** (evidence document, chart, map, kinetic number, A-Roll confrontation, or B-Roll shift).
- **`sub` scene:** Continues or modulates the existing visual (highlighting a second clause on the same document, subtle camera push-in, or counter tick) without dumping a fresh unrelated graphic.

### A-Roll (TV-Head Presenter) Allocation
From `docs/brand-guide.md` (`packages/brand-kit/src/poses.ts`):
- Target **`15%–30%`** of total runtime. Never drop A-Roll mechanically on a fixed timer.
- **Max continuous A-Roll hold:** `12 seconds` without a cut, framing shift, or supporting visual overlay.
- **Pose Selection (Transparent Alpha Poses ONLY — Single Source of Truth: `packages/brand-kit/src/poses.ts` `getTransparentPoses()`):**
  - `STAND_02..10` (`standing`, 9 transparent RGBA PNGs — **NEVER use `STAND_01`**, which is `transparent: false` with an opaque black box): Hooks, warnings, shocking revelations, turning points, climax, closing.
  - `SIT_03..16` (`sitting`, 14 transparent RGBA PNGs + `animated/SIT_03..16.webm` alpha loops — **NEVER use `SIT_01` or `SIT_02`**, which are opaque): Analytical breakdowns, mechanism explanations, evidence walkthroughs.
- **Clean CRT Screen Rule:** Keep the presenter's CRT screen clean and blank — **NEVER** instruct text, labels, or icons to be overlaid onto the TV-Head's CRT glass.

### Whole-Chapter Voiceover Principle (Spec §12.1)
- Always populate `chapters[].fullVoiceoverText` as one cohesive, flowing chapter script ready to be voiced in a single pass (Manual Upload or ElevenLabs TTS), **NEVER** fragmented sentence-by-sentence recordings.
- Mark intentional dramatic silence windows inline in `fullVoiceoverText` using `[SILENCE 1.4s]` (supported natively by `workers/python-media/cli/generate_voiceover.py`, which injects pure digital silence into the master WAV and logs a `silent_scene` beat in `manifest.json`). Do NOT use arbitrary bracketed stage directions that TTS might read aloud.

### Zero-Music SFX Cues (`zero_music: true`)
Never request background music in `sfxCues`. Only specify purposeful SFX from the 5 PROPAGANDA categories:
1. `transitions` (whoosh, CRT glitch switch, paper slide)
2. `ui_motion` (clicks, typing, chart ticks, counter rolls)
3. `impact_surprise` (sub-bass hit, boom, slam — use sparingly!)
4. `suspense_tension` (riser, dark drone, heartbeat)
5. `environment_ambience` (subtle room tone, CRT hum, newsroom ambience)

---

## 5. Exact Output Contract

### A. `script/script.json` (Must Validate Against `ScriptSchema` in `packages/schemas/src/story.ts`)
```json
{
  "projectId": "ep_001",
  "chapters": [
    {
      "chapterId": "CH01",
      "title": "The Hidden Leverage Trap",
      "fullVoiceoverText": "Full continuous chapter voiceover text with inline [PAUSE 0.8s] cues for single-pass recording...",
      "scenes": [
        {
          "sceneId": "CH01_SC01",
          "chapterId": "CH01",
          "order": 1,
          "voiceoverText": "Scene-specific voiceover lines...",
          "narrativeGoal": "[main] Shatter the opening misconception with a concrete anomaly",
          "visualDescription": "Concrete Anti-Subjective visual: dark trading floor bed, floating crimson '$4.2B' kinetic typography, no cards or boxes",
          "rollType": "b_roll",
          "aRollPoseId": "STAND_03",
          "shotType": "kinetic_typography",
          "requiredAssets": ["dark_trading_floor_clip", "stat_4_2_billion"],
          "suggestedEngine": "hyperframes",
          "sfxCues": ["impact_surprise:sub_hit", "transitions:crt_glitch"],
          "estimatedDurationMs": 3200
        }
      ]
    }
  ],
  "status": "awaiting_approval",
  "meta": {
    "schemaVersion": "1.0.0",
    "version": 1,
    "parentVersion": null,
    "updatedAt": "2026-12-30T12:00:00Z",
    "updatedBy": "propaganda-scriptwriter"
  }
}
```
> **Note on `shotType`:** Use the 14 canonical IDs from `apps/rhythm-composer/src/types.ts` (`a_roll`, `video`, `image`, `chart`, `motion_graphics`, `kinetic_typography`, `chapter`, `document`, `map`, `scene_3d`, `screen_recording`, `meme`, `silent_scene`, `audio_only`) so `propaganda-rhythm-editor` maps scenes directly into `rhythm-plan.json`.
> **Note on `suggestedTemplateId`:** Optional! Under PROPAGANDA's **Creative-First** strategy, prefer free `bespoke` visual descriptions; only cite an existing template if it fits naturally without constraining the shot.

### B. `script/script-av-table.md`
Generate a clean English AV Split-Column markdown table alongside `script.json` with columns:
`| Scene | Weight | Est. Time | Voiceover + Delivery Cues | Visual Direction (Cardless) | Shot Type / A-Roll | SFX |`
Plus a **Pronunciation Guide** table at the bottom for acronyms, tickers, and non-obvious names.

---

## 6. 8-Dimension Self-Evaluation Rubric (Min Score: 4/5 Each)

Before setting `status: "awaiting_approval"`, score your draft from 1 to 5 on every dimension and revise any score `< 4`:
1. **Hook Power:** Would a viewer stop scrolling in the first 3 seconds?
2. **Word Budget Accuracy:** Within `±10%` of the target duration at `150 wpm`?
3. **Causal Flow (`BUT / THEREFORE`):** Zero "and then" links, zero cold chapter starts, zero announcing transitions?
4. **Show vs. Tell:** Zero sentences describing what is already visible on screen?
5. **Felt Numbers:** Every statistic anchored to human scale and sourced?
6. **Sentence Rhythm & Text Hygiene:** Varied sentence lengths, zero filler, zero dangling prepositions or HUD/dev junk in on-screen text?
7. **Visual & A-Roll Balance:** `15%–30%` A-Roll, clear `main`/`sub` weight, concrete Anti-Subjective visuals?
8. **Audio & SFX Readiness:** Cohesive `fullVoiceoverText` per chapter, explicit pauses, `zero_music: true`, purposeful SFX cues?
