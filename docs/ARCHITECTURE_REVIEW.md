# Emberwood: Last Torch — Architecture v1 Review

Reviewed 2026-12-02 for `refactor/architecture-v1` → `main`. Source paths below are relative to `src/frontend/src/`; tooling/document paths are relative to the repository root.

## Scope and baseline

- Intake HEAD: `b8588d7` (Task 1). Tasks 2–5 were implemented but uncommitted on `codex/winter-feedback-and-optimizations`; the existing target branch pointed to the same HEAD. Closeout preserves those changes on `refactor/architecture-v1`.
- Local `main`: `2dee553`; fetched `origin/main`: `54471af`. Local main is 16 commits ahead of remote main. Intake `git diff main...HEAD --stat`: 147 files, +5,349 / −596, excluding uncommitted tasks. `git log main..HEAD --oneline` lists `25e772f`, `bda26a7`, `2001b42`, `b8588d7` (oldest first).
- GitHub compares against remote main, so the PR also contains the 16 earlier local-main commits: Survival modularization, winter batches, dependency boundaries and CI. Its scope exceeds Tasks 1–5. No main ref is rewritten.
- Phaser remains 3.90.0 inside the React frontend. Gameplay is entirely client-side; persistence uses localStorage through storage interfaces. Tasks 1–5 introduce no runtime dependency or lockfile change.

## Completed Tasks 1–5

| Task / module | Current responsibility and boundary |
| --- | --- |
| 1 — Preset data | New `data/combatFeelPresets.json` and `data/atmospherePresets.json` own hitstop, shake, input buffers, telegraph styles, flame colors, flicker, slash, ghost, footprint and vignette tuning. Typed exports stay in `game/feedback/combatFeelPresets.ts` and `game/atmosphere/atmospherePresets.ts`. Depths still come from `game/renderDepth.ts`. |
| 2 — Special enemies | `entities/adventureSpecialEnemies.ts` retains pure behavior hooks and special-ID lookup, without Phaser drawing callbacks. `game/world/specialEnemyOverlays.ts` owns shield/light-phase drawing using the same behavior ID and unlock predicate. `game/world/EntityViews.ts` selects the callback; `entities/EnemyEntity.ts` accepts an optional `SpecialOverlayRenderer` in `sync`, retaining graphics creation, visibility, fade and disposal. |
| 3 — Shared constants | Import-free `core/combatConstants.ts` owns boss/tension phases and boon weights, sources, offer size, base modifiers and modifier keys. `core/schemas/emberBoons.ts` and `core/snapshotReaders.ts` read constants directly. `systems/combat/bossFsm.ts`, `emberBoons.ts` and `tensionDirector.ts` retain compatibility exports. Type-only rule imports remain. |
| 4 — View rigs | `game/scenes/GameSceneView.ts` assembles the view and preserves frame order. `AtmosphereRig.ts` owns torchlight, optional Light2D player torch, stance pulse, footprints and Adventure lightning. `CombatPresentationRig.ts` owns telegraphs, motion/ice effects, combat feedback and JuiceBus construction. |
| 5 — Mode strategy | `game/session/runModeAdapter.ts` defines `IRunModeAdapter`, `StartMode` and `createRunModeAdapter`. Adventure save/load/revision ownership lives in `adventureModeAdapter.ts`; Eternal preparation, director, HUD and record hooks live in `eternalModeAdapter.ts`. `RunSession.ts` retains shared stepping, progression, event settlement and public methods. |

## GameSceneView composition and lifecycle

```text
GameScene → GameSceneView
             ├─ AtmosphereRig → torch / footprints / weather presentation
             ├─ CombatPresentationRig → telegraphs / feedback / motion / ice
             ├─ Scenery + EntityViews → world and actors
             └─ InputController + camera + DEV-only studies
```

- Creation stays staged: player torch → scenery/entities → telegraph → torch effects → motion/ice → weather → combat feel → studies → juice/input/camera. Resources register cleanup immediately through the existing `onCleanup`, including partially completed construction.
- Render order stays entities → torchlight → riposte/dash → footprints → telegraphs → pulse/ice → lightning → HUD overlays → scenery → player torch → DEV study → prompt.
- Scene-facing `combatFeel`, `juice`, `combatMotion`, `torchStancePulse` and `iceImpacts` properties remain available. Rigs do not own combat formulas or simulation timers. Studies remain guarded by `import.meta.env.DEV`; reduced-motion and mode conditions are preserved. Existing `vfx/` public interfaces are unchanged.

