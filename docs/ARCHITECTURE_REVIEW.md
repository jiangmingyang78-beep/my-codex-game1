# Emberwood: Last Torch — Architecture v1 Review

Reviewed 2026-12-02 for `refactor/architecture-v1` → `main`. Source paths below are relative to `src/frontend/src/`; tooling/document paths are relative to the repository root.

## R4 性能优化合并复审

- Forest Edge 地图直接使用 Canvas 2D 绘制会话快照。动画和指针处理在视图层，移动仍调用原有会话命令，地图存档继续使用原格式。
- Adventure 在触屏进入对局时加载 Phaser。桌面仍在菜单后台启动全景，静态 Canvas 贴图直接注册为只读纹理，地形仍按现有生成器分帧烘焙。敌人首次创建视图时注册贴图，有编辑和刷新需求的画布继续使用 Phaser CanvasTexture。
- Survival 世界选择器先列出存在的本地存档，选定后复用原编解码器恢复。目标损坏时当前世界保持打开。触屏软件渲染沿用 LightGrid，桌面默认保有 Light2D。研发可用 `?renderer=webgl` 验证 Survival 的 Light2D 路径。
- ZIP 的固定回放证据来自 R3 基线。工作区继续采用已有的模拟、规则校验和热更新实现，黄金磁带仍用工作区原有的三个用例和 1,000 ms 预算。

## A5 合并复审

- `core/ecs/` 将模拟状态投影为 HUD Trait 快照，React 叶组件订阅对应 Trait，场景切换时释放当前 HUD 所有者。
- `core/schema/` 负责蓝图继承、跨表引用校验与 AI 编译。运行时、数据检查和开发热更新共用该入口。编译计划缓存于敌人表对应的 WeakMap，存档与命令带继续使用原有结构。
- `features/ink/sim/` 负责水墨规则和数据，`features/ink/view/` 负责渲染、输入接线和界面插槽。渲染合并保留分辨率分级和遮挡就绪判定。完整依赖检查覆盖 839 个模块且零违规。

## 神话装备与营地设施复审

| 位置 | 核查结果与改动 |
| --- | --- |
| `core/schemas/myth.ts` | 将设施数据校验拆到 `mythFacilities.ts`。原注册表入口与字段校验保留。 |
| `core/survivalCouplingSystem.ts`、`survival/survivalPressure.js` | 取暖与散热条件沿用原入口，携带物品的热交换和建筑热源分别提取。已知炉灶坐标复用热源描述，火祭坛也复用其灯光描述。 |
| `survival/CoverageDataLayer.js` | 覆盖层维护视窗和失效条件，`coverageInfluence.js` 负责将区域与连线画入同一张离屏画布。供奉、拆除和到期会使结界缓存失效。 |
| `survival/mythGearRuntime.js`、`survival/farmActionDispatch.js` | 浏览器拒绝存档时提示保留在当前标签页并可手动重试。 |
| `core/machineProcessing.ts`、`systems/myth/mythState.ts` | 备选祭品按完整一组扣料。无处出料时保存待领取圣灰。未供奉鸟居允许到期日为 0，旧档缺少神话节点时沿用空状态。 |

## 代码简化复核

- `systems/crafting.ts` 提供纯查询 `craftAvailability`，配方面板与命令共用营火等级、材料和成品容量判定。日志与目标共用事件进度，界面仍各自负责显示文案。
- `systems/combat/groundLoot.ts` 统一掉落编号和地面容量。概率、权重和随机数推进仍由冒险掉落和永恒补给各自负责。农场成熟阈值来自 Survival 数据表，动画和交互读取同一判定。
- Adventure 继续游戏接管本次读取新建的快照及难度契约。Survival 保存时捕获天气、植物、网格和钓鱼状态，遭遇记录在读、写各规范化一次。存档版本与现有迁移路径沿用，纯模拟层的依赖边界通过 Depcruise。

## Survival 照明与贴图检视台

