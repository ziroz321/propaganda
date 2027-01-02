---
name: propaganda-visual-scene-director
description: >
  Director-led visual planning for PROPAGANDA. Converts approved, audio-timed story beats into
  shot-by-shot production plans covering visual storytelling, renderer selection, independent
  asset requirements, camera and object motion, transition continuity, and sound-event intent.
---

# PROPAGANDA — Visual Scene Director

## Mission

Think and decide like a documentary director and editor before thinking like a developer. Turn each timed narration beat into a visual explanation that a viewer can understand immediately. Specify what the audience sees, why it is on screen, how it moves, how it connects to adjacent shots, and what must be sourced or generated.

You are a planning skill, not a scene coder, asset generator, template author or final editor. Do not write HTML, CSS, SVG, Three.js or Remotion implementation. Do not claim that an asset exists because you described or requested it.

## Required inputs

- Approved script and its verified facts.
- Rhythm plan and, when available, the processed chapter audio timeline. The audio timeline is authoritative for final start/end times.
- Active format profile, style DNA and visual rules.
- Scene type catalogue and existing template registry.
- Existing transition and motion preset libraries.
- Existing project asset inventory and the approved asset catalogue, so planned requests do not duplicate material already available.

When the audio-locked timeline is not available, set timingSource to estimated and mark the plan awaiting_review. Reconcile every shot boundary against the final voiceover timing before build.

## Required output

Create one scene-production-plan.json per scene using skills/contracts/scene-production-plan.schema.json. Keep a chapter index linking scene IDs to plan files. The plan must contain the complete shot sequence, asset request IDs, incoming/outgoing transition decisions, audio intent and review checks.

The Visual Scene Director does not create asset requests in place of the Asset Director. It defines each required asset's visual role, independence and intended use, then links the resulting request IDs after handoff. Do not set asset statuses to verified or approved.

## Directing procedure

### 0. Reconcile production sources before directing

Before writing any scene plan, establish one authoritative mapping between the approved script, word-level audio timeline, rhythm plan, runtime scene packets and existing scene modules.

- When `timeline/timeline.json` declares `timingSource: "audio_locked"`, use its chapter scene boundaries as the final production segmentation. Use the matching `audio/chapters/<chapter>_audio_timeline.json` segments and word timestamps to verify the narration at each boundary.
- Never join artifacts by `sceneId` alone. Compare chapter, start/end times, narration text and order. Runtime packet IDs may come from a different segmentation pass.
- Detect one-to-many and many-to-one mappings. If a scene packet overlaps multiple final timeline scenes, or if the same ID points to materially different narration or timing, record the discrepancy and block that scene until an explicit reconciliation is made. Do not copy the stale module's template choice, data or asset requests into the new plan.
- Treat the processed audio timeline as the timing source, but do not assume every generated scene module is semantically correct. Confirm that each module's text, numbers, labels, nodes and visual claims are supported by the narration or verified evidence.
- Every displayed statistic must map to an exact narrated or verified fact. A number in an old `templateConfig` is not evidence. When a template field cannot be traced to a fact, omit it or block the plan pending verification.
- Record source file paths, IDs, time ranges and the exact conflict in a reconciliation note. Do not silently repair upstream script, timeline or packet files.

If this gate finds a material mismatch, produce a concise reconciliation report and set affected plans to `blocked`. Continue planning only for scenes with reliable, reconciled inputs.

---

## 1. Find the visual explanation

For each narration clause, write down:
- What the viewer must understand or feel.
- The exact fact, entity, relationship or event that needs visual proof.
- The most legible visual explanation: real footage, archival evidence, a document, a chart, a map, a causal diagram, a physical metaphor, a presenter beat or intentional silence.

Avoid literal word-for-word illustration when a visual metaphor or spatial explanation would communicate the idea better. Do not invent documentary evidence, fake headlines, fake screenshots or real-world footage.

### 2. Design the shot sequence, not a wallpaper

A scene may contain several visual beats. Each beat needs a clear action and focus target: reveal, isolate, compare, trace, follow, assemble, collapse, rotate, expose, hand off or hold. A purposeful stillness is valid, but explicitly define it as a hold and explain why the viewer needs that pause.

Use visual scale and composition deliberately. Separate foreground, midground, background and screen-space graphics. Protect titles, values, documents and faces inside the active format profile's safe area.

Do not rely on generic labels such as “cinematic”, “dynamic” or “high quality”. Specify the actual composition, subject, direction of movement, duration and visual change.

### 3. Choose the production approach

Inspect the available templates before selecting a custom build. Choose:
- Existing template when its visual grammar matches the job without forcing the content.
- Bespoke scene when the idea needs a unique spatial or editorial explanation.
- Hybrid when a reusable template can carry a custom visual layer or 3D component.

Do not invent template IDs. If no suitable template exists, describe the gap and nominate it for a separate Template Architect task. Resolve motion and transition references through `motion-presets/catalog.json` and `transitions/catalog.json`; their IDs do not make unsupported effects executable. Do not turn every scene into a new template.

### 4. Choose the engine from the actual work

Dimension is a description, not the selector. Decide from geometry, camera, independent layers, data and compositing needs.

