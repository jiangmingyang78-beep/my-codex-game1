# River camp art baseline

Follow [AGENTS.md](../../AGENTS.md), the [task entry](README.md) and the
[handoff protocol](../HANDOFF_PROTOCOL.md). See the [pack](../handoffs/pack-art-baseline.md).

## Objective and acceptance evidence

Establish a repeatable pre-upgrade baseline for the owner's day, night and
blizzard concept art. Use the live Survival renderer, fixed camera and one
legal riverside camp. Keep the generated shoreline, bed left, fire between
bed and chest, fence above and clear exit below. Record the unchanged opening
and repeat each raw canvas and HUD view in separate fresh worlds. Compare
actual output, never use the concept illustrations as game assets or snapshots.

## Allowed files and required inputs at baseSha

Only tests/e2e/art-camp.fixture.ts, tests/e2e/survival-feedback.visual.spec.ts
and required task, pack and handoff index. Read the Survival config, main,
rendererFrame, survivalCamera, timeAndWeather, farmPlacement, farmBuildingTools,
the blizzard-fog and survival-materials visual studies and playwright.config.ts.

## Role, explicit task grants, locked interfaces and exclusions

Lead may create the independent branch, commit, push and open a draft.
No merge, manual CI, reruns, tags, production hooks or workflow changes.
Keep PR #142, dev-lab, Forest Edge sprites, game logic, saves, inputs,
visual snapshots and thresholds unchanged.

## Specific checks and expected results

Use the snow-night target. Validate actual construction receipts, camera,
pose, dimensions, lighting, weather and blizzard particles. Require three
distinct views and exact repeatability in the same environment. Reject a
missing canvas. Record runtime, seed, phase and evidence limitations.
Treat alternative backends and devices as separate evidence.

## Deliverables, external blockers and affected steps

Deliver raw and HUD PNGs, metadata and checksums outside Git. State the
tested source and head separately. Leave visual approval to the owner.