- 独立 Survival 仍由 Canvas 绘制原有地形、角色动作和设施。WebGL 就绪后，`render/lighting/` 生成同帧法线层，并把漫反射与法线交给 Phaser Light2D。静态地形缓存同步复制对应的法线图块，Canvas 路径继续使用原来的 LightGrid 光照。
- 光照通道从现有火源、植物、昼夜与天气派生渲染参数，最多向 Phaser 提交八盏灯。矿物辉光只用于渲染，出生判定、墙体遮光和生存压力继续由模拟系统计算。WebGL 的材质高光仍使用径向灯光，视觉边界可与 Canvas 逐格遮光不同。
- F9 检视台在打开时加载，预览时钟、雨、雷暴、严寒及理智状态各自留在面板内。除非预览被请求，Adventure 的原有场景和 Survival 的正常入口都不会载入检视目录。

## 背包、合成与世界信息

- 查询在入口初始化时建立以物品和敌人 ID 为键的 `Map`。取出单个结果数组为均摊 `O(1)`，呈现结果列表随行数增长。配方、燃料、营地项目和供货订单直接读取维护中的表，Survival 战利品表同时供战斗与详情卡使用。
- Survival 的 `stock` 仍是库存数量的唯一来源。整理格只记录这些数量的分布，打开背包时将布局与实际库存对齐。箱内物品和设施运行参数是独立的世界状态，按世界格和稳定物品 ID 存档。丢失旧存档新增字段时，用当前建筑和空布局恢复。
- 合成容量、拆堆、箱内转移和功能设施推进在引擎无关的系统中结算。详情卡读取同一套生长、耐久与掉落规则，放置范围由对应设施表给出。Phaser 使用一个 Graphics，Canvas Survival 使用一张可复用的离屏画布。光源、设施状态、放置格或缓存视窗范围改变时才重新生成网格。
- Survival 的批量合成和出箱遵守背包格数与堆叠上限，采集沿用旧的补给计数规则。因此既有存档或采集形成的溢出可呈现在整理区，并可通过使用或入箱释放容量。既有静态建筑显示完好状态，有耐久参数的功能设施显示实时数值。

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

Intended direction: `game → core/systems → data`. `core/run.ts` and `core/systems.ts` still assemble rule systems, so layering is not strictly isolated. After the follow-up cycle cleanup, the runtime import graph is acyclic; erased TypeScript relationships still contain cycles.

| Layer | Responsibility / restriction |
| --- | --- |
| `data/`, `core/schemas/` | JSON configuration, validation and references. New items/recipes/enemies/regions extend tables. Both preset JSONs receive syntax validation; the combat wrapper also checks its timer-mode enum. Comprehensive preset schemas remain open. |
| `core/`, `systems/` | Simulation, commands, snapshots and rules with seeded RNG and injectable storage. No Phaser, React, `game/`, UI or legacy `survival/` imports. Systems use core submodules rather than the core barrel or commands. Existing `core/storage.ts` probes browser storage; simulation does not own DOM lifecycle. |
| `entities/` | Mixed legacy directory: Phaser views coexist with the pure special-enemy registry. Rule consumers target the pure registry, not `EnemyEntity.ts`. Neither entities nor VFX may import upward into game. |
| `game/` | Phaser scenes, rigs, input, React UI, sessions and presentation. Browser visibility/BFCache/WebGL lifecycle lives in `game/runtime/`; formulas stay in systems. |
| `survival/` | Existing browser-facing Survival runtime and adapters into shared pure systems, not an allowed dependency of core/systems. |

`.dependency-cruiser.cjs` enforces the four hard import restrictions, including type edges, and rejects runtime cycles as errors. The cycle rule excludes `type-only` and `type-import` edges throughout each cycle; runtime dynamic imports remain covered. Loading SWC is mandatory so the tool cannot silently fall back to an inaccurate TypeScript parser. `scripts/depcruise-budget.json` now caps warnings at zero and prevents increasing the ceiling against a base ref. Regression tests exercise static/dynamic cycles, type-only cycles, mixed edges and type-edge boundary violations.

The old review's claim of no core/systems runtime cycles, root-level `src/data` / `src/vfx` paths, initial MVP map/atlas limitations and MVP-era file-size claims are superseded by the current paths, graph and checks here.

## Cumulative functionality carried by the PR

