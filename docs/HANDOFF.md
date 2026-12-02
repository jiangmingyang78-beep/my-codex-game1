# Codex 交接 · Architecture v1 收尾

## 1. Tool & Changed Files
- Codex，2026-12-02。分支 `refactor/architecture-v1`；接手基线 `b8588d7`。已保留并提交 Task 2–5 为 `6dcf522`，本轮未改写游戏源码。
- 路径除 docs/tests 外，均相对 `src/frontend/src/`；以下为本次纳入提交的累计文件及当前行数。
- core：`combatConstants.ts` (34L)、`schemas/emberBoons.ts` (43L)、`snapshotReaders.ts` (339L，WARNING ≥240L)。
- entities：`EnemyEntity.ts` (104L)、`adventureSpecialEnemies.ts` (179L)。
- game/scenes：`AtmosphereRig.ts` (114L)、`CombatPresentationRig.ts` (91L)、`GameSceneView.ts` (168L)。
- game/session：`RunSession.ts` (196L)、`adventureModeAdapter.ts` (63L)、`eternalModeAdapter.ts` (28L)、`runModeAdapter.ts` (54L)。
- game/world：`EntityViews.ts` (342L，WARNING ≥240L)、`specialEnemyOverlays.ts` (40L)。
- systems/combat：`bossFsm.ts` (190L)、`emberBoons.ts` (107L)、`tensionDirector.ts` (100L)。
- tests：`tests/e2e/snow-trails-lamp.visual.spec.ts` (272L，WARNING ≥240L)。
- 文档：`docs/ARCHITECTURE_REVIEW.md` (105L)、`docs/AI_HANDOFF.md` (87L)、`docs/HANDOFF.md` (36L)。
- CI 修复：`.github/workflows/check.yml` (113L)、`.github/workflows/ci-e2e.yml` (70L)；浏览器安装任务固定 Ubuntu 24.04，匹配 Playwright 1.58.2。

## 2. Verified Items
- 指定八项门禁按顺序连续通过：typecheck、check、validate:data、check:hygiene、knip、test、build、test:smoke；fix 无改动。
- 单测 387/387；开发 headless smoke 1/1；生产 Chromium 模式/保存回归 5/5；开发脚印/灯光/敌人预警视觉回归 3/3。
- Dependency Cruiser：0 errors，38/38 warnings；507 modules / 1,836 dependencies。依赖、包体与 hygiene 预算均未提高。
- gzip 总计 2,147,864 B，最大 JS 315,223 B；生产双入口存在且无测试钩子。数据 20 表 + override + 18 辅助 JSON；hygiene 22 个既有超长文件、14 个空 catch。
- 初次受限 smoke 等待 FPS 超时，完整浏览器权限下原样重跑及完整门禁通过。视觉初次漏设钩子，纠正环境后通过。日志在忽略的 `.cache/architecture-closeout/`。
- PR #5 首次 CI 的静态/单测/构建/预算通过，但 Chromium 安装因 ubuntu-latest 升至 26.04 失败；已修复 runner，YAML 解析及 typecheck/fix/build 复验通过，远端结果以 PR 为准。

## 3. Unverified & Known Risks
- Firefox/WebKit、真机、长时间 CPU/GPU/heap、音量与碰撞/手感仍待独立验收；本轮没有人工完整通关。远端 CI 状态见 https://github.com/jiangmingyang78-beep/my-codex-game1/pull/5 。
- 本地 main `2dee553` 比远端 main `54471af` 领先 16 提交；最终 PR 包含这部分既有 Survival/冬季/CI 变更，详见架构审查。
- Knip 有一个非阻断 redundant-entry 提示。历史 334 条场景 parity 未重跑；本地缓存脚本不等于 CI 回归。

## 4. Locked Interfaces & Constraints
- `GameSceneView` 保持 Rig 分阶段创建、逐项 cleanup、帧调用顺序及 GameScene 使用的表现层属性；DEV 研究与模式/减弱动态效果条件保持。
- Adventure 适配器每局独立保存 revision，并通过既有锁保存/清档；Eternal 不操作 Adventure 槽；RunSession 保持共享 meta 先结算写入、再清档。
- `StartMode` 继续从 RunSession 重导出；core 常量零导入且旧 combat 导出兼容；特殊敌人规则与图层分离；VFX、存档与 Eternal WeakMap 约定不变。

## 5. Next Turn Tasks
- 审阅并跟踪最终 PR 的 CI；完成真机/跨浏览器与人工 MVP 清单验收。
- Phase 2：逐步消除剩余运行时循环、拆分 EntityViews/snapshotReaders、补齐 preset schemas 与可移植 parity 测试；不得放宽门禁。
