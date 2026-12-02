# Codex 交接 · Task 9 Survival 入口类型约束

## 1. Tool & Changed Files
- Codex，2026-12-02，分支 `refactor/architecture-v1`，基线 `4c2d68c`。Task7、Task8、Task9 和钓鱼分别提交，发布结果见 PR #5。
- 新增 `src/frontend/src/survival/survivalRunContext.d.ts`（491 行，超过文件体积预警线）。
- 同目录修改 `main.js`（59 行）、`survivalEntryState.js`（132 行）、`survivalEntryWorld.js`（154 行）、`survivalEntryCombat.js`（132 行）、`survivalEntryFarming.js`（201 行）、`survivalEntryRenderer.js`（171 行）、`survivalEntryLaunch.js`（165 行）。
- 更新本文件、`docs/AI_HANDOFF.md`、`docs/ARCHITECTURE_REVIEW.md`。22 个既有源码、配置、测试和上下文文件的哈希全部匹配，包括 Task7、Task8 和钓鱼改动。

## 2. Verified Items
- 依次通过 typecheck、fix、check、depcruise、validate:data、check:hygiene、test、build。Biome 无修复，单测 402/402。
- 依赖检查 517 模块、1,872 条依赖，0 错误、0/0 警告。Knip 通过，有 1 条既有配置提示。依赖与包体预算均通过 `origin/main` 对照。
- 生产双入口存在且无测试钩子。gzip 总计 2,148,310 B，最大 JS 315,223 B，总预算剩 42 B。
- Chrome 常规冒烟 2/2、Survival 生产冒烟 33/33（含 4 项钓鱼）、建世界/诊断/敌人预警 3/3、运行时恢复 1/1、移动端触控与 4 倍 CPU 降速 1/1。
- 原生 SWC 在受限账户加载失败，正常用户环境重跑全部顺序门禁通过。没有使用备用解析器。
- 8 个文件与 ZIP 对照通过，唯一适配为 `main.js` 去掉 `survivalRockArt` 导入的 `.ts` 后缀。7 个 JS 的运行时语法树与基线一致（比较时归一化导入后缀）。

## 3. Unverified & Known Risks
- 上下文的空对象断言无法验证初始化顺序。击败计数依赖 `newRun()` 初始化，DOM 元素依赖 Survival HTML。
- `.d.ts` 不在卫生体积门禁的扫描范围内。继续扩展上下文前，按世界、战斗与种植、渲染、会话拆分声明。
- 跨浏览器、真实设备和人工完整流程未进行。本地包体余量较小，CI 构建元数据仍需独立验收。

## 4. Locked Interfaces & Constraints
- 保留 `SurvivalRunContext` 的 JSDoc 导入入口、同一个 `run` 对象、初始化顺序以及当前生命周期模块。只在 7 个入口启用 `@ts-check`。
- 延续 Task7 命令对象、宿主释放和 pending run 契约，以及 Task8 纹理键、地标接口和美术数值。
- 保持 VFX 接口、Phaser 版本、JSON 游戏平衡、存档格式与代际、Adventure revision 锁、Eternal WeakMap、零运行时循环门禁和预算。

## 5. Next Turn Tasks
- PR #5 保持开放，等待评审和用户后续指示。
- 扩展 Survival 类型约束前，拆分声明并保留上下文入口，以便独立校验各阶段的状态。
## 同日补记：冰钓反馈（当日 Batch 01）
- 钓鱼活动 228→235 行，样式仅增加 6 行，新增 Chrome 用例 107 行。早收线提示、脱钩提示、走远取消说明及触屏 44×44 点按均已验证。
- 隔离基线 4c2d68c：完整门禁通过，单测 394/394，冰钓 4/4、营地 8/8；Task 9 实际工作树 Survival 冒烟 33/33 中也包含冰钓 4/4。
- 未提交钓鱼改动。下一步验证浏览器拒写时的 Survival 切换世界保护，不改变 v8 存档格式。