- Survival modularization/winter batches preserve simulation and presentation ownership: terrain/normal atlases, snow coverage, rain impacts, footprints, cottage/lamp/route art, telegraphs, ice impact events, wet mud, fog and projectile cues remain in their respective owners. Bounded static-terrain caching invalidates on world identity, resource removal and camera tile changes; wet mud bypasses it.
- Fixed-loot persistence, encounter ambush restoration, world/RNG state and separate Adventure/meta slots retain core validation/migration ownership. Presentation changes do not redefine save schemas.
- Eternal loadout focus remains in `game/ui/useLoadoutKeyboard.ts`, with gameplay blocking in `InputController`. Adapters preserve existing gameplay timing and focus contracts.
- Dual-device Phase 1 adds visibility/BFCache/WebGL recovery, audio lifecycle handling and exceptional-frame clamps (Phaser 50 ms, Survival 35 ms), without changing ordinary combat formulas. Details: [DUAL_DEVICE_PHASE1.md](DUAL_DEVICE_PHASE1.md).
- Optimization decisions/differential evidence: [OPTIMIZATION_161_200_REVIEW.md](OPTIMIZATION_161_200_REVIEW.md). Gameplay checklist: [MVP_CHECKLIST.md](MVP_CHECKLIST.md). Those documents contain historical results, not fresh closeout measurements.

## Historical architecture v1 closeout verification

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

## Historical Task 6 archive merge verification (2026-12-02)

- Baseline `70800fc`; merged ten source files from `Emberwood-Task-6-Zero-Runtime-Cycles.zip` into the existing branch, preserving other workspace context files. This work is currently uncommitted.
- Enemy validation now lives in `core/enemyValidation.ts`; frozen IDs in `core/specialEnemyIds.ts` let validation avoid importing the behavior registry. LDtk set-piece conversion and encounter resolution now live in `core/ldtkSetPiece.ts` and `core/encounterResolve.ts`. Schema validation no longer loads the systems encounter catalog.
- Original validation, registry listing, encounter and LDtk adapter exports remain compatible. Explicit `@public` tags retain compatibility exports under Knip; no blanket exclusion or gate relaxation. Two new tests verify declared IDs resolve to behavior and callers cannot mutate the validation IDs through the legacy listing.
- Current gates pass: typecheck/fix/check, depcruise, data, hygiene, test, build and Knip; **389/389 unit tests**. Dependency checks report **0 errors, 33/38 warnings**, 511 modules / 1,842 dependencies. The 38-warning ceiling and circular rule remain unchanged.
- **The archive title does not establish zero runtime cycles.** Five configured warnings were removed; 33 circular warnings remain, including type relationships and runtime paths such as `movement.ts` ↔ `combat/riposte.ts`. Strict acyclicity remains backlog work.
- Bundle/production checks pass: 2,147,440 B total gzip, 315,223 B largest JS, both HTML entries present and no production test hooks. Existing local-Chrome headless Adventure smoke passes 1/1 (launch, input, state/FPS, console errors).
- No JSON values, VFX interfaces, save formats or dependencies changed. Production mode/save tests, visual suites, cross-browser/device checks and manual MVP playthrough were not rerun for this merge; earlier results above remain historical. See `docs/AI_HANDOFF.md` for reproduction/excerpts and `docs/MVP_CHECKLIST.md` for manual acceptance.

## GitHub-aligned runtime cycle cleanup (2026-12-02)

