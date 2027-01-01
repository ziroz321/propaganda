# PROPAGANDA — Agent Skills Library

Operational production skills for **PROPAGANDA** (English-language investigative documentary channel), formatted in standard `SKILL.md` for Antigravity and Claude Code.

## Complete 6-Skill Production Pipeline

```text
0. propaganda-watch-analyst (Watch Skill & Reference Evidence Extraction)
   └─▶ analysis/evidence/evidence-catalog.json + analysis/watch-report.md
            ↓
1. propaganda-story-architect
   └─▶ story/story-blueprint.json  +  story/story-review.md        [Human Gate]
            ↓
2. propaganda-scriptwriter
   └─▶ script/script.json          +  script/script-av-table.md    [Human Gate]
            ↓
3. propaganda-rhythm-editor (Stage A)
   └─▶ timeline/rhythm-plan.json   ──▶ Import & simulate in apps/rhythm-composer
            ↓
4. propaganda-asset-director
   └─▶ assets/assets.json          +  assets/shopping-list.md      [Human Gate]
            ↓
   [Voiceover + Bespoke Render + Stage B Audio-Locked timeline.json]
            ↓
5. propaganda-qa-reviewer (Continuous & Incremental Across All Stages)
   └─▶ reviews/feedback-queue.json +  reviews/qa-report.md         [Advisory Only]
```

## Available Skills

| Skill | Path | Adapted From | Primary Output |
| :--- | :--- | :--- | :--- |
| **Watch Analyst** | [`propaganda-watch-analyst/SKILL.md`](./propaganda-watch-analyst/SKILL.md) | `architecture-and-stack.md` (Watch Skill) + `sherpa-onnx` Diarization + `RapidOCR` | `analysis/evidence/evidence-catalog.json` |
| **Story Architect** | [`propaganda-story-architect/SKILL.md`](./propaganda-story-architect/SKILL.md) | OpenMontage (`storytelling`, `long-form`) + `narration-guidance` | `story/story-blueprint.json` |
| **Scriptwriter** | [`propaganda-scriptwriter/SKILL.md`](./propaganda-scriptwriter/SKILL.md) | OpenMontage (`script-director`) + `semantic-annotation` + `150–160 wpm` English standard | `script/script.json` |
| **Rhythm & Editing Director** | [`propaganda-rhythm-editor/SKILL.md`](./propaganda-rhythm-editor/SKILL.md) | OpenMontage (`documentary-montage`) + `shot-design` + `video-shotcraft` + `rhythm-composer` | `timeline/rhythm-plan.json` / `timeline/timeline.json` |
| **Asset Director** | [`propaganda-asset-director/SKILL.md`](./propaganda-asset-director/SKILL.md) | OpenMontage (`asset-director`, `broll-planning`) + `brand-kit` + `AssetsManifestSchema` | `assets/assets.json` |
| **Continuous QA Reviewer** | [`propaganda-qa-reviewer/SKILL.md`](./propaganda-qa-reviewer/SKILL.md) | OpenMontage (`reviewer`, CHAI rules) + `video-shotcraft` (`final-review`) + `FeedbackItemSchema` | `reviews/feedback-queue.json` |

## Shared Non-Negotiable Production Rules
- **Channel Language:** English (`en`) — `150–160 wpm` documentary cadence.
- **Cardless Cinema:** Zero web cards, rounded boxes, pill badges, or HUD/dev junk labels (`LIVE TELEMETRY`, `ALERT //`, `LOG #01`).
- **`zero_music: true`:** Voiceover + SFX only (`-14 LUFS`, `av_drift_sec < 0.05`).
- **Creative-First Strategy:** Produce free `bespoke` scenes first; promote approved standout shots to `templates/` selectively.
- **Human-in-the-Loop:** Every creative stage ends with `status: "awaiting_approval"` before advancing; QA Reviewer is strictly advisory.
