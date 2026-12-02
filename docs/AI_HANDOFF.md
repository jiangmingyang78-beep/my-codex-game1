# Task 1: Move combat feedback and atmosphere presets to JSON

Baseline commit `2001b42bbfedd865af8dc026bfca867be5ade53f`. Task 1 was prepared on `refactor/architecture-v1` and merged into `codex/winter-feedback-and-optimizations`. The worktree was clean at intake. The Task 1 commit contains two JSON tables, two TypeScript adapters, the feedback smoke probe, and the handoff documents. The phase 1 record remains in `docs/DUAL_DEVICE_PHASE1.md`.

## Reproduction

1. Run `pnpm.cmd typecheck`, `pnpm.cmd check`, `pnpm.cmd depcruise`, `pnpm.cmd validate:data`, `pnpm.cmd check:hygiene`, `pnpm.cmd knip`, `pnpm.cmd test`, `pnpm.cmd build`, `pnpm.cmd check:bundle 2001b42`, and `pnpm.cmd check:production`.
2. Load the two preset adapters with Vite SSR on the baseline and current revisions. Deep-compare the complete exported objects, including render depths. The pre-change snapshot and result are in `.cache/task1-presets/baseline.json` and `.cache/task1-presets/parity.log` locally.
3. Run `pnpm.cmd exec playwright test feedback-comfort.smoke.spec.ts` against the production preview. For the development visual suite, set `E2E_TARGET=snow-night` and `VITE_EXPOSE_TEST_HOOKS=true`, then run `pnpm.cmd exec playwright test short-slash.visual.spec.ts snow-trails-lamp.visual.spec.ts`. On Windows, this run used `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe`.

## Acceptance criteria

- Static tuning values come from `src/frontend/src/data/combatFeelPresets.json` and `src/frontend/src/data/atmospherePresets.json`.
- Existing runtime exports and exported TypeScript types remain compatible. All 74 resolved leaf values, including six depth references, match the baseline.
- Shared layer ordering stays in `RENDER_DEPTH`, owned by `src/frontend/src/vfx/renderDepth.ts`. `game/renderDepth.ts` continues to re-export it.
- The validation, dependency, unit, production, bundle, and affected browser checks pass.

## Relevant source excerpts

Combat feedback keeps its public type and resolves layer depths in the adapter.

```ts
import combatFeelPresetsData from "@/data/combatFeelPresets.json";

const { telegraph, qol, ...presets } = combatFeelPresetsData;
const { windupTimerMode, ...telegraphStyle } = telegraph;
if (windupTimerMode !== "remaining" && windupTimerMode !== "elapsed") {
  throw new Error("Invalid windupTimerMode in combatFeelPresets.json");
}
// COMBAT_FEEL_PRESETS combines presets and telegraphStyle with
// RENDER_DEPTH.telegraph, RENDER_DEPTH.interact and RENDER_DEPTH.bossPointer.
```

Atmosphere uses the same split for its three depth-bearing groups.

```ts
import atmospherePresetsData from "@/data/atmospherePresets.json";
// ATMOSPHERE_PRESETS resolves:
// slash: { ...slash, depth: RENDER_DEPTH.slash },
// footprints: { ...footprints, depth: RENDER_DEPTH.footprints },
// vignette: { ...vignette, depth: RENDER_DEPTH.vignette },
```

`tests/e2e/feedback-comfort.smoke.spec.ts` installs the Phaser spy before Continue and identifies the hero via its `hero_sheet:` or `hero:` texture key. The production minifier renames the class tested by the former stack-trace probe. The assertions still require an actual health decrement, shake, and white tint behavior for both settings.

## Test results

- Vite SSR deep comparison passed for 42 combat leaves and 32 atmosphere leaves, including all six numeric depths. No runtime value differences.
- `fix`, ordered static gates, 387/387 unit tests, build, bundle and production entry checks passed. Dependency cruise reported 0 errors and 38 existing warnings. Knip reported its existing redundant `run-ldtk-test.mjs` hint.
- Bundle gzip measured 2,147,905 bytes total and 315,223 bytes for the maximum JS chunk. Both passed the existing baseline limits.
- Production Chromium smoke passed 5/5 after correcting the stack-trace probe. Development Chromium visual tests passed 4/4, covering the short slash and damage, snow footprints, Old Mill lamp, and enemy windup outline.

## Still to verify

The browser checks used local Chromium. GitHub CI has yet to run these changes.