- GitHub read-only checks confirm remote `main` is `54471af` and `refactor/architecture-v1` is local HEAD `70800fc`. PR #5 remains open. Commit `70800fc` has successful health checks on both push and PR runs and a successful dependency-report job on the PR run: [PR CI](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/46853971818), [PR #5](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/5). These results certify the remote baseline, not the current uncommitted changes.
- The restricted Windows account could not load SWC's native cache; Dependency Cruiser silently fell back and produced the earlier 33-warning report. A working native SWC baseline instead produced 31 representative cycle findings: nine runtime-only and 22 involving erased type edges. Previous totals remain historical observations, not reliable counts of runtime cycles.
- `systems/movement.ts` now reads `isPostureBroken` directly from `combat/riposteState.ts`, sharing the existing WeakMap owner. `inventory.ts` now reads `igniteRunTile` from new `world/runIgnition.ts`, a leaf operation extracted unchanged from the environment coordinator. `runElements.ts` keeps the original public export. This removes the actual movement/riposte and inventory/environment/combat loops without changing formulas or introducing duplicate state.
- Native SWC graph: **0 errors, 0 warnings**, 512 modules / 1,853 dependencies. An independent SCC traversal of the graph after removing erased type edges also finds no runtime cycles. Type cycles are permitted only by the runtime-cycle rule; engine/UI/layer rules continue to inspect those edges.
- The circular rule is now `no-circular-runtime`, severity error; warning budget tightened from 38 to zero. Configuration requires `@swc/core` up front. Removed the now-unnecessary Knip dependency ignore for SWC; no dependency, lockfile or workflow change.
- Full required gates, fix, Knip, remote-main budget comparison, bundle and production checks pass. **394/394 unit tests**, including five new rule tests; existing element/ignition, dash and posture tests pass. Existing Chrome Adventure headless smoke passes **1/1**, exit 0, including normal server teardown.
- Total gzip is 2,147,265 B; largest JS is 315,223 B, within unchanged ceilings. Hygiene: 452 source files, 22 tracked oversized files, zero escape hatches, 14 existing empty catches. Knip retains one pre-existing redundant-entry hint.
- Publication follow-up: the user authorized committing/pushing the accumulated Task 6 and cleanup changes, refreshing PR #5 and monitoring the pushed head until CI succeeds. This document records the local pre-publication verification; final remote SHA/check results appear in PR #5 and the delivery report. No merge/deployment is requested. VFX, JSON tuning, save formats/generation and Eternal state ownership are unchanged. Manual, cross-browser/device and full production/visual suites remain unverified this turn; see the standalone AI handoff and MVP checklist.

## Task 7 GameBridge local merge (2026-12-02)

- Baseline `4c2d68c`; the user selected merge plus local verification only. The four archive files are byte-identical to `Emberwood-Task-7-Game-Bridge.zip`: new `game/bridge/gameBridge.ts`, modified `game/createGame.ts`, `game/session/activeRun.ts`, `game/ui/commands.ts`. No commit, push or PR update for Task 7.
- GameBridge owns a stable command object, page defaults, ordered scene bindings, UI change subscriptions, one pending run with attachment timeout and one active host disposer. Host replacement retires its predecessor; stale unbind/dispose callbacks cannot retire a successor. Separate bridge instances isolate all in-memory state.
- Existing command/type exports remain at `game/ui/commands.ts`; activeRun keeps its New/Continue/pending-run entry points. Page actions remain available before Phaser boot. Returning to title clears host-owned commands and resets transient UI while retaining title selection/mute settings.
- `HostedGame.destroy` stops active scenes before Phaser destroys the game, so SHUTDOWN cleanup runs. Renderer resize subscription is removed before viewport restoration against a detached host. Host disposal also releases audio bindings, resize observation, owned test hooks, UI forwarding and pending attachment. These are presentation/session lifecycle responsibilities; no simulation formulas move into scenes.
- Eight new Node bridge tests cover page defaults, overlapping bindings and release order, stale host disposal, single-use handoff/timeouts, reentrant staging, disposal cancellation, subscription lifecycle and bridge isolation. A new Playwright lifecycle case joins the smoke selector, making `pnpm test:smoke` two cases.
- Required gates, fix, Knip, dependency/bundle budgets and production checks pass; **402/402 unit tests**, **2/2 Chrome smoke tests**, **5/5 existing production Eternal/save regressions**. Dependency Cruiser remains **0 errors, 0/0 warnings**, 513 modules / 1,858 dependencies.
- Total gzip **2,148,140 B**, largest JS **315,223 B**; both unchanged ceilings pass, but total headroom is only 212 B. This build includes the pre-existing fishing edits; their hashes were verified unchanged. Data/hygiene gates pass (453 files, 22 tracked oversized, zero escape hatches, 14 existing empty catches).
- The first lifecycle test incorrectly treated Phaser `isRunning` as a destruction signal; Phaser 3.90 leaves it set after runDestroy. The test now waits for the actual DESTROY event and verifies hooks/UI/commands cleanup. Source algorithms and timeouts were not changed to obtain a pass. A root-only Phaser type import in the test was replaced with the minimal structural type to satisfy Knip without adding a dependency.
- Existing uncommitted fishing JS/CSS/test and context exports remain untouched. No JSON tuning, VFX, save schema/generation, manifests, lockfile or engine version changes. Firefox/WebKit, physical devices, long sessions and manual game feel remain unverified for Task 7; see `docs/AI_HANDOFF.md` and `docs/MVP_CHECKLIST.md`.

