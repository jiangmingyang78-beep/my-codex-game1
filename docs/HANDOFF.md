# Antigravity 交接 · 第 4 批 B-2（combat.js）收口完成

## 1. 工具与改动

Antigravity 完成第 4 部分最后 1 个大文件 `combat.js` 拆分（基于 `d5dd9cc`）。至此 `src/frontend/src/survival/` 下第 1–4 部分 JS 模块全部 `< 240` 行（当前仅剩第 5 部分 6 个 JS 文件 `>= 240` 行）。

- `src/frontend/src/survival/combat.js` (809 → 146)
- 新增 `combatInteract.js` (162)、`combatThreats.js` (185)、`combatEnemyAi.js` (182)、`combatStrikes.js` (212)
- 新增单测：`tests/survivalBatch4c.test.js`（4 条用例）
- 第 5 部分待拆 6 文件 ⚠：`main.js` (2423)、`renderer.js` (1672)、`farmingAndActions.js` (1301)、`ecologyAndWildlife.js` (705)、`inputBindings.js` (644)、`minimapAndHud.js` (635)；另有 `survivalConfig.json` (246 ⚠)

## 2. 已验证

- `pnpm.cmd fix`（398 文件 0 错误 / 0 修复）、`pnpm.cmd typecheck`、`pnpm.cmd test`（325/325）、`pnpm.cmd build` 全部通过（退出码 0）。

## 3. 待验与风险

- 尚未重跑 `pnpm.cmd test:e2e` 与浏览器实机战斗、弓箭弹道及敌人 AI 运行时行为验证；文档更新于 `build` 之后；工作区改动尚未 `git commit`。
- `spatialRuntime.test.ts` 含对机器负载敏感的计时断言。

## 4. 接口与约束

- `combat.js` 仅由 `main.js` 调用；继续导出 `ATTACK_PATH_STEP = 3` 与 `createSurvivalCombat(deps)`，精确返回原有 18 个键（内部 `survivalEnemyHooks` 不外泄），`combatThreats.js` 通过入参接收依赖避免与 `combat.js` 循环引用。

## 5. 下一轮

- 提交已验证的第 2/4 批改动，或按用户指令启动第 5 部分 6 个超大文件的拆分收口（`main.js` / `renderer.js` 等）。
