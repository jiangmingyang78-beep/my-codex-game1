# Task: Publish zero-runtime-cycle cleanup and verify PR #5 CI

## Baseline, uncommitted changes, reproduction and acceptance

- User request: resolve circular dependency warnings, then commit/push the completed changes, update PR #5 and monitor CI until successful.
- Baseline: `70800fc5673c1b5d8a7341e5473b2ca2f3993c91`, branch `refactor/architecture-v1`, 2026-12-02.
- Intake changes: preserve the preceding Task 6 ZIP merge (ten source files, registry test and three docs). Preserve unrelated untracked `task6-context.md`, `task7-context.md`, `task8-context.md`.
- Cleanup changes: `.dependency-cruiser.cjs`, `scripts/depcruise-budget.json`, `knip.json`, `systems/movement.ts`, `systems/inventory.ts`, `systems/world/runElements.ts`; adds `systems/world/runIgnition.ts`, `tests/dependencyCycles.test.js`; updates the same three docs. This delivery commits the accumulated Task 6 and cleanup work; unrelated context exports are excluded.
- Reproduce the earlier loop: inventory → world/runElements → combat/loot → inventory; movement ↔ combat/riposte. Inspect baseline native graph in ignored `.cache/cycle-cleanup/native-baseline.json` or compare source imports with HEAD.
- Acceptance: zero runtime import cycles and zero warnings with a working parser; preserve gameplay/export contracts; reject future static/dynamic cycles, retain type-edge boundary checks, tighten budgets and pass required gates.

## GitHub checks

- Read-only `git ls-remote` verified GitHub main at `54471af145866b1cf4338a42301c7bd5de9c6fd1` and the feature branch at local HEAD `70800fc`.
- [PR #5](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/5) was confirmed open with head `70800fc` before publication; its description is updated for the final architecture and zero-runtime-cycle implementation. GitHub connection is now available; use its PR/workflow tools for updates and verification.
- The baseline PR run [46853971818](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/46853971818) reports successful health and dependency-report jobs. Push run [46853960120](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/46853960120) reports health success (dependency comment skipped as expected).
- The linked historical runs cover the baseline only. Publication is explicitly authorized; the delivery commit is pushed to `refactor/architecture-v1`, and its PR/push checks are monitored to completion. At document preparation time new remote checks are pending; use PR #5 checks and the final delivery report for the verified head SHA and workflow runs. No merge or deployment is requested.

## Reproduction commands

Run from repository root in an environment where `require('@swc/core')` succeeds. The restricted Windows account cannot use the normal user's native cache; normal-user execution was needed. The config now fails explicitly instead of silently accepting a fallback parser.

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm validate:data
pnpm check:hygiene
pnpm test
pnpm build
pnpm knip
pnpm depcruise:budget 54471af145866b1cf4338a42301c7bd5de9c6fd1
pnpm check:bundle 54471af145866b1cf4338a42301c7bd5de9c6fd1
pnpm check:production
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm test:smoke
```

## Architecture and compatibility

- Movement reads `isPostureBroken` from its existing owner, `combat/riposteState.ts`, avoiding the orchestrator and retaining the same WeakMap/state identity.
- `world/runIgnition.ts` owns the unchanged `igniteRunTile` implementation. Inventory imports this leaf operation rather than all environment settlement. `runElements.igniteRunTile` remains public and forwards to that single implementation.
- The runtime circular rule now rejects cycles as errors, ignoring only erased `type-only`/`type-import` edges throughout a cycle. Dynamic runtime imports remain covered. Other architecture rules still inspect type references.
- Mandatory `require('@swc/core')` prevents silent parser fallback. Native baseline: 31 representative findings (nine runtime-only, 22 involving type references); earlier restricted-parser totals 33/38 were historical outputs, not reliable runtime counts.
- The warning ceiling is tightened from 38 to zero. Remove the obsolete Knip ignore for SWC now that config explicitly uses it. No package, lockfile or workflow changed.
- Preserved Task 6 extractions: frozen IDs in `core/specialEnemyIds.ts`, enemy validation in `core/enemyValidation.ts`, LDtk conversion in `core/ldtkSetPiece.ts`, encounter resolution in `core/encounterResolve.ts`; their prior entity/systems export paths remain available.
- Keep Phaser 3.90.0, JSON tuning, VFX APIs, client-only storage, save schemas/generation, Adventure revision locks and Eternal WeakMaps unchanged. Type-level cycles and composition layering remain separate follow-up work.

## Relevant source excerpts / minimal diff

```diff
- import { isPostureBroken } from './combat/riposte';
+ import { isPostureBroken } from './combat/riposteState';
- import { igniteRunTile } from './world/runElements';
+ import { igniteRunTile } from './world/runIgnition';
```

```js
// .dependency-cruiser.cjs: fail closed before analysis.
require('@swc/core');
// Circular rule (other boundary rules are unchanged):
// name: 'no-circular-runtime', severity: 'error', to:
{
  circular: true,
  dependencyTypesNot: ['type-only', 'type-import'],
  viaOnly: { dependencyTypesNot: ['type-only', 'type-import'] },
}
// scripts/depcruise-budget.json: { "warnings": 0 }
// runElements.ts retains public igniteRunTile export from './runIgnition'.
```

## Tests performed and results

- Required ordered gates all pass: typecheck, fix (no edits), check, depcruise, validate:data, check:hygiene, test, build. Knip passes with one pre-existing redundant-entry hint; the obsolete SWC ignore was removed and Knip reverified.
- **394/394 unit tests**, including five new dependency-rule tests: erased named/inline type cycles allowed; static/dynamic runtime cycles rejected; type/runtime edges sharing modules still rejected; type-only layer violations still rejected. Existing element/ignition, dash and posture regressions pass. The prior two special-registry tests remain.
- **0 errors, 0/0 warnings**, 512 modules / 1,853 dependencies. A separate SCC traversal of the native graph with erased type edges removed finds no cyclic runtime components. Native reports and diagnostic scripts remain in ignored `.cache/cycle-cleanup/`.
- Both dependency and bundle comparisons against the verified GitHub main SHA pass. Total gzip **2,147,265 B**, largest JS **315,223 B**, within unchanged ceilings. Production has both HTML entries and no test hooks.
- Data: 20 game tables + Survival override + 18 auxiliary JSONs. Hygiene: 452 files, 22 existing oversized files, zero escape hatches, 14 existing empty catches within ratchet.
- Existing Chrome headless Adventure smoke: **1/1 passed**, exit 0, 10.6 seconds including normal teardown. Covers launch/input, state/FPS, exceptional-frame clamps and zero console errors.
- Logs are in `.cache/cycle-cleanup/`. Findings: `docs/ARCHITECTURE_REVIEW.md`; manual acceptance: `docs/MVP_CHECKLIST.md`.

## Still to verify

- This document records the pre-publication local checks; new remote results are recorded in PR #5 and the final delivery report after the pushed head completes CI.
- No full production mode/save browser suite, visual suite, Firefox/WebKit, physical-device, sound/game-feel or long-session performance acceptance was rerun. No manual full playthrough.
- Runtime acyclicity does not imply strict type/composition-layer isolation. Keep boundary rules and type checking; do not erase all type edges from architecture analysis.
