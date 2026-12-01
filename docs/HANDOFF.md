# Codex 交接 · P2a 高收益依赖解耦收尾

## 1. Tool & Changed Files

- Codex；基线 `68df9f3`（P1b）；本轮未提交。完整路径/行数见 `AI_HANDOFF.md`；行数按物理行计，不计 EOF 的空 split 项。
- 新增 combat：enemyDamage.ts (55)、enemyThreats.ts (129)、enemyUpdateContext.ts (232)、riposteStrike.ts (125)。
- 新增 world：regionModifiers.ts (70)、runTerrain.ts (81)；vfx：renderDepth.ts (59)、renderMetrics.ts (8)。
- 修改 systems：EnemyManager.ts (193)、combat/heroAttack.ts (176)、combat/loot.ts (228)、combat/riposte.ts (236)、combat/riposteElements.ts (122)、movement.ts (278 ⚠≥240，仅改查询导入)。
- 修改 world：arenaBarrels.ts (128)、regionEffects.ts (92)、runContext.ts (29)、runElements.ts (128)、runLight.ts (158)。
- 修改渲染：entities/EnemyEntity.ts (86)、game/renderDepth.ts (1)、game/dev/renderMetrics.ts (1)、vfx/particles.js (366 ⚠≥240，仅改导入)。
- 修改测试（仅迁移查询导入）：arenaBarrels (143)、difficultyContracts (333 ⚠≥240)、elementGrid (250 ⚠≥240)、emberBoons (261 ⚠≥240)、torchRiposte (308 ⚠≥240)。
- 修改配置：.dependency-cruiser.cjs (79)；文档：AI_HANDOFF.md、HANDOFF.md、DEPENDENCY_TOPOLOGY.md（行数见完整清单）。

## 2. Verified Items

- typecheck / fix / check (447 files) / depcruise / test (374/374) / build 全通过；最终顺序按用户门禁执行。
- depcruise：0 errors；3 条 vfx/entities→game 清零并升级 error；circular 实测 61→38（旧交接写 59），warnings 64→38；466 modules / 1,717 dependencies。
- EnemyManager / regionEffects 循环路径均归零；runElements 20→5；剩余 Top 3：core/types (15)、buffs (13)、core/gameData (13)。
- 52 场景 / 18,801 状态与事件快照逐步摘要与改动前完全一致；原 JSON/刷怪实现/数值未改。
- Chrome test:smoke：1/1，8.0s；Chrome test:e2e：PASS：92 passed (10.9m)。生产包零测试 Hook 字符串；git diff --check 通过。
- knip：exit 1（既有 70 unused exports / 45 types / 3 unlisted deps / 2 binaries / 4 unresolved imports），0 unused files/packages；未扩大清理。

## 3. Unverified & Known Risks

- 未做人工手感/长时间压力/Firefox/WebKit 验证；确定性回放与 Chrome 自动化覆盖不代表穷尽所有运行状态。
- Windows 首次冒烟通过后 Vite 收尾等待；最终以 E2E_BASE_URL + 受控 Vite 子进程运行同一 pnpm 脚本，未改测试配置。
- 保留会话开始已有 .github/workflows/check.yml、Emberwood-AI-Source.md、两个 zip 与 output/，未触碰。

## 4. Locked Interfaces & Constraints

- vfx 公开接口/深度数值不变；game 转发同一 RENDER_DEPTH / renderMetrics 单例，勿复制对象。
- EnemyManager 保留 updateEnemies / hitEnemy / 验证 / 刷怪导出；伤害消费者直连 combat/enemyDamage。
- 只读查询从 runTerrain / regionModifiers 导入；原 terrains WeakMap 现由 runTerrain 单独拥有。
- riposte 原导出保留；riposteState 仍是唯一运行时 WeakMap；enemyUpdateContext 每次更新独立，禁止跨帧复用。
- 本轮 GameScene.ts / save.ts / CombatMotionVfxLayer.ts 与 HEAD 逐字一致，未引入 Fixed Timestep。

## 5. Next Turn Tasks

- 停在 P2a，等待用户审阅与提交；不自动推进 P2b。
- 后续若获授权，优先审查 types / buffs / gameData 的类型与加载校验循环，另起限定范围任务。
