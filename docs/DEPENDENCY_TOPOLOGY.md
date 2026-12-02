# Dependency Topology & Guardrails Summary (Post-P2a)

Baseline: P1b commit `68df9f3baf1ab4739978a9a9fe7a0ede7f05d163`. Scope: rendering contracts, enemy orchestration/damage boundaries, readonly world queries, and optional riposte strike extraction.

## Guardrails

Parser and graph settings are unchanged: `swc`, `tsPreCompilationDeps: false`, `src/frontend/tsconfig.json`.

| Rule | Severity | P2a violations |
| --- | --- | ---: |
| `no-core-or-systems-to-engine` | error | 0 |
| `no-core-or-systems-to-game` | error | 0 |
| `no-systems-to-core-barrel-or-commands` | error | 0 |
| `no-vfx-or-entities-to-game` | **error** (upgraded from warn) | **0** |
| `warn-circular-runtime` | warn | **38** |

## Measured change

| Metric | P1b measured baseline | P2a |
| --- | ---: | ---: |
| Errors | 0 | 0 |
| `vfx/entities -> game` violations | 3 | **0** |
| Circular warnings | **61** | **38** |
| All warnings | 64 | **38** |
| Modules / dependencies | 458 / 1,678 | 466 / 1,717 |

The previous handoff quoted 59 circular warnings and 62 total warnings. Rerunning the committed P1b tree before any source edit produced 61 and 64. The new result is 38 either way: 23 fewer than measured, or 21 fewer than the historical quote. No parser setting, circular rule, or exclusion was relaxed. These are warning paths, not disjoint strongly connected components; SWC's graph also includes type-related edges.

## P2a boundaries

- `vfx/renderDepth.ts` owns unchanged depth constants/math; `vfx/renderMetrics.ts` owns the single metrics object. Existing game paths forward the exports so the locked rendering layer needs no edit.
- `EnemyManager.ts`: ordered update loop. `combat/enemyUpdateContext.ts`: one update's crowd snapshot, active target, movement closures and lazy hooks. `enemyThreats.ts`: visibility, attacks/projectiles. `enemyDamage.ts`: hits. Spawning implementations in `enemySpawn.ts` are unchanged.
- `world/runTerrain.ts` owns `baseIceAt`, `runTerrain`, and the original per-run WeakMap. Context, loot and barrels query it without importing environment advancement.
- `world/regionModifiers.ts` owns readonly region evaluation. Movement and torch fuel no longer import gale movement/barrel detonation. Lantern checks read the same `inventory[id] ?? 0` values as the previous `countOf` helper, without importing inventory actions.
- `regionEffects.ts` calls `enemyDamage.ts` directly. `runElements -> regionEffects` and `regionEffects -> EnemyManager` are no longer reachable in the graph. `EnemyManager` and `regionEffects` appear in **0** circular paths (previously 18/19); `runElements` remains in 5 other paths (previously 20).
- `riposteStrike.ts` owns lunge/counter/strike completion; `riposte.ts` retains its exports and `riposteState.ts` remains the single WeakMap owner.

## Remaining Top 3 circular hubs

Ranked by distinct reported cycle paths; a file counts once per path.

| Hub | Paths / 38 | Representative remaining cycle |
| --- | ---: | --- |
| `core/types.ts` | **15** | `types -> buffs -> types`; also `types -> elementGrid/torchStance -> types` |
| `systems/buffs.ts` | **13** | `buffs -> gameData -> dataTypes -> buffs` |
| `core/gameData.ts` | **13** | `gameData -> dataValidator -> gameData` |

Recorded for a separately authorized future task. P2a leaves `GameScene.ts`, `save.ts`, `CombatMotionVfxLayer.ts`, timestep behavior, JSON balance and save formats unchanged.

## Verification evidence

- `typecheck`, `fix`, `check` (447 files), `depcruise`, 374 unit tests and production build passed.
- Deterministic pre/post replay matched 52 scenarios / 18,801 serialized state/event snapshots.
- `knip` returns 1 for existing debt: 70 unused exports, 45 unused exported types, 3 unlisted dependencies, 2 unlisted binaries, 4 unresolved tool imports. No unused files/packages; no suppression added.
- Full command/browser results and file counts: `AI_HANDOFF.md`; compact baton: `HANDOFF.md`. Raw graphs/replay under `.cache/p2a/` are local verification artifacts.
