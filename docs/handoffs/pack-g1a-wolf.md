# G1-A · Wolf territory
Owner task on `feat/g1a-wolf-data` · [index](../AI_HANDOFF.md) · [N0 §6](../NARRATIVE_SPINE.md)
baseSha `66a861a1bacc3ba6852301766de8a5d501a33cfb` (main).

## G1-B interface
- FormDef and canTransitionForm are session-only. Enter transitioning between deer and wolf.
- wolfForm exposes ground presets. No attack input, damage settlement or drops.
- wolfEcology(flags, history) returns null when wolf is off. No client imports yet.
- Supply consecutive futureEcology snapshots from day 1 in one world, with a fixed seed.
- A single snapshot works for day 1. Later cover alone cannot reconstruct earlier populations.
- Last snapshot per presentDay wins. Local time, sleep and entry never advance the model.
- Valley cover sets deer capacity and territoryCover (0–100). Territory caps wolves.
- Map path stops and relative deerDensity / wolfDensity to movement and group size. Hide numbers.
- Use wolf.json traces for ash and hunger in the past and dispersing deer beside boot prints in the future.
- Preserve D5 night pressure and noncombat deer, Adventure ash_wolf, v6 and travel receipts.
- Gate future client imports at compile time and check disabled chunks again.
- Decide entry and return controls, path thresholds and tuning before integrating the view.
- Confirm seed at integration (initialEcology 50, Forest Edge mature belt 100).
- New observation evidence or persisted forms require owner review. No graph nodes added.

## Paths and lines
- src/frontend/src/timeline/formDef.ts 19, src/frontend/src/data/forms/wolf.json 37
- src/frontend/src/timeline/projections/wolfEcology.ts 69, tests/wolfEcology.test.ts 129
- scripts/lib/nested-content.mjs 264, scripts/validate-data.mjs 96
- docs/AI_HANDOFF.md (+1), this pack 30

- scripts/lib/content-policy.mjs 282, tests/contentPolicy.test.js 251
## Evidence
- Targeted runner 28/28 including C4, wolfForm, four histories, three daily populations and one camp cut.
- See draft for final checks and disabled build. Independent Prompt R and playtesting pending.
