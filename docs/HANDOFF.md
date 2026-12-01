# Antigravity 交接 · P1b 反击系统拆分与无头验证闭环

## 1. Tool & Changed Files

- Antigravity；基线 `276cb65`；完成 **P1b**（零玩法/数值偏移）。
- 新增：`systems/combat/riposteTell.ts` (202 行)、`systems/combat/riposteState.ts` (166 行)、`game/dev/testHooks.ts` (47 行)、`tests/e2e/headless-hook.smoke.spec.ts` (58 行)。
- 修改：`systems/combat/riposte.ts` (637 → 348 行 ⚠≥240，含突刺/击退结算)、`game/createGame.ts` (99 行)、`tests/riposte.test.ts` (389 行 ⚠≥240，+4 确定性单测)、`playwright.config.ts` (62 行)、`package.json` (42 行，新增 `test:smoke`)。
- 文档：`docs/HANDOFF.md` (35 行)、`docs/AI_HANDOFF.md`。

## 2. Verified Items

- `pnpm.cmd typecheck`、`pnpm.cmd check` (441 files)、`pnpm.cmd depcruise` (458 模块 / 1,684 依赖，**0 errors**，62 warnings)、`pnpm.cmd test` (**374/374**，含新增 4 个 `riposte` 边界/ICD/破防/异常输入单测)、`pnpm.cmd build` 全数通过。
- `dist` 产物扫描：`src/frontend/dist/assets/*.js` 零 `__EMBERWOOD_TEST__` / `installTestHooks` 泄露。
- `pnpm.cmd test:smoke`（`VITE_EXPOSE_TEST_HOOKS=true`）：**1/1** 通过（8.9s），输出 `.cache/smoke-regression/headless-smoke.png`。
- Chrome `pnpm.cmd test:e2e`：**92/92** 通过（9.1m，含生产构建下 `__EMBERWOOD_TEST__ === undefined` 校验）。

## 3. Unverified & Known Risks

- `riposte.ts` 经拆分降至 348 行（仍略超 300 行红线，可将 `lungeForRiposte`/`finishRiposteStrike` 再拆出为 `riposteStrike.ts`）。
- `pnpm.cmd knip` 因既有 70+ 未用导出与 root/tools 脚本提示返回退出码 1（0 未用文件/依赖）。

## 4. Locked Interfaces & Constraints

- `riposte.ts` 保留全部既有导出签名（从 `riposteState.ts` 重导出），`WeakMap` 状态约定不变。
- `VITE_EXPOSE_TEST_HOOKS=true` 仅通过 `createGame.ts` 动态导入挂载只读 `window.__EMBERWOOD_TEST__`。

## 5. Next Turn Tasks

- 提交 P1b 后进入 **P2**：拆出 `riposteStrike.ts`（使 `riposte.ts` ≤300 行），并按优先级拆分 `EnemyManager.ts` (555 行)、`GameScene.ts` (424 行) 与削减 `runElements.ts`/`regionEffects.ts` 循环依赖。
