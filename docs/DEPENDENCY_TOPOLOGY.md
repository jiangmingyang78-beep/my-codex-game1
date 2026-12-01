# Dependency Topology & Guardrails Summary (Post-P1a)

Updated after P1a on baseline commit `5124fd9` (`depcruise` cruised 455 modules / 1,672 dependencies; Biome checked 438 files).

## 1. `dependency-cruiser` Guardrails (`.dependency-cruiser.cjs`)

Configured with `parser: "swc"` + `tsPreCompilationDeps: false` + `tsConfig: src/frontend/tsconfig.json`.

- **`error` (Blocking)**:
  - `no-core-or-systems-to-engine`: `core/` and `systems/` must not import `phaser`, `react`, `react-dom`, `components/`, or `survival/`.
  - `no-core-or-systems-to-game`: `core/` and `systems/` must not import `game/` (**0 exemptions** — `systems/survival.ts -> game/dev/devTools.ts` severed in P1a).
  - `no-systems-to-core-barrel-or-commands`: `systems/` must not import `core/index.ts` or `core/commands.ts` (added in P1a).
- **`warn` (Tracked Technical Debt — Baseline: 0 errors, 60 warnings, down from 98)**:
  - `warn-vfx-or-entities-to-game`: **3** (`vfx/particles.js -> game/renderDepth.ts`, `vfx/particles.js -> game/dev/renderMetrics.ts`, `entities/EnemyEntity.ts -> game/renderDepth.ts`)
  - `warn-circular-runtime`: **57** cycle paths (down from **94** in P0b, **-39.4%**).

### Remaining Top 3 Circular Hub Files (out of 57 `warn-circular-runtime` paths)

| Rank | File | Cycles Involved | Primary Cycle Mechanism |
| :---: | :--- | :---: | :--- |
| 1 (tie) | `src/frontend/src/systems/world/runElements.ts` | 19 / 57 | Cross-coupled with `survival.ts`, `regionEffects.ts`, `inventory.ts`, `loot.ts`, `runContext.ts` |
| 1 (tie) | `src/frontend/src/systems/world/regionEffects.ts` | 19 / 57 | Cross-coupled with `runElements.ts`, `movement.ts`, `runLight.ts`, `EnemyManager.ts` |
| 3 | `src/frontend/src/systems/EnemyManager.ts` | 18 / 57 | Cross-coupled with `survival.ts`, `riposte.ts`, `riposteElements.ts`, `runContext.ts` |

## 2. P1a Node-Safety Decoupling Summary

- `core/devFlags.ts`: Holds `godModeByState` / `isDevGodMode` / `toggleDevGodMode` in pure TS (`systems/survival.ts` no longer imports `game/dev/devTools.ts`).
- `systems/survival/weatherRenderer.ts`: Pure `snowGust` math only; Canvas 2D `createWeatherRenderer` moved to `game/atmosphere/weatherRenderer.ts`.
- `systems/survivalTuning.ts`: Pure tuning & presets only; `window` + `import.meta.hot` `loadWorldTuning` moved to `game/dev/worldTuningHotReload.ts`.
- `systems/world/darkness.ts`: Switched `import type { BalanceData }` from `@/core` barrel to `@/core/dataTypes`.