## Task 8 art and landmark data extraction (2026-12-02)

- Baseline `4c2d68c`, with the verified Task 7 and fishing edits already uncommitted. Following the preceding local-merge scope, merged the eight Task 8 archive files without committing, pushing or changing PR #5. Hash checks confirm all ten recorded Task 7/fishing source/test/config files are untouched.
- New `data/spriteArt.json` owns the 14 placeholder sprite definitions; `data/equipmentIcons.json` owns icon size, shared palette and nine patterns. Thin texture wrappers retain `PIXEL_SPRITES`, `PixelSprite` and `getEquipmentIconUrl`; caching and painting behavior are unchanged. A local diagnostic compares every extracted key, anchor, color and pattern byte against the original modules and passes.
- New `data/adventureLandmarks.json` owns lamp/cottage texture keys, dimensions, anchors, placement/depth offsets and two mine marker placements/origins. Rendering modules retain asset URL binding, preloading, image creation, bounds overlap and centralized depth calculation. Public renderer function signatures and VFX interfaces remain intact; simulation/map geometry is unchanged.
- Two integration corrections were needed: the archive's `sprites as PixelSprite[]` fails strict JSON union typing; the wrapper now models its sparse palette as `Readonly<Partial<Record<string, string>>>` and assigns directly without an assertion. Named JSON imports remove unused aggregate wrappers in landmarks/icons to keep bundle overhead within the existing limit.
- No JSON value was changed from the archive. The three tables are covered by auxiliary JSON syntax checks; full art/landmark schemas are not introduced here. This is a presentation data extraction, not new item/enemy/gameplay content or new bitmap assets.
- Full required gates, fix, Knip, dependency/bundle budgets and production-output checks pass: **402/402 unit tests**, **0 errors, 0/0 warnings**, 516 modules / 1,863 dependencies; data gate now parses 21 auxiliary JSONs. Hygiene remains 453 source files / 22 tracked oversized / zero escape hatches / 14 existing empty catches.
- Final Chrome checks pass: **2/2 headless smoke** (including Task 7 lifecycle), **3/3 existing visual regressions** covering Old Mill lamp placement/native scale, Ice Gorge mine route signs from both branches/day/torch, and cottage depth/snow-night rendering.
- The first archive build exceeded total gzip by 18 B. Named imports bring final total to **2,148,310 B**, largest JS **315,223 B**, under unchanged 2,148,352 B / 315,392 B ceilings. Total headroom is only **42 B**; metrics include the preserved Task 7/fishing work. No gate was relaxed.
- Prior Task 7 production/save tests remain historical; no fresh full production/visual suite, remote CI, cross-browser/device, manual playthrough or long-session test for Task 8. See standalone AI handoff for reproduction, and the MVP checklist for remaining manual acceptance.

## Task 9 Survival entry type guardrails (2026-12-02)

- Merged the eight source members of `Emberwood-Task9-Complete.zip` locally on `refactor/architecture-v1` at `4c2d68c`. Seven Survival entry modules opt in to `@ts-check` and use the shared `SurvivalRunContext` declaration. The sole integration edit drops the `.ts` suffix from the `main.js` rock-art import to resolve TS5097. The existing lifecycle module resolves the archive notes' TS2307.
- The declaration uses existing factory return types and adds no runtime imports. The seven JavaScript syntax trees match the baseline after normalizing the import suffix and ignoring annotations. SHA-256 checks match all 22 existing source, config, test and context files, including Tasks 7 and 8 and fishing work.
- Type checking and all project gates pass with native SWC. Unit tests pass 402/402. Dependency Cruiser reports 0 errors and 0/0 warnings across 517 modules and 1,872 dependencies. Total gzip remains 2,148,310 B with 42 B of headroom, and the largest JS remains 315,223 B.
- Chrome passed 33/33 dedicated Survival production smoke cases, including the four fishing cases, plus three targeted Survival cases, runtime recovery, mobile smoke and both regular smoke cases.
- The 491-line declaration spans several responsibilities and falls outside the hygiene line scan. Split the domain declarations before expanding coverage. The assertion on the initially empty `run` object does not establish the bootstrap order or prove DOM presence.
- See [AI_HANDOFF.md](AI_HANDOFF.md) for reproduction commands, browser results and remaining validation.
- Publication puts Tasks 7–9 and Fishing in separate commits. The latter adds clear feedback for reeling early, missing a bite, and moving out of reach, plus a 44 px coarse-pointer action target. PR #5 records CI for the published head.

