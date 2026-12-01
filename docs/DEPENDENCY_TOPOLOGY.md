# Dependency Topology & Guardrails Summary (Post-P0b Baseline)

Updated after P0b cleanup on baseline commit `c72eb9e` (`depcruise` cruised 452 modules / 1,667 dependencies; Biome checked 435 files).

## 1. Cross-Directory Dependency Matrix (Observed Static Audit)

| Source Layer | Target Layer | Edges (Runtime / Type) | Status |
| :--- | :--- | :---: | :--- |
| `game/` | `systems/`, `core/`, `vfx/`, `shared/`, `entities/` | 129 / 43 | Allowed (`game -> core/systems`) |
| `systems/` | `core/`, `entities/`, `shared/` | 53 / 69 | Allowed (except runtime cycle) |
| `core/` | `systems/`, `entities/`, `shared/` | 46 / 7 | Legacy bidirectional coupling (P1/P2) |
| `systems/survival.ts` | `game/dev/devTools.ts` | 1 / 0 | **Debt**: upward `systems -> game` (`warn`) |
| `vfx/particles.js`, `entities/EnemyEntity.ts` | `game/renderDepth.ts`, `game/dev/renderMetrics.ts` | 3 / 0 | **Debt**: upward `vfx/entities -> game` (`warn`) |
| `survival/` (116 `.js` files) | `systems/`, `game/`, `shared/`, `core/`, `vfx/` | 179 / 0 | Legacy entry (`survival.html`), P2 split |

## 2. `dependency-cruiser` Guardrails (`.dependency-cruiser.cjs`)

Configured with `parser: "swc"` + `tsPreCompilationDeps: false` + `tsConfig: src/frontend/tsconfig.json`.

- **`error` (Blocking)**:
  - `no-core-or-systems-to-engine`: `core/` and `systems/` must not import `phaser`, `react`, `react-dom`, `components/`, or `survival/`.
  - `no-core-or-systems-to-game`: `core/` and `systems/` must not import `game/` (only `systems/survival.ts` is temporarily exempted).
- **`warn` (Tracked Technical Debt — Baseline: 0 errors, 98 warnings)**:
  - `warn-legacy-survival-to-game`: **1** (`systems/survival.ts -> game/dev/devTools.ts`)
  - `warn-vfx-or-entities-to-game`: **3** (`vfx/particles.js -> game/renderDepth.ts`, `vfx/particles.js -> game/dev/renderMetrics.ts`, `entities/EnemyEntity.ts -> game/renderDepth.ts`)
  - `warn-circular-runtime`: **94** cycle paths.

### Top 3 Circular Hub Files (out of 94 `warn-circular-runtime` paths)

| Rank | File | Cycles Involved | Primary Cycle Mechanism |
| :---: | :--- | :---: | :--- |
| 1 | `src/frontend/src/systems/world/runElements.ts` | 61 / 94 | Cross-coupled with `survival.ts`, `regionEffects.ts`, `inventory.ts`, `loot.ts`, `runContext.ts` |
| 2 | `src/frontend/src/systems/world/runLight.ts` | 55 / 94 | Cross-coupled with `darkness.ts -> core/index.ts -> core/commands.ts -> systems/*` and `spawnPopulation.ts` |
| 3 (tie) | `src/frontend/src/core/index.ts` | 50 / 94 | Barrel file (`core/index.ts`) re-exports `commands.ts` while `systems/*` (e.g., `darkness.ts`) import from `@/core` |
| 3 (tie) | `src/frontend/src/systems/combat/spawnPopulation.ts` | 50 / 94 | Links `loot.ts` / `EnemyManager.ts` / `runLight.ts` back into combat/world loops |

## 3. `knip` Dead-Code Baseline (`pnpm knip` after P0b)

- **Deleted in P0b**: 53 unreachable template files (6,248 lines: 46 shadcn UI, `InternetIdentity.tsx`, `use-mobile.tsx`, `lib/utils.ts`, `backend.ts`, `backend.d.ts`, `declarations/*`), 54 unused `dependencies`, 5 unused `devDependencies`.
- **Preserved 4 standalone test scripts**: `tests/lighting-stress.mjs` & `tests/run-ldtk-test.mjs` added to `knip.json` `entry`; `tests/e2e/reload-returns-to-title.e2e.ts` & `tests/e2e/start-new-game.e2e.ts` added to `ignore`.
- **Remaining `knip` counts**: **0** unused files, **0** unused dependencies, **0** unused devDependencies; **71** unused exports & **42** unused exported types (conservatively preserved), **3** unlisted `vite` script deps, **2** unlisted binaries, **4** browser-URL imports in `tools/map-viewer/verifyKeyboard.browser.js`.

## 4. Next Steps (P1)

1. Break `systems/survival.ts -> game/dev/devTools.ts` and remove its `pathNot` exemption.
2. Break the `systems/world/darkness.ts -> @/core` (`core/index.ts`) barrel import to cut a large share of the 94 runtime cycles at low risk.
3. Split `systems/combat/riposte.ts` (638 lines), isolate `weatherRenderer.ts` / `survivalTuning.ts` browser APIs, and add `VITE_EXPOSE_TEST_HOOKS` smoke spec.
