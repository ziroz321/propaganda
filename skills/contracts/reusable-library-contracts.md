# Reusable Visual Libraries — Skill Contracts

These are skill-facing registries. They are not automatically consumed by the current runtime.

## Ownership

- Template Architect owns reusable visual grammars in `templates/<id>/`.
- Visual Scene Director chooses where a template, transition or motion preset serves the story.
- Chapter Supervisor maps scene boundaries to supported `TransitionsManifestSchema` values and explains continuity.
- Canonical motion implementations remain in `packages/motion-engine/src/easing.js`.
- Scene Builder implements only after the plan and required dependencies pass readiness gates.

## Time convention

All time values in `scene-production-plan.json` are **absolute chapter-time milliseconds**, not scene-local milliseconds:
- `timeRange.startMs/endMs`
- each shot's `startMs/endMs`
- motion-beat `atMs`
- sound event `atMs`
- silence interval `startMs/endMs`

A value must be mapped against the processed chapter audio timeline. Scene-local offsets may be stored in a separate runtime artifact, but must not be mixed into this plan.

## Template registry

The runtime reads `templates/<id>/manifest.json`, `schema.json`, `default.config.json` and the entry file. The render-adapters registry validates manifests with `TemplateManifestSchema` and can generate six lifecycle frames in a 3×2 contact sheet. Template IDs must exist in the actual registry.

## Transition registry

`transitions/catalog.json` stores the stable skill-layer ID, runtime manifest type, observed renderer behavior, separate visual continuity technique, prerequisites and sound guidance.

A manifest enum is not proof that an effect is implemented. The inspected scene-slot renderer has no dedicated `cut_zoom` behavior. Treat it as unverified until implemented and tested. Object wipes, shape morphs, camera travel and motion matches may require one continuous composition; do not claim that the chapter slot runtime executes them automatically.

## Motion registry

`motion-presets/catalog.json` maps IDs to canonical exported functions, spring presets or camera-track modes. It intentionally does not duplicate curve coefficients or spring constants.

Resolve the implementationRef, describe target/start/end/duration in the scene plan, keep animation seekable, and report renderer incompatibilities instead of substituting a custom curve.

## Runtime integration status

The current runtime consumes the existing template and transition schemas. It does not directly load `transitions/catalog.json` or `motion-presets/catalog.json`. These are skill-layer registries until a separately tested adapter is implemented.