## Phase 2 backlog

1. Preserve the zero-runtime-cycle error gate and zero-warning ratchet. Strict composition/type-layer isolation remains separate architectural work; do not confuse erased type cycles with runtime imports.
2. Resolve mixed rule/view ownership in `entities/` without reverse imports.
3. Add comprehensive schemas for both presentation preset tables, retaining values, exports and centralized render depths.
4. Turn useful local `.cache/task2-overlays` through `.cache/task5-adapters` parity probes into portable checked-in regressions; local baseline caches are not CI guarantees.
5. Maintain CI and extend Firefox/WebKit and physical desktop/mobile lifecycle tests; review sound balance, collisions/coordinates/game feel and long-session CPU/GPU/heap behavior. Headless software rendering does not certify hardware performance.

## Fixed-step simulation and startup registries

- `core/simulation.ts` drives the established rule step through `SimulationClock`. The default tick is 1/60 second, capped by the configured maximum rule step. A browser session caps unusually long frames before they reach the accumulator. Tests can advance arbitrary elapsed time or call `stepTicks(n)` directly.
- `state/simulationState.ts` owns the run and its pending simulation events. `snapshot()` returns a detached, read-only projection of the run, world and event queue. The Phaser session reads the live view for rendering and drains events after each accepted frame or command. Browser persistence remains in the session adapter.
- `GameScene.update()` samples input and presents the simulation output. The Adventure and Eternal modes share the fixed-step driver. The separate Canvas Survival entry shares the validated data registry and keeps its existing frame loop.
- `loadGameData()` validates and indexes gameplay JSON before boot. The browser and CLI use `validateGameData()`, including item and recipe references, tile codes, independent and weighted loot, and campfire events. Shape failures block publication and reference checks use validated shapes. The CLI also checks auxiliary data and image metadata.
- `tsconfig.simulation.json` typechecks the simulation dependency graph without DOM libraries. Network fetching for the optional Survival override is owned by the browser runtime adapter.

## Bundle milestones and automation

- The bundle catalog validates existing Survival item and blueprint references and builds a reverse item index. Progress and rewards commit together, and movement and gathering bonuses derive from persisted completed groups. The camp panel and item lookup read the same catalog.
- Each loaded Survival world owns a lazily restored automation index. Building updates reindex only affected components, and the fixed-interval scheduler visits registered processing groups. Building layout is authoritative for topology. Reserved input and pending output are authoritative in machine save state.
- The automation layer reuses the coverage canvas and redraws for topology, activity or viewport changes. The UI exposes container direction, manual collection and stalled-machine status. [AI_HANDOFF.md](AI_HANDOFF.md)

## TriMyth stages 07–08 review

- Bundle submission commits materials, reward and completion together after checking inventory capacity. The completed bundle ID blocks a repeat donation. A failed checkpoint keeps that transaction in the active session and displays the retry guidance next to its receipt.
- A bounded sprite cache serves both Survival and F9. The existing normal baker pairs each Canvas frame with its `_n` surface. F9 uploads when the visible sheet changes and keeps the pointer light independent from texture updates.
- The renderer reuses cultivated plant entries and fixed sacred-tree and shelter light descriptions. Reduced motion suppresses light pulsing in the Canvas fallback. The ownership and browser checks are recorded in the [AI handoff](AI_HANDOFF.md).
- Survival tracks the system motion preference until the player sets an explicit override. The world camera and F9 both read that effective value. The Windbreak Hearth supports a local wood-pulp recipe for Washi Paper alongside the seasonal encounter reward. The natural progression route is recorded in the [AI handoff](AI_HANDOFF.md).
- A lit Survival hearth prioritizes recovery at half health or below when the player can pay the fullness cost. The existing hand interaction still bakes at healthy levels and uses the existing save path. Seed 52 on Standard exercised five raids, the Ridge Caravan paper order and the full sanctuary milestone. The supply ledger and measured consumption are recorded in the [AI handoff](AI_HANDOFF.md).
- Survival's accepted movement keys return focus from HUD buttons to the game canvas in play. Space can activate a focused button before the player moves.
- The winter blizzard hint and the snow visitor interaction share the seeded eligibility rule. Survival's hint picks a nearby passable tile within the hearth's protection and reads the existing daily claim. Dawn reports an unfinished raid through the same receipt path used to grant ash for a repelled wave. Seed 73 covers both outcomes and all four rare Ridge inputs. [AI handoff](AI_HANDOFF.md)

