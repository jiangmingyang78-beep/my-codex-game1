# Task: Architecture v1 closeout and final PR

## Baseline, uncommitted changes, reproduction and acceptance

- Task: audit Tasks 1–5, synchronize architecture documents, run final gates and open `refactor/architecture-v1` → `main`.
- Intake baseline: `b8588d7` (Task 1 committed), initially on `codex/winter-feedback-and-optimizations`. Existing target branch pointed to the same commit. Tasks 2–5 and handoff edits were uncommitted; they are preserved and included in closeout.
- Source extractions are now committed as `6dcf522`; architecture review and both handoff documents are committed separately during closeout. No game source was rewritten by the closing checks.
- Documentation sync: `5f9dff9`; final PR: https://github.com/jiangmingyang78-beep/my-codex-game1/pull/5. Its initial CI exposed unsupported Ubuntu 26.04 browser installation; closeout additionally pins the two browser-install workflows to Ubuntu 24.04 without updating Playwright or relaxing gates.
- Intake changed sources: `core/schemas/emberBoons.ts`, `core/snapshotReaders.ts`, both enemy modules, `GameSceneView.ts`, `RunSession.ts`, `EntityViews.ts`, three combat modules and `tests/e2e/snow-trails-lamp.visual.spec.ts`. New files: `core/combatConstants.ts`, both rigs, the three adapter modules and `game/world/specialEnemyOverlays.ts`. Four preset files appeared modified from line endings without a content diff.
- Local main `2dee553` is 16 commits ahead of fetched remote main `54471af`. `main..b8588d7` contains four commits: guards (`25e772f`), winter/optimization integration (`bda26a7`), dual-device Phase 1 (`2001b42`) and JSON presets (`b8588d7`). Intake local-main diff: 147 files / +5,349 / −596. GitHub's PR includes the earlier 16 commits too; do not confuse its wider scope with source replacement.
- Source paths below are relative to `src/frontend/src/` unless rooted at repository level.

Reproduce from repository root (PowerShell can use `pnpm.cmd`):

```text
git diff main...HEAD --stat
git log main..HEAD --oneline
pnpm typecheck && pnpm check && pnpm validate:data && pnpm check:hygiene && pnpm knip && pnpm test && pnpm build && pnpm test:smoke
pnpm depcruise
pnpm depcruise:budget origin/main
pnpm check:bundle origin/main
pnpm check:production
```

Acceptance: all required checks pass without raising ceilings; JSON owns tuning; rules do not depend on Phaser overlays; validation constants do not import runtime combat implementations; rigs preserve creation/render/cleanup order; adapters preserve New/Continue, revision locking, Eternal HUD/records and shared settlement. Phaser 3.90.0, client-only gameplay, save formats and VFX interfaces remain stable. Commit documentation in English, push the target branch and create a PR with module summaries, checks and Phase 2 tasks.

## Implemented architecture

1. **Data:** new `data/combatFeelPresets.json` and `data/atmospherePresets.json` own tuning. Typed wrappers stay in `game/feedback/combatFeelPresets.ts` and `game/atmosphere/atmospherePresets.ts`; depths come from `game/renderDepth.ts`. The data gate parses auxiliary JSON; full preset schemas remain Phase 2 work.
2. **Enemies:** `entities/adventureSpecialEnemies.ts` has pure behavior hooks/IDs. `game/world/specialEnemyOverlays.ts` selects drawing by the same rule ID/unlock predicate. `EntityViews` supplies an optional `SpecialOverlayRenderer` to `EnemyEntity.sync`, which retains graphics lifecycle/fade/visibility ownership. The wider entities directory still contains Phaser views.
3. **Constants:** import-free `core/combatConstants.ts` holds boss/tension phases and boon sources/weights/offer size/base modifiers/keys. Schema/snapshot readers import it directly; existing combat-module exports stay compatible. Type-only imports remain; other runtime cycles are still tracked.
4. **Rigs:** `game/scenes/GameSceneView.ts` coordinates `AtmosphereRig.ts`, `CombatPresentationRig.ts`, scenery/entities, input and camera. Atmosphere owns torchlight/player torch, pulse, footprints and lightning. Combat owns telegraphs, combat feel/JuiceBus construction, motion and ice impacts. Cleanup registers immediately through `onCleanup`; scene-facing properties and staged order are preserved. DEV studies and mode/reduced-motion conditions remain intact.
5. **Strategies:** `game/session/runModeAdapter.ts` defines `IRunModeAdapter`, `StartMode` and its factory. Required hooks: `isEternal`, `prepare`; optional: `initialize`, `afterStep`, `patchHud`, `recordResult`, `save`, `clearSave`. Each `adventureModeAdapter.ts` instance owns a save-revision closure and uses `withRunSaveLock`. `eternalModeAdapter.ts` supplies systems/init/director/HUD/records with no Adventure slot operations. `RunSession` retains shared settlement and its public API, including the `StartMode` re-export.

Intended direction: `game → core/systems → data`. Actual `core/run.ts` / `core/systems.ts` still assemble rules; do not claim strict cycle-free layering. `.dependency-cruiser.cjs` forbids core/systems imports of engines/UI/legacy Survival/game, systems imports of the core barrel/commands, and entities/VFX imports of game. Runtime-cycle ceiling: 38 warnings. Existing `core/storage.ts` probes storage; lifecycle belongs in `game/runtime/`. Rules use seeded RNG and injectable storage. No incompatible save change requires a generation bump.

