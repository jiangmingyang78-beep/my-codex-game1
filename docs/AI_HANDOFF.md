# P2a · 高收益依赖解耦收尾（Codex，2026-12-01）

- **任务**：清零最后 3 条 vfx/entities→game 反向依赖并升级 error；通过共享只读查询拆解 runElements / regionEffects / EnemyManager 三角循环；按职责拆分 EnemyManager；完成可选 riposteStrike.ts 收口。
- **基线提交**：`68df9f3baf1ab4739978a9a9fe7a0ede7f05d163`，P1b 已确认提交。
- **未提交改动**：本轮 8 个新增源码文件、21 个修改源码/测试/配置文件、3 个交接/拓扑文档；下表完整列出。本轮未创建提交。会话开始已有未跟踪 `.github/workflows/check.yml`、`Emberwood-AI-Source.md`、`Emberwood-game-source-19a5270.zip`、`Emberwood-game-source-e5a4532.zip`、`output/`，均未修改。
- **复现步骤**：在项目根目录依次执行下方命令。若 Windows Playwright 自管 Vite 收尾等待，先启动独立 Vite，将 `E2E_BASE_URL` 指向它，并在脚本结束后关闭该进程；最终回归采用这一方式，测试匹配规则/断言未变。

```powershell
pnpm.cmd typecheck
pnpm.cmd check
pnpm.cmd depcruise
pnpm.cmd knip
pnpm.cmd test
pnpm.cmd build
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm.cmd test:smoke
pnpm.cmd test:e2e
```

- **验收标准**：3 条反向引用为 0 且 error 锁定；三角循环断开；新拆分敌人模块与 riposte 系列均 ≤300 行；刷怪、区域效果、伤害、事件顺序与数值等价；本轮明确禁止的 GameScene.ts / save.ts / CombatMotionVfxLayer.ts 零改动；执行全部指定门禁并如实记录既有 knip 债务。

## 文件清单与职责

行数按物理行计；⚠ 标出 ≥240 行文件。较长旧文件仅替换相关导入，未添加功能或顺手拆解。

| 状态 | 路径 | 行数 |
| --- | --- | ---: |
| 新增 | `src/frontend/src/systems/combat/enemyDamage.ts` | 55 |
| 新增 | `src/frontend/src/systems/combat/enemyThreats.ts` | 129 |
| 新增 | `src/frontend/src/systems/combat/enemyUpdateContext.ts` | 232 |
| 新增 | `src/frontend/src/systems/combat/riposteStrike.ts` | 125 |
| 新增 | `src/frontend/src/systems/world/regionModifiers.ts` | 70 |
| 新增 | `src/frontend/src/systems/world/runTerrain.ts` | 81 |
| 新增 | `src/frontend/src/vfx/renderDepth.ts` | 59 |
| 新增 | `src/frontend/src/vfx/renderMetrics.ts` | 8 |
| 修改 | `.dependency-cruiser.cjs` | 79 |
| 修改 | `src/frontend/src/entities/EnemyEntity.ts` | 86 |
| 修改 | `src/frontend/src/game/dev/renderMetrics.ts` | 1 |
| 修改 | `src/frontend/src/game/renderDepth.ts` | 1 |
| 修改 | `src/frontend/src/systems/EnemyManager.ts` | 193 |
| 修改 | `src/frontend/src/systems/combat/heroAttack.ts` | 176 |
| 修改 | `src/frontend/src/systems/combat/loot.ts` | 228 |
| 修改 | `src/frontend/src/systems/combat/riposte.ts` | 236 |
| 修改 | `src/frontend/src/systems/combat/riposteElements.ts` | 122 |
| 修改 | `src/frontend/src/systems/movement.ts` | 278 ⚠ |
| 修改 | `src/frontend/src/systems/world/arenaBarrels.ts` | 128 |
| 修改 | `src/frontend/src/systems/world/regionEffects.ts` | 92 |
| 修改 | `src/frontend/src/systems/world/runContext.ts` | 29 |
| 修改 | `src/frontend/src/systems/world/runElements.ts` | 128 |
| 修改 | `src/frontend/src/systems/world/runLight.ts` | 158 |
| 修改 | `src/frontend/src/vfx/particles.js` | 366 ⚠ |
| 修改 | `tests/arenaBarrels.test.ts` | 143 |
| 修改 | `tests/difficultyContracts.test.ts` | 333 ⚠ |
| 修改 | `tests/elementGrid.test.ts` | 250 ⚠ |
| 修改 | `tests/emberBoons.test.ts` | 261 ⚠ |
| 修改 | `tests/torchRiposte.test.ts` | 308 ⚠ |
| 修改 | `docs/AI_HANDOFF.md` | 157 |
| 修改 | `docs/HANDOFF.md` | 40 |
| 修改 | `docs/DEPENDENCY_TOPOLOGY.md` | 55 |

