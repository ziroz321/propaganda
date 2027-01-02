# PROPAGANDA Agent Production Contracts

These contracts define the creative-planning handoff between agent skills. They are deliberately separate from the current runtime packet schemas.

## Why this layer exists

The runtime's scene packet describes timing, narration clauses, triggers and a scene type. Its media request describes a small set of runtime slots. Neither is rich enough to describe the director's visual intent, renderer choice, independent image layers, camera choreography, transitions and sound events together.

The skill layer uses two planning artifacts and two reusable reference registries:

- `scene-production-plan.json` — the Visual Scene Director's shot-by-shot production blueprint.
- `asset-requests.json` — the Asset Director's actionable visual asset request and verification ledger.
- `transitions/catalog.json` — skill-facing transition behavior and visual continuity patterns.
- `motion-presets/catalog.json` — stable IDs mapped to canonical motion implementations.

The existing `assets/assets.json` remains the inventory of files that actually exist and have been checked. Do not use it as a shopping list.

## Workflow and ownership

1. Rhythm Editor defines the beat and timing structure. Once the voiceover is processed, the audio timeline is authoritative for scene boundaries.
2. Visual Scene Director turns each beat into a visual plan. It owns the storytelling decision, engine choice, composition, motion, continuity and asset intent. It does not source files or write scene code.
3. Asset Director resolves visual requests and records evidence of file, quality and rights checks.
4. Sound Designer creates the sound plan in parallel with visual sourcing. It owns music policy, SFX selection, timing, mix intent and listening checkpoints.
5. Template Architect audits the template library and decides reuse, extension, composition, creation or rejection. It creates only reusable visual grammars.
6. Asset fulfillment may involve local reuse, licensed retrieval, generation or user-supplied files. A request is not a delivered asset.
7. Scene implementation may begin only when every required visual and audio dependency is verified and any explicitly required human approval is recorded.
8. QA reviews the rendered result against the plan, source evidence and active format profile.

## Absolute time convention

All time values in `scene-production-plan.json` are **absolute chapter-time milliseconds**, not scene-local milliseconds:

- `timeRange.startMs/endMs`
- each shot's `startMs/endMs`
- motion-beat `atMs`
- sound-event `atMs`
- silence interval `startMs/endMs`

Map every value against the processed chapter audio timeline. Scene-local offsets may be stored in a separate runtime artifact, but must not be mixed into this plan.

## Asset status semantics

For an asset request:

- planned: the creative requirement is defined; no file is implied.
- sourcing: an acquisition or generation attempt is in progress.
- received: a candidate file has arrived but has not passed checks.
- verified: the exact file exists, opens, matches its delivery specification, is visually suitable and has usable provenance/rights.
- approved: a human has explicitly approved the verified candidate where approval is required.
- rejected: the candidate failed a check or review.
- blocked: the request cannot proceed without a missing decision, permission, credential or user-supplied source.

Never set verified or approved because a prompt was written, a tool was called, or a request record was created. Preserve the reason and evidence for rejected or blocked requests.

## Build-readiness rule

A scene is build-ready only when all required asset requests are verified, and all requests marked for human approval are approved. Optional requests may remain open only when the plan explicitly names a safe, approved alternative. A missing required asset must block the scene; it must not silently become a gradient, unrelated stock clip, generic icon or placeholder composition.

The current application runtime has a known integration gap: Stage 2 writes media request files and marks packets assets_ready before Stage 3 proves that files were resolved. Stage 3 records missing items but its current output does not itself enforce a hard stop before workers run. These skill contracts describe the intended production truth; they do not claim that the runtime gate has already been implemented.

## Engine and visual-asset principles

- Choose the renderer from the scene's actual requirements: geometry, camera behavior, layer count, data, compositing and deterministic seeking. The label 2D / 2.5D / 3D is descriptive, not an automatic engine selector.
- HyperFrames is the natural default for DOM/SVG-based 2D scenes and final scene composition. Three.js is appropriate when true spatial geometry, a perspective camera or continuous 3D camera travel is central. Use a HyperFrames + Three.js hybrid when a 3D canvas must be composited with crisp HTML/SVG typography or separate editorial layers. Use Remotion only when an existing component or workflow gives a concrete advantage.
- Do not draw every visual as code. Use code for typography, numbers, charts, data-driven diagrams, vector lines, composition, animation and camera control. Source or generate tactile environments, editorial imagery, props, people, archival material and complex hero art as independent assets when that gives a better result.
- Any element that must move independently must be delivered independently. Never ask for a flattened image containing multiple separately animated elements. For a layered hero image, request a clean background and aligned full-canvas foreground layers; keep text and data labels editable and out of the generated plate.
- Reuse the existing template, transition and motion libraries before proposing new ones. The director selects and explains; Template Architect builds reusable systems.

## Reusable library contracts

- `skills/contracts/reusable-library-contracts.md` explains the time convention and the ownership of the three libraries.
- `transitions/catalog.json` records observed runtime behavior separately from creative continuity techniques.
- `motion-presets/catalog.json` points to the canonical motion-engine implementation without duplicating curve constants.
- These registries are skill-layer references. The current runtime does not load them directly.

## Relationship to runtime schemas

- `packages/schemas/json-schemas/scene-spec.schema.json` remains the runtime timing/trigger packet.
- `packages/schemas/json-schemas/media-requests.schema.json` remains the current narrow runtime media-slot request.
- `packages/schemas/json-schemas/assets.schema.json` remains the runtime asset inventory.
- The scene-production-plan and asset-request schemas in this folder are skill-layer contracts. Runtime integration requires a later, explicit code change and tests. Do not pretend that writing these files makes the engine consume them.