## IRunModeAdapter contracts

| Hook | Owner / behavior |
| --- | --- |
| `isEternal`, `prepare(storage, newRunSavedAt?, difficultyContractIds?)` | Required strategy entry points; returns base systems, run config and optional snapshot/notice. A fresh Adventure adapter captures its own successful save revision. |
| `initialize`, `afterStep`, `patchHud` | Optional Eternal initialization, director and HUD hooks at the same shared lifecycle points. |
| `recordResult(meta, state)` | Optional Eternal best-record settlement against current session meta. Shared progression is neither reloaded nor suppressed. |
| `save(storage, state, sys)`, `clearSave(storage)` | Adventure-only operations using existing `withRunSaveLock`. Eternal never accesses the Adventure slot. |

`RunSession.settle` applies shared progression, records results, persists changed meta, then clears an ended Adventure save. `StartMode` remains re-exported from `RunSession.ts`. `beginRun` / `takePendingRun`, shared unlocks, save formats and Eternal runtime WeakMap conventions stay stable. These extractions require no playtest save-generation bump.

## Current dependency boundaries

Intended direction: `game → core/systems → data`. Actual `core/run.ts` and `core/systems.ts` still assemble rule systems; the runtime is not strictly layered or cycle-free.

| Layer | Responsibility / restriction |
| --- | --- |
| `data/`, `core/schemas/` | JSON configuration, validation and references. New items/recipes/enemies/regions extend tables. Both preset JSONs receive syntax validation; the combat wrapper also checks its timer-mode enum. Comprehensive preset schemas remain open. |
| `core/`, `systems/` | Simulation, commands, snapshots and rules with seeded RNG and injectable storage. No Phaser, React, `game/`, UI or legacy `survival/` imports. Systems use core submodules rather than the core barrel or commands. Existing `core/storage.ts` probes browser storage; simulation does not own DOM lifecycle. |
| `entities/` | Mixed legacy directory: Phaser views coexist with the pure special-enemy registry. Rule consumers target the pure registry, not `EnemyEntity.ts`. Neither entities nor VFX may import upward into game. |
| `game/` | Phaser scenes, rigs, input, React UI, sessions and presentation. Browser visibility/BFCache/WebGL lifecycle lives in `game/runtime/`; formulas stay in systems. |
| `survival/` | Existing browser-facing Survival runtime and adapters into shared pure systems, not an allowed dependency of core/systems. |

`.dependency-cruiser.cjs` enforces the four hard import restrictions and reports runtime cycles as warnings. `scripts/depcruise-budget.json` caps warnings at 38; its checker also prevents increasing the ceiling against a base ref. Task 3 removes constant-related edges but does not remove every runtime cycle.

The old review's claim of no core/systems runtime cycles, root-level `src/data` / `src/vfx` paths, initial MVP map/atlas limitations and MVP-era file-size claims are superseded by the current paths, graph and checks here.

## Cumulative functionality carried by the PR

- Survival modularization/winter batches preserve simulation and presentation ownership: terrain/normal atlases, snow coverage, rain impacts, footprints, cottage/lamp/route art, telegraphs, ice impact events, wet mud, fog and projectile cues remain in their respective owners. Bounded static-terrain caching invalidates on world identity, resource removal and camera tile changes; wet mud bypasses it.
- Fixed-loot persistence, encounter ambush restoration, world/RNG state and separate Adventure/meta slots retain core validation/migration ownership. Presentation changes do not redefine save schemas.
- Eternal loadout focus remains in `game/ui/useLoadoutKeyboard.ts`, with gameplay blocking in `InputController`. Adapters preserve existing gameplay timing and focus contracts.
- Dual-device Phase 1 adds visibility/BFCache/WebGL recovery, audio lifecycle handling and exceptional-frame clamps (Phaser 50 ms, Survival 35 ms), without changing ordinary combat formulas. Details: [DUAL_DEVICE_PHASE1.md](DUAL_DEVICE_PHASE1.md).
- Optimization decisions/differential evidence: [OPTIMIZATION_161_200_REVIEW.md](OPTIMIZATION_161_200_REVIEW.md). Gameplay checklist: [MVP_CHECKLIST.md](MVP_CHECKLIST.md). Those documents contain historical results, not fresh closeout measurements.

## Closeout verification

### Required gates

