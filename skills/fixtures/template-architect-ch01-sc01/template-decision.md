# Template Architect — CH01 Opening Scene Evaluation

**Fixture:** `projects/ep_001_one_man_crisis` / `CH01_SC01`  
**Profile used for this rehearsal:** `investigative-doc` (confirm it is the active project profile before production)  
**Decision:** Reuse + compose. Do not create a new reusable template for this one scene.

## Library audit

The current repository contains 43 template manifests.

| Candidate | Existing grammar | Decision |
|---|---|---|
| `stat-counter-impact` | One large editable statistic and a short supporting label | Reuse for the $20B reveal only |
| `financial-chart-animated` | SVG line chart with a sequence of labelled data points | Reject for this scene: the narration provides no multi-point time series |

The scene also needs authentic exchange footage and a bespoke field of falling blocks. Those needs do not justify a duplicate financial-chart template.

## Rehearsal sequence

1. **0–7.12s:** Verified exchange-floor/opening-bell footage and editable 9:30 AM/date label.
2. **7.12–11.48s:** Existing `stat-counter-impact` grammar, configured as $20B. This is 4.36s active duration; test a supported template speed around 1.15x rather than stretching the composition.
3. **11.48–12.28s:** Intentional hold through the natural narration pause.
4. **12.28–16.08s:** Bespoke independent blocks strike a market-tape line over a separate trading-floor plate.
5. **16.08–22.00s:** Keep $20B as the anchor; reveal $30B at 17.52s when spoken; settle a crimson line for a graphic match into the next chart.

No intermediate numeric values are invented.

## Existing template compatibility risks

- `stat-counter-impact/default.config.json` contains an unrelated $64.8B value and Arabic demo copy. Override every content-bearing field.
- `stat-counter-impact/template.html` declares `data-fps="30"`, while the rehearsal profile specifies 24 FPS. Verify or correct FPS compatibility before rendering.
- Its local easing functions differ from the canonical motion library. Align them with `packages/motion-engine` before treating the template as a quality reference.
- The current contact-sheet generator captures six lifecycle frames in a 3×2 grid. Generate and visually inspect a sheet using the resolved scene config; source inspection is not a preview pass.

## Transition and motion selection

- `motion.ease-out`: counter entrance and number reveal.
- `motion.ease-in`: falling-block acceleration.
- `motion.ease-in-out`: restrained camera movement and match-line settle.
- `motion.spring.card-settle`: only for a small physical landing when needed.
- `transition.hard-cut.match-cut`: hard cut into the next chart with the crimson line matched in angle, color and position.
- No morph or cross-slot camera travel is claimed.

## Asset dependencies

Two distinct video assets are required: an opening-bell/exchange-floor plate and a separate trading-floor texture. Both remain `planned`, not delivered assets. The first requires provenance and human approval if represented as the exact March 26, 2021 event. The project's current `stock_manifest.json` lists only a night-time data-center clip, which is not suitable for this scene. A legacy resolved-assets file points to `stock_market_chart_gop24.mp4`, but that file is absent from the current stock manifest and its local bytes/rights are not verifiable from this repository snapshot; do not treat it as ready.

## Validation result

| Gate | Result |
|---|---|
| Existing template comparison | PASS — reuse selected; duplicate chart template rejected |
| Narration/fact mapping | PASS — $20B at 7.12s; $30B at 17.52s |
| Template manifest/default/two sample configs | PASS — checked against the repository JSON Schemas with a local structural validator; runtime Zod validation was not executed |
| Two distinct config contract checks | PASS — $20B and $100B sample configs meet the declared template JSON Schema |
| Contact sheet/rendered frame inspection | NOT RUN — no renderer was executed |
| 24 FPS compatibility | BLOCKED — template source declares 30 FPS |
| Visual asset verification | BLOCKED — both required requests remain planned |
| Transition behavior | PASS WITH LIMITATION — hard cut and manual match convention only |
| Full scene render | NOT RUN |

## Conclusion

The correct Template Architect action is **reuse + compose**, not create. Before production: verify the active format profile, resolve the template FPS/easing gaps, acquire both video assets with appropriate provenance, validate the resolved config and generate the contact sheet. The scene is not build-ready.