## Survival coupling and scheduled pressure

- The Phaser Adventure and Canvas Survival entries sample terrain, weather, lights and hazards for the same pure coupling rules. The save readers normalize the additive condition record, while HUDs project the simulation state and render threshold transitions.
- The startup validator checks the authored season loop, forecast lead time, stable weather and item references, and numeric bounds. Scheduled weather is excluded from ordinary weather draws in Adventure and Survival. The core scheduler crosses calendar boundaries to announce warnings and uses a separate seed-derived stream for camp-centered dry-lightning attempts. Survival checks flammability and crop moisture before applying the existing fire protection rules for terrain and structures.
- Adventure retains its core fixed-step path. Canvas Survival advances conditions during both active play and sleep using its existing time integration. See [AI_HANDOFF.md](AI_HANDOFF.md) for test results and manual balance checks.

## Material reactions and spatial progression

- `elementAttributes.json` maps terrain, world objects and excavation targets to material profiles. The shared `core/elementGrid.ts` samples moisture, conductivity and temperature and publishes the existing element events. Adventure and Canvas Survival supply terrain properties through their adapters.
- `spatialGradient.json` defines continuous distance, depth, threat and rarity curves. Adventure enemy profiles sample their home cell. Drop rolls sample the cell where the enemy died. Survival mineral positions use the seeded world roll and the local mineral pool. Landmark probabilities use the landmark position.
- `core/anchorCompass.ts` resolves the beacon or farthest region, then returns the bearing, distance and signal. The inventory and recipe tables grant the item. `AnchorCompassHud.tsx` paints the reading.
- Enemy rendering and save readers now live in `EnemyViews.ts` and `enemySnapshot.ts`. Restored health is validated against the same spatial maximum used at spawn. Existing serialized health and element cells are preserved through the current save reader.

## Emberwood archive rendering optimizations

- Warm-shelter drawing reuses the screen view for the current frame and caches its gradient by geometry within the current canvas. Fire lamps use the ElementGrid identity and light revision. Plant light membership still reads live maturity and stump state because both can change in place.
- Survival's animal and visitor entries are weakly keyed by entity. Each frame supplies the current draw depth and visitor animation inputs. Pooled particles initialize their fields directly. In Chrome, the shelter rendered identical pixels across 40 comparison frames while gradient creation fell from 40 to 4. [AI_HANDOFF.md](AI_HANDOFF.md)

## Forest Edge expedition

- The title links to a third Vite entry. Forest Edge runs in React with a Phaser 3.90.0 Canvas scene. The feature keeps its map and balance in `data/forestEdge.json` and its rules in `features/forestEdge/sim`. The deterministic simulation uses tile and time commands and runs in Node.
- Routing uses one breadth-first search for exact or adjacent destinations. Rule code owns patrols and plant growth. The view caches terrain and a prop atlas and retains depth ordering for the player, vegetation, and wildlife.
- The session owns pending paths, browser timers, and the `emberwood:forest-edge:v1` save. The parser validates persisted position, clock, and patrol data before simulation resumes. Adventure and Survival use their original save readers.

### Shared water cycle

- `data/forestWater.json` defines moorings, cavern floors, water windows, side channels, and the river habitats. The Forest Edge simulation advances migration, flooding, drift, and wildlife on the existing clock. The view reads those states to render the two cavern levels, the river activity, and the field guide.
- A cavern visit stores its floor position alongside a surface entrance anchor. Both layers use the expedition's existing path search. Changing water levels clears an unsafe visit and returns the player to its entrance.
- The existing version-1 save reader supplies fresh water state for older Forest Edge saves. A new inherited expedition copies one eligible landmark and one dated field note, and the session writes that checkpoint to local storage before replacing the active expedition.
- Production checks require all three entries. The forest data participates in unit scenarios for each logging plan, crop damage, fencing, wind, dawn, and save recovery. The browser smoke covers the title link, pointer coordinates, and the mobile layout. [AI_HANDOFF.md](AI_HANDOFF.md)