The eight-command sequence below passed continuously on 2026-12-02: typecheck, Biome, data, hygiene, Knip, 387/387 unit tests, build and 1/1 headless smoke. `pnpm fix` passed with no edits. Data validation covered 20 game tables, the Survival override and 18 auxiliary JSONs. Hygiene reported 447 files, 22 tracked oversized files, zero escape hatches and 14 empty catches within the existing ratchet. Knip exited 0 with one nonblocking redundant-entry hint for `tests/run-ldtk-test.mjs`.

The initial restricted-environment smoke timed out while waiting for runtime/FPS state; its trace is retained in the ignored closeout cache. The identical test then passed with full browser permissions, followed by the entire ordered sequence passing. No code, timeout or assertion was changed to obtain the pass. Reproduction and standalone source excerpts: [AI_HANDOFF.md](AI_HANDOFF.md).

Required sequence: `pnpm typecheck && pnpm check && pnpm validate:data && pnpm check:hygiene && pnpm knip && pnpm test && pnpm build && pnpm test:smoke`. Repository policy also requires Dependency Cruiser and `pnpm fix`; bundle/production checks are separate. `test:smoke` selects one hook-enabled development test, `headless-hook.smoke.spec.ts`, not the complete production/visual suite.

Unchanged bundle ceilings: total gzip ≤ 2,148,352 B; largest JS gzip ≤ 315,392 B. Measurement covers `dist/assets` at gzip level 9 and excludes `public/`. No dependency, hygiene or bundle ceiling may be increased for closeout.

### Dependency and package checks

`pnpm depcruise` and `pnpm depcruise:budget origin/main` passed: 0 errors, 38/38 warnings, 507 modules and 1,836 dependencies. Tasks 1–5 do not alter manifests or lockfile. Across the wider remote-main PR, prior template cleanup reduces frontend direct runtime dependencies from 59 to 5 (no additions or retained version changes) and frontend dev dependencies from 17 to 14. Root dev tooling adds `@swc/core`, `dependency-cruiser` and `knip`, removing two unused entries. These are cumulative changes, not new closeout dependency updates.

### Bundle and production checks

`pnpm check:bundle origin/main` passed: 2,147,864 B total gzip and 315,223 B largest JS (`vendor-phaser-H6HcJdkB.js`). `pnpm check:production` confirmed both production entry points and absence of test hooks. Budgets are unchanged.

### Targeted browser regression

Production Chromium passed 5/5 existing cases: Eternal HUD, Eternal end/restart keyboard loadout, simultaneous gameplay saves, checkpoint replacement consent and manual save feedback. The hook-enabled development Rig suite passed 3/3: snow footprint accumulation/fade, Old Mill lamp grounding and winding-up snow-weasel outline. Its first invocation omitted `VITE_EXPOSE_TEST_HOOKS=true` and was stopped after waiting for unavailable hooks; the corrected invocation passed without source changes.

### GitHub CI runner compatibility

PR #5 was created after source commit `6dcf522` and documentation commit `5f9dff9`. The first push/PR CI runs passed static checks, unit tests, build and budgets, then failed installing Chromium: `ubuntu-latest` selected Ubuntu 26.04, which pinned Playwright 1.58.2 does not support. `.github/workflows/check.yml` and `ci-e2e.yml` now pin `ubuntu-24.04`, matching Playwright's installed platform/dependency tables and the existing diagnostics workflow. No dependency version or gate is relaxed. Local YAML parsing checks both browser-install jobs use the supported runner; remote execution results are recorded in the PR.

## Phase 2 backlog

1. Inventory remaining runtime cycles, separate rule composition from snapshot/data validation and remove edges incrementally before promoting the circular rule to an error. Preserve the warning ratchet.
2. Split oversized `game/world/EntityViews.ts` and `core/snapshotReaders.ts` by responsibility before adding features. Resolve mixed rule/view ownership in `entities/` without reverse imports.
3. Add comprehensive schemas for both presentation preset tables, retaining values, exports and centralized render depths.
4. Turn useful local `.cache/task2-overlays` through `.cache/task5-adapters` parity probes into portable checked-in regressions; local baseline caches are not CI guarantees.
5. Maintain CI and extend Firefox/WebKit and physical desktop/mobile lifecycle tests; review sound balance, collisions/coordinates/game feel and long-session CPU/GPU/heap behavior. Headless software rendering does not certify hardware performance.
