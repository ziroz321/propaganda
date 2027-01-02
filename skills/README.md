# PROPAGANDA — Agent Skills Library

Operational production skills for the local-first PROPAGANDA documentary/video engine. Skills are format-adaptive: the active project format profile controls pacing, tone, aspect ratio, audio policy, captions, language and presenter behavior. Do not apply classic investigative-documentary rules globally unless that profile is active.

## Production workflow

This is the intended agent workflow. The existing runtime is not yet fully wired to every skill-layer contract; see `skills/contracts/README.md` before assuming an artifact is consumed automatically.

1. **Watch Analyst** — inspect a reference video and produce verified evidence, transcript context and style DNA.
2. **Story Architect** — create the narrative blueprint and send it through the human story gate.
3. **Scriptwriter** — write and fact-check the narration script; send it through the human script gate.
4. **Rhythm Editor, Stage A** — create the pre-production beat and shot rhythm simulation.
5. **Voiceover and audio lock** — generate each chapter's narration as one batch, process unwanted silence while preserving natural and dramatic pauses, then create the authoritative word/segment timing.
6. **Rhythm Editor, Stage B** — reconcile scene and shot boundaries to the processed audio timeline.
7. **Visual Scene Director** — create one scene-production-plan.json per scene. Decide the visual explanation, engine, shot sequence, independent assets, camera/motion choreography, transitions and sound intent.
8. **Asset Director and Sound Designer (parallel)** — create visual asset requests and a sound-design plan. They use the same approved scene plan but own different deliverables.
9. **Asset fulfillment and verification gate** — acquire, generate or receive requested files; inspect them and record provenance. Do not start scene building until required visual and sound dependencies are ready.
10. **Template Architect / Scene Builder** — audit the template library and decide reuse, extension, composition, creation or rejection. Build bespoke scenes only after the plan and required inputs are approved. Templates are not the default for every scene.
11. **QA Reviewer** — independently inspect the actual files, rendered frames and audio against the scene plan and active format profile.

## Skills

| Skill | Path | Primary responsibility |
|---|---|---|
| Watch Analyst | propaganda-watch-analyst/SKILL.md | Reference-video and evidence analysis |
| Story Architect | propaganda-story-architect/SKILL.md | Narrative architecture |
| Scriptwriter | propaganda-scriptwriter/SKILL.md | Spoken script and factual anchors |
| Rhythm Editor | propaganda-rhythm-editor/SKILL.md | Beat structure, shot rhythm and audio-locked timing |
| Visual Scene Director | propaganda-visual-scene-director/SKILL.md | Visual storytelling, engine selection, asset intent, camera/motion and continuity plan |
| Asset Director | propaganda-asset-director/SKILL.md | Visual asset request, sourcing, verification and inventory |
| Sound Designer | propaganda-sound-designer/SKILL.md | Three mix layers, SFX choices, timing and listening review |
| **Template Architect** | propaganda-template-architect/SKILL.md | Reusable template grammar, bundles, deterministic motion and contact-sheet quality gates |
| QA Reviewer | propaganda-qa-reviewer/SKILL.md | Independent incremental and final quality review |

## Shared contracts and registries

- skills/contracts/scene-production-plan.schema.json — director's scene/shot plan.
- skills/contracts/asset-requests.schema.json — visual asset request and readiness ledger.
- skills/contracts/reusable-library-contracts.md — ownership, absolute chapter-time convention and runtime boundaries.
- transitions/catalog.json — transition behavior and visual continuity techniques.
- motion-presets/catalog.json — IDs mapped to canonical motion-engine implementations.
- templates/ — reusable template bundles; every ID must exist in the actual registry.
- packages/schemas/json-schemas/scene-spec.schema.json — existing runtime timing/trigger packet.
- packages/schemas/json-schemas/media-requests.schema.json — existing narrow runtime media-slot request.
- packages/schemas/json-schemas/assets.schema.json — actual asset inventory, not a shopping list.

## Universal rules

- **Format profile wins:** follow the active profile's language, aspect ratio, pacing, audio policy and visual policy.
- **Evidence integrity:** never fabricate an archival clip, real document, quote, person or statistic. Clearly distinguish a generated illustration from documentary evidence.
- **Director before coder:** decide what the audience should see and why before choosing an implementation.
- **Assets are real files:** a prompt, URL, search result or request record is not a delivered asset.
- **No silent fallbacks:** missing required inputs block the scene unless a named and approved alternative is recorded.
- **Creative-first production:** choose bespoke scenes for storytelling value; promote a proven standout scene into a reusable template only when reuse is justified.
- **Reusable systems:** templates, transitions and motion presets have separate owners and registries. A template must not secretly own chapter-boundary transitions.
- **Deterministic output:** time-based animation must be seekable and reproducible. Follow the canonical motion and 3D rules rather than duplicating conflicting numeric values inside each skill.
- **Human approval is explicit:** never imply a file or creative decision was approved without a recorded approval.

## Reusable technical references

- docs/3d-hybrid-rules.md — Three.js and 2.5D production constraints.
- docs/hero-first-25d-layer-pipeline.md — hero plate decomposition and aligned layer delivery.
- docs/motion-easing-guide.md — easing, camera continuity and follow-through.
- docs/brand-guide.md — brand identity and visual policy.