The PR also carries prior Survival modularization, winter content, render optimizations and dual-device lifecycle/CI. Repository references: `docs/ARCHITECTURE_REVIEW.md`, `docs/DUAL_DEVICE_PHASE1.md`, `docs/OPTIMIZATION_161_200_REVIEW.md`, `docs/MVP_CHECKLIST.md`.

## Relevant source excerpts / minimal change map

```ts
// game/session/runModeAdapter.ts
export type StartMode = "new" | "continue" | "eternal";
// Only Adventure implements slot save/clear operations.

// RunSession.settle: preserve shared progression and result-before-clear order.
const result = ended
  ? this.adapter.recordResult?.(this.meta, this.state)
  : undefined;
if (result) this.eternalRecord = result.record;
if (changed || result?.changed) saveMeta(this.storage, this.meta);
// Only after that, if ended: this.adapter.clearSave?.(this.storage).
```

Do not reload meta at Eternal finish or suppress shared progression writes during Eternal play. Preserve `beginRun` / `takePendingRun`, existing Eternal runtime WeakMaps, revision locking and VFX signatures. Render order: entities → torchlight → riposte/dash → footprints → telegraphs → pulse/ice → lightning → HUD overlays → scenery → player torch → DEV study → prompt.

## Tests performed and results

### Required gates

The complete requested eight-command sequence passed continuously on 2026-12-02: typecheck, Biome, data, hygiene, Knip, 387/387 unit tests, build and 1/1 headless smoke. `pnpm fix` made no edits. Data: 20 game tables + Survival override + 18 auxiliary JSONs. Hygiene: 447 files / 22 tracked oversized / zero escape hatches / 14 empty catches within ratchet. Knip has one nonblocking redundant-entry hint for `tests/run-ldtk-test.mjs`.

Initial restricted-environment smoke timed out waiting for runtime/FPS state. The unchanged test passed with full browser permissions, then the complete ordered sequence passed. No timeout, assertion or source was changed. Logs and the first trace are in ignored `.cache/architecture-closeout/`; they are local artifacts, not checked-in tests.

### Dependency and package checks

Dependency Cruiser and its `origin/main` budget check: 0 errors, 38/38 warnings; 507 modules / 1,836 dependencies. No ceilings raised. Tasks 1–5 change no manifests/lockfile; the wider PR includes earlier template cleanup (frontend direct runtime dependencies 59 → 5, no additions or retained version changes; frontend dev dependencies 17 → 14) and new root dev tooling (`@swc/core`, `dependency-cruiser`, `knip`, removing two unused entries).

### Bundle and production checks

Bundle check against `origin/main`: 2,147,864 B total gzip / 315,223 B largest JS, within unchanged 2,148,352 B / 315,392 B ceilings. Assets only, gzip level 9, public files excluded. Production check confirms `index.html`, `survival.html` and no test hooks.

### Targeted browser regression

Production Chromium 5/5: Eternal HUD, Eternal end/restart keyboard loadout, simultaneous gameplay saves, checkpoint replacement consent and manual save feedback. Hook-enabled development visuals 3/3: footprint accumulation/fade, grounded Old Mill lamp and winding-up snow-weasel outline. An initial visual invocation omitted the hook variable and was stopped; corrected configuration passed without source edits. Earlier 334 scene parity traces remain historical evidence; local cache probes were not rerun for closeout.

Browser reproduction uses local Chrome via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe`. Production: `pnpm exec playwright test eternal-hud.smoke.spec.ts eternal-loadout-keyboard.smoke.spec.ts save-feedback.smoke.spec.ts portable-save.smoke.spec.ts --grep 'Eternal HUD|Ending and restarting|checkpoints require|Manual save|simultaneous gameplay saves'`. Visual: set `E2E_TARGET=snow-night` and `VITE_EXPOSE_TEST_HOOKS=true`, then run `pnpm exec playwright test snow-trails-lamp.visual.spec.ts`. Unset both variables before production builds/tests.

### GitHub CI compatibility fix

Initial push run `46853400288` and PR run `46853415546` passed static/unit/build/budget gates but failed at Chromium installation because `ubuntu-latest` resolved to unsupported Ubuntu 26.04. Set `runs-on: ubuntu-24.04` in `.github/workflows/check.yml` and `.github/workflows/ci-e2e.yml`, consistent with the installed Playwright 1.58.2 platform/dependency tables and existing `.github/workflows/ci.yml`. YAML structure and browser-job runner selection are validated locally; final remote results appear on PR #5. The dependency-report job already passed.

## Still to verify / Phase 2

- Remaining runtime cycles; oversized `EntityViews.ts` / `snapshotReaders.ts`; mixed entities rule/view ownership; full preset schemas.
- Local `.cache/task2-overlays` through `.cache/task5-adapters` parity probes need portable checked-in coverage.
- Remote CI results are recorded on PR #5. Firefox/WebKit, physical desktop/mobile lifecycle, sound balance, collisions/game feel and long-session CPU/GPU/heap checks remain independent work. `test:smoke` runs one hook-enabled development smoke, not the full production or visual suite.