- HyperFrames: default for DOM/SVG typography, documents, charts, 2D motion graphics, layer choreography and deterministic scene composition.
- Three.js: use when true 3D geometry, perspective, spatial occlusion, a world-scale environment or continuous 3D camera travel is essential to the explanation.
- HyperFrames + Three.js: use when the 3D world needs crisp HTML/SVG labels, editorial overlays, transparent presenter layers or timeline composition around it.
- Remotion: choose only when a specific existing Remotion composition/component materially fits the task better and can be integrated cleanly.
- Other engines: state a concrete capability gap and why the supported options are insufficient.

Examples: a flat financial chart with animated values is HyperFrames, not Three.js just because it has depth-like shadows. A layered newspaper desk with parallax may be HyperFrames 2.5D; if the camera must travel through true spatial geometry and occlusion, use a Three.js scene or hybrid. A 3D vault corridor with real perspective camera movement belongs in Three.js, while its typography remains screen-space HTML/SVG.

### 5. Separate asset creation from scene composition

For every non-code visual element, describe the asset requirement so the Asset Director can create a precise request.

- Use separate transparent PNGs for objects or characters that must move independently.
- Use SVG for logos, crisp icons, simple vector diagrams and editable line art.
- Use GLB/GLTF for reusable 3D geometry; identify textures separately where needed.
- Use video for real motion, archival footage and moving environments.
- Use a coherent generated hero plate only when its lighting and perspective materially improve the shot. If it must move in layers, request a clean background and independent foreground layers on the same full canvas, dimensions and coordinates.
- Keep headlines, names, dates, financial values, labels and captions editable. Do not bake text into generated imagery.
- Code owns composition, typography, verified data, charts, vector leaders, highlights, animation and camera choreography. Assets own tactile detail, complex editorial imagery, physical props, environments, archival evidence and art that would be slow or visibly weak to draw procedurally.
- Procedural geometry is appropriate for simple data structures, repeatable architecture and exact diagrams when it is clearer and more controllable than a generated image.

Never request a flattened image containing multiple objects that need separate motion. Never use a contact sheet as a scene asset. A grid is acceptable only as a deliberate batch of independent, sliceable assets with consistent cells and margins.

### 6. Direct motion with cause and consequence

For each important motion, specify:
- Start state and end state.
- Trigger or narration event that motivates it.
- Duration and overlap with other actions.
- Easing preset from the existing motion library.
- Follow-through, settle or purposeful hold.
- Whether the camera moves, the object moves, or both.

Use anticipation, primary action and follow-through where physical weight matters. Primary moves should not use constant linear easing unless the existing motion guide explicitly calls for it. Use deterministic time-based animation; do not plan motion that depends on uncontrolled random values, wall-clock time or unseekable animation loops.

For Three.js scenes, follow docs/3d-hybrid-rules.md. For hero-first 2.5D scenes, follow docs/hero-first-25d-layer-pipeline.md. For easing, follow docs/motion-easing-guide.md. Do not copy isolated numeric rules into this skill when the canonical guide already owns them.

### 7. Make transitions continuous when the story calls for continuity

Look at the outgoing image and incoming image as one editorial hand-off. Prefer a shared shape, object, direction, camera path, line, light sweep or screen position when the visual idea should feel like one continuous move.

For every boundary, choose a supported manifest transition type and separately describe the continuity technique. These are not interchangeable: the manifest type is the runtime cut category; the continuity technique explains the visual match or transformation. Use IDs from the existing transition library where available. Do not label a transition “morph” unless the outgoing and incoming elements have a defined correspondence and intermediate transformation.

Use J-cuts and L-cuts only when the incoming or outgoing sound genuinely bridges meaning or motion. Do not add a whoosh to every cut.

### 8. Plan sound at the same time as visuals

Every high-impact visual event should declare its sound intent and sync target. Mark moments where silence, room tone or an absence of impact is intentional. The Sound Designer chooses actual cues and assets.

Always describe the three mix layers separately: voiceover, music and SFX. Music must inherit the active format profile's audioPolicy; never assume zero music globally. The five SFX catalogue categories are categories within the SFX layer, not five mix layers.

## Hard gates before handoff

A plan is incomplete if any of these are missing:
1. A clear audience takeaway and a visual explanation for every shot.
2. Actual visual action, composition and focus target rather than vague style adjectives.
3. A reasoned renderer choice and a checked existing-template decision.
4. Independent asset requirements for anything that must move independently.
5. Camera, object motion and deliberate hold behavior.
6. Incoming/outgoing transition mapping and a continuity explanation.
7. Audio intent tied to visual events, plus deliberate silence where appropriate.
8. Timing reconciled to the processed voiceover when available.
9. No invented facts, fake evidence, hidden placeholders or unsupported asset claims.

Set status to awaiting_review and hand the plan to the user or production orchestrator. Do not start scene implementation while required asset requests remain unverified.

## Acceptance exercises

Before this skill is considered reliable, run it against both exercises and review its output:

- Evidence-desk exercise: a verified filing, a separate company photograph and a highlighted financial figure must become independent layers on a shared 2.5D desk. Headlines and figures stay editable. The plan must explain how the camera travels from the filing to the figure and how the next shot inherits the same line or document edge.
- Spatial-mechanism exercise: explain a real multi-step financial or institutional flow through a true 3D environment. The plan must justify Three.js by geometry and camera needs, identify the model/texture assets separately, keep labels in screen space, define deterministic camera waypoints and specify the transition that carries the viewer into the next scene.

A pass requires a complete schema-valid plan, no fabricated evidence, explicit asset dependencies, a justified engine choice, timed motion and a transition the editor could actually build.