- EnemyManager 只保留按原顺序迭代敌人/弹体的调度；enemyUpdateContext 持有本次更新的目标、群体统计、移动闭包及复用 hooks；enemyThreats 负责视线/威胁/攻击路由；enemyDamage 原样迁移命中与击杀结算。
- runTerrain 原样迁移 baseIceAt / runTerrain；WeakMap 仍按 RunState 缓存，内部闭包仍读取当前变化。上下文、战利品、反击、油桶均改为直接查询该模块。
- regionModifiers 只读取区域/地面/物品状态；movement / runLight 不再导入包含爆炸动作的 regionEffects。灯笼查询与原 countOf 一样使用 inventory[id] ?? 0。爆炸仍同步触发原 hitEnemy，无新事件队列延迟。
- 深度/指标移至 vfx，game 旧路径转发相同导出单例；particles / EnemyEntity 直连新所有者，vfx API 不变。
- lungeForRiposte / finishPerfectCounter / finishRiposteStrike 移入拼写正确的 riposteStrike.ts；riposte.ts 原导出全部保留。系列物理行数：riposte 236、riposteStrike 125、riposteState 165、riposteTell 201、riposteElements 122。

## 依赖与架构审查

| 项目 | 改动前实测 | 改动后 |
| --- | ---: | ---: |
| vfx/entities→game | 3 warn | **0，error 锁定** |
| circular | **61** | **38** |
| 全部 warnings / errors | 64 / 0 | **38 / 0** |
| modules / dependencies | 458 / 1,678 | 466 / 1,717 |
| EnemyManager 所在循环路径 | 18 | **0** |
| regionEffects 所在循环路径 | 19 | **0** |
| runElements 所在循环路径 | 20 | **5** |

旧交接引用 59 circular / 62 warnings；改动前对 P1b HEAD 运行同一配置实测为 61 / 64。本轮结果为 38，相对实测减少 23，相对历史引用减少 21。未放宽解析器、规则或排除范围。计数是 depcruise 报告路径数，不是独立 SCC 数，也不意味着每条都属于运行时值循环（SWC 图含类型相关边）。

剩余 Top 3 按每文件参与的报告路径排序，同一路径内每文件只计一次：

| 枢纽 | 路径数 | 代表循环 |
| --- | ---: | --- |
| core/types.ts | 15 / 38 | types → buffs → types；types → elementGrid / torchStance → types |
| systems/buffs.ts | 13 / 38 | buffs → gameData → dataTypes → buffs |
| core/gameData.ts | 13 / 38 | gameData → dataValidator → gameData |

三角关系的可达性检查：runElements→regionEffects 无路径；regionEffects→EnemyManager 无路径。EnemyManager 仍通过命中/掉落/道具依赖环境动作，但该路径不再返回 EnemyManager。剩余环境/战斗内部循环留待另行授权，不在 P2a 扩围。

## 相关源码摘录与最小差异

```diff
- name: "warn-vfx-or-entities-to-game", severity: "warn"
+ name: "no-vfx-or-entities-to-game", severity: "error"
  // from/to patterns unchanged: (vfx|entities)/ -> game/
- // particles.js -> game/dev/renderMetrics, game/renderDepth
+ // particles.js -> vfx/renderMetrics, vfx/renderDepth
- // EnemyEntity.ts -> game/renderDepth
+ // EnemyEntity.ts -> vfx/renderDepth
- // movement.ts, runLight.ts -> regionEffects (query + actions)
+ // movement.ts, runLight.ts -> regionModifiers (query only)
- // runContext.ts, loot.ts, arenaBarrels.ts, riposteElements.ts -> runElements
+ // same consumers -> runTerrain
- // regionEffects.ts, arenaBarrels.ts, heroAttack.ts, riposteElements.ts -> EnemyManager
+ // same damage consumers -> combat/enemyDamage
```

