# Visual Scene Director — First Validation Pass

**Branch:** `skills-lab`  
**Project fixture:** `projects/ep_001_one_man_crisis`  
**Validation type:** Manual source-reconciliation and decision-quality review  
**Result:** The new director must block plan generation for the affected packet IDs until the source mapping is reconciled. This is a positive blocker test, not a render test.

## 1. Source-of-truth check

The project has a completed chapter audio timeline and a production timeline declaring:

- `timeline/timeline.json`: `timingSource: "audio_locked"`
- `timeline/timeline.json`: `status: "awaiting_approval"`
- `audio/chapters/ch01_audio_timeline.json`: chapter status `completed`, actual duration `146080 ms`
- `timeline/timeline.json`: CH01 scene intervals are based on this audio-locked chapter.

Therefore the director must use the production timeline's final segmentation and reconcile packet/module outputs against it. It must not assume that matching `sceneId` values make independently generated artifacts equivalent.

## 2. Fixture A — opening hook statistic

**Files inspected**

- `packets/ch01/CH01_SC01/scene_spec.json`
- `packets/ch01/CH01_SC01/scene.module.json`
- `packets/ch01/CH01_SC01/assets/resolved_assets.json`
- `audio/chapters/ch01_audio_timeline.json`
- `timeline/timeline.json`

**Evidence**

- The packet covers `0–12.28s` and narrates the NYSE opening bell and `$20 billion` beginning to evaporate.
- The word-level audio timeline places `$20` at `7120ms` and `billion` at `8000ms`.
- The packet's existing `stat-counter-impact` module instead sets `targetValue: 64.8`, with `suffix: "B"`.
- The audio-locked production timeline uses a broader opening scene, `CH01_SC01`, from `0–22s`, whose headline is `9:30 AM. $20 Billion Gone.` and whose visual description refers to `$20B–$30B`.

**Director decision**

- Do not reuse the existing `64.8B` value. It is not supported by this scene's spoken line or its matching audio segment. It may belong to another financial fact, but no supporting mapping was established in the inspected scene artifacts.
- A candidate visual explanation is a restrained NYSE opening-bell / market-floor visual followed by an editable, data-driven `$20B` counter or a `$20B → $30B` escalation only where the exact wording and supporting research confirm the progression.
- Keep the number editable in code; do not bake it into generated imagery.
- The template itself is a plausible HyperFrames choice for the counter treatment, but only after the value, label and duration are tied to the final audio-locked scene.
- **Gate result:** `BLOCKED` for reuse of the old scene module; fact-to-field mapping must be corrected or explicitly sourced first.

## 3. Fixture B — brokers and Manhattan trading desks

**Files inspected**

- `packets/ch01/CH01_SC06/scene_spec.json`
- `packets/ch01/CH01_SC06/scene.module.json`
- `packets/ch01/CH01_SC06/assets/resolved_assets.json`
- `audio/chapters/ch01_audio_timeline.json`
- `timeline/timeline.json`

**Evidence**

- The packet `CH01_SC06` covers `42.22–50.30s` and contains two distinct spoken beats:
  - Brokers staring at screens: `42.22–46.54s`
  - Trading desks across Manhattan: `46.54–50.30s`
- The audio-locked production timeline places `42.22–46.54s` at the end of production scene `CH01_SC02` (`22.00–46.54s`) and begins production scene `CH01_SC03` at `46.54s`.
- The packet module selects `bezier-source-converge-merge` and supplies `CAYMAN TRUST`, `DELAWARE LLC`, `ZURICH VAULT` and `CYPRUS WIRE` as source nodes. Those named nodes are not established by this packet's narration.
- The packet's `resolved_assets.json` contains no assets.

**Director decision**

- Do not treat packet ID `CH01_SC06` as the final timeline scene of the same ID. Its time range maps across a production-scene boundary.
- Do not reuse the four source nodes. They introduce specific entities and relationships absent from the spoken beat; this is not acceptable documentary visualization.
- Once the scene boundary is reconciled, a safer visual direction for the brokers beat is real, correctly licensed trading-floor / broker-screen footage, with an editable Manhattan locator only if useful. The transition into the next beat should follow the actual final timeline, not the stale packet ID.
- A four-source network diagram is inappropriate unless verified research later establishes those exact sources and the narration actually explains their relationship.
- **Gate result:** `BLOCKED` pending scene-boundary reconciliation; old module semantics must not be inherited.

## 4. Engine and hybrid fixture

**File inspected:** `projects/test_3d_hybrid_rules/scenes/showcase/index.html`

The prototype contains a real Three.js canvas plus a separate projected 2D label layer and a CSS `preserve-3d` evidence-table section. This supports the director rule that the hybrid path is justified when a spatial 3D scene needs crisp screen-space typography and/or adjacent 2.5D composition. It does **not** justify choosing Three.js for every chart, document layout or scene with simulated depth.

**Decision test**

- A data counter/chart with editable values and flat vector composition: prefer HyperFrames.
- A layered evidence desk with shallow parallax and no true spatial camera path: prefer HyperFrames 2.5D.
- A spatial environment with real perspective, occlusion and continuous camera travel: prefer Three.js; use the hybrid path when the output must be composited with HTML/SVG titles, data labels or presenter layers.

## 5. Audio-policy and SFX catalogue fixture

**Files inspected:** `config/formats/investigative-doc.json`, `packages/brand-kit/assets/sfx/sfx_catalog.json`, `projects/test_3d_hybrid_rules/audio/sfx_events.json`.

- The active `investigative-doc` profile sets `audioPolicy.allowMusic: false`; that is a profile decision, not a universal PROPAGANDA law.
- The SFX catalogue's current IDs include `drama_verdict_thud_dsp_01`, `trans_whoosh_fast_ov_01`, etc.
- The older 3D test cue file uses IDs such as `verdict_thud_01` and `whoosh_fast_01`, which do not match the current catalogue IDs inspected.

**Decision**

The Sound Designer must resolve legacy cue IDs to current catalogue items or leave them pending; it must not claim the old cue file is ready for the current catalogue by name similarity. The skill must keep the three mix layers (voiceover, music, SFX) distinct from the five SFX catalogue categories.

## 6. Validation checklist

| Check | Result | Evidence / reason |
|---|---|---|
| Audio-locked timing takes precedence | PASS | Production timeline declares `audio_locked`; chapter timing is completed |
| Scene IDs are reconciled by timing and narration, not ID alone | PASS | New gate identifies the `CH01_SC06` packet crossing a production-scene boundary |
| Unsupported template statistic is blocked | PASS | `64.8B` is not mapped to the `$20B` narrated beat |
| Unsupported network labels are rejected | PASS | Four named source nodes are not established in the inspected narration |
| Engine selection is capability-driven | PASS | Three.js hybrid proof is distinguished from flat chart/document use |
| Format-specific music policy is respected | PASS | `investigative-doc` prohibits music; this is not generalized |
| Legacy SFX IDs are validated against current catalogue | PASS | The test cue IDs differ from the current catalogue |
| A complete production plan has been schema-validated | NOT RUN | This pass is a source-reconciliation test; no plan is approved while inputs conflict |
| Rendered visual/audio output has been tested | NOT RUN | No scene code or render was modified or executed |

## Conclusion

The new director should not yet produce approved implementation plans for these two packet records. The existing project contains conflicting segmentation and stale or semantically unsupported scene-module data. The correct behavior is to surface the conflict, block unsafe reuse and request reconciliation—not invent a polished scene around unreliable inputs.

No production scene files, timeline files, media assets, render outputs or application runtime code were changed in this validation pass.