## Batches 41–60 integration

- Adventure presents ink boundaries and harvest availability through the existing InkStatusTrait. Attack speed and posture feedback use BuffTrait and DashTrait. The Rift prompt reads the published HUD state. Terrain resistance inspection queries the same attribute as the environment simulation.
- Eternal keeps its separate HUD builder and caps the displayed reserve picks against the remaining equipment options. Survival presentation uses focused helpers for fuel, harvest time, materials, crate capacity, and save feedback. Data tables still supply wildlife and item definitions.
- The merge builds the same three client entries. The Windows SWC preflight and dependency ratchet still run on the combined tree. The three golden command tapes retain their terminal hashes. [AI_HANDOFF.md](AI_HANDOFF.md)

## X1 performance measurement

- The headless probe and golden tapes compile the production simulation through Vite's existing Rolldown. Tick latency uses the standard simulation. A separate run measures exclusive mesh, AI, collision, and ink time, and another samples V8 allocations when garbage collection is exposed.
- The AST hygiene check reuses the installed parser. It checks explicit debug logs, empty or identity catches, and direct map/filter calls in named simulation hot functions. Machine input and critter output arrays are owned and reused by their respective schedulers.
- The X1 Windows P95 baseline was 0.4578 ms and the former cutoff was 0.52647 ms. See [current simulation evidence](ci-pages.md#adventure-simulation-evidence). Compare machine and Node metadata when investigating results on a hosted runner. [AI_HANDOFF.md](AI_HANDOFF.md)

## X2 loading and rendering

- The lightweight title entry loads Adventure and Eternal through their bootstrap after mode selection. Survival and Forest Edge keep separate Vite entries. The title requests the active portrait, and the display font loads the generated subset before any full-font glyph fallback.
- Adventure warms the Phaser post pipeline and six raw GPU programs at boot. A scratch 1×1 framebuffer submits each real draw. The renderer owns and restores the warmed resources per WebGL context. The ink camera attaches the retained post pipeline when effects need it.
- Independent HUD panels contain their layout and paint. Status bars and the ink stamp transform fixed-size elements. The browser probe tracks real ink draw calls, driver compile/link work, and RAF and layout timings. [AI_HANDOFF.md](AI_HANDOFF.md)

## X3 simulation hot paths

- Faction perception uses a per-run position snapshot with insertion-order radius results. Numeric hash buckets, result bits and the typed buffers survive a refresh. Actor health and visibility remain live at the point of use.
- The combat frame owns its roster and steering scratch. A bounded observer mask cache invalidates on obstacle revision. The enemy pool returns the original optional-field defaults when reusing an object.
- Canvas generation yields in short batches from the Phaser update loop. A scene attaches the completed texture and cancels pending work on shutdown. The frame budget applies to CPU baking. [AI_HANDOFF.md](AI_HANDOFF.md)

## Phase 4 source integration

- The simulation caches enemy roster keys and AI scratch per run. Spawn and removal invalidate the roster while an active traversal keeps its original order. Collision reuses matching tile bounds across axes, with X evaluated first and long moves split into the existing substeps.
- Element chemistry, the Adventure encounter director and ink-gesture commands keep their rule state in simulation modules. The Phaser and Canvas hosts adapt input, render cues and persist the added chemistry fields through the existing local save readers.
- The build uses the pinned Phaser 3.90.0 source to patch dynamic WebGL batches. Canvas remains a tested fallback. VFX callers still use the existing `createEffects` entry point and returned methods. [Integration results](AI_HANDOFF.md)

## Post-baseline batches 89–131

- Forest Edge uses one checkpoint writer per session. It remembers the last loaded or written value and rejects a stale autosave, restart or inheritance if another tab has saved first. The existing save key and shape remain readable. The comparison and write are separate `localStorage` operations.
- Cavern route forecasts use the existing tide and night timers. Shore action and river landmark text reuse the same tide, habitat and patrol state. The Canvas layer caches static cave and water geometry and draws the current wildlife frames independently.
- Survival inspection, inventory and machine messages derive from the current recipes, stock and facilities. The Adventure and Eternal panels use their existing command and session state, and ambient wildlife remains in the view layer. [Integration evidence](AI_HANDOFF.md)