```ts
// game/renderDepth.ts and game/dev/renderMetrics.ts preserve existing import paths.
export { RENDER_DEPTH, entityDepthAt } from "@/vfx/renderDepth";
export { renderMetrics } from "@/vfx/renderMetrics";

// enemyUpdateContext.ts: same lazy hooks, one context per update.
select(enemy: EnemyState, target: Point, flank: boolean) {
  currentEnemy = enemy;
  currentTarget = target;
  shadowFlank = flank;
},
hooksFor(config: EnemyDef) {
  hooks ??= makeHooks(config);
  return hooks;
},

// runTerrain.ts: the existing cache moved, not duplicated.
const terrains = new WeakMap<RunState, ElementTerrain>();
export function baseIceAt(sys: Systems, x: number, y: number): boolean;
export function runTerrain(state: RunState, sys: Systems): ElementTerrain;
// regionModifiers.ts: side-effect-free evaluation, no inventory actions imported.
export function evaluateRegionModifiers(state: RunState, sys: Systems): RegionModifiers;

// riposte.ts: existing facade retained; riposteState owns the only runtime WeakMap.
export { lungeForRiposte, finishPerfectCounter, finishRiposteStrike } from "./riposteStrike";
```

## 已执行测试、结果与待验证项

| 命令/检查 | 结果 |
| --- | --- |
| 开发快速验证：typecheck / depcruise / test / test:smoke | 全通过（首轮冒烟用例通过后 Vite 收尾等待，关闭本轮服务器后正常 exit 0） |
| pnpm.cmd typecheck | PASS，exit 0 |
| pnpm.cmd fix（定型前） | PASS，格式化 13 个相关文件；未改禁区 |
| pnpm.cmd check | PASS，447 files，exit 0 |
| pnpm.cmd depcruise | PASS，0 errors / 38 warnings，exit 0 |
| pnpm.cmd knip | exit 1：70 unused exports、45 types、3 unlisted dependencies、2 binaries、4 unresolved tool imports；0 unused files/dependencies/devDependencies；未新增屏蔽配置 |
| pnpm.cmd test | PASS，374/374，0 skipped，exit 0 |
| pnpm.cmd build | PASS，exit 0 |
| pnpm.cmd test:smoke（Chrome，受控 Vite，E2E_BASE_URL） | PASS，1/1，8.0s，exit 0 |
| pnpm.cmd test:e2e（Chrome，生产 preview，E2E_BASE_URL） | PASS：92 passed (10.9m) |
| 重构前后确定性回放 | PASS，52 场景 / 18,801 逐步状态与事件快照的 SHA-256 摘要完全一致 |
| 生产包测试 Hook 扫描 | PASS，__EMBERWOOD_TEST__ / installTestHooks / uninstallTestHooks 零命中 |
| 禁区检查 | GameScene.ts / save.ts / CombatMotionVfxLayer.ts 与 HEAD 逐字一致；JSON 数值、刷怪实现、存档结构不变 |
| git diff --check | PASS |

回放探针在任何源码改动前采集基线；覆盖 adventure/eternal 全敌人定义（各 400 次更新）、全部区域（各 200 次更新，含刷怪/退场）、800 步完整输入驱动运行与树脂桶。逐步序列包含 RunState、事件、反击窗口、区域修正。既有油桶/冰面/反击/Boss 单测补充验证状态外 WeakMap 和事件细节。临时探针/基线/原始依赖图/日志保存在本地 .cache/p2a/，不计入提交清单；冒烟截图为 .cache/smoke-regression/headless-smoke.png。

待验：未做人工手感、长时间压力及 Firefox/WebKit 回归；当前自动化/回放不能穷尽全部状态。knip 既有债务保持显式可见。本轮停止于 P2a，等待用户审阅与提交，不自动进入其他改造。
