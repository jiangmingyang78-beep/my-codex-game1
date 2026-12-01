# Antigravity 交接 · P0b 模板死代码清扫与全量验证

## 1. Tool & Changed Files

- Antigravity；基线 `c72eb9e`；完成 P0 + P0b，无游戏业务契约改动。
- 删除 53 个模板死文件（6,248 行）：46 个 `components/ui/*`、`InternetIdentity.tsx`、`use-mobile.tsx`、`lib/utils.ts`、`backend.ts`、`backend.d.ts`、`declarations/backend.did.*`。
- 修改 `src/frontend/package.json` (-58/+1，移除 54 僵尸 runtime 依赖 + 3 开发依赖，保留 `@icp-sdk/core` 供 `vite.config.js` dedupe)、`package.json`、`.dependency-cruiser.cjs` (82 行)、`knip.json` (27 行)、`AGENTS.md` (65 行)、`pnpm-lock.yaml` (-274 包)。
- 新增 `docs/DEPENDENCY_TOPOLOGY.md` (48 行)；更新 `docs/HANDOFF.md` (35 行)、`docs/AI_HANDOFF.md`。

## 2. Verified Items

- `pnpm.cmd typecheck`、`pnpm.cmd check` (435 files)、`pnpm.cmd test` (370/370)、`pnpm.cmd build` 全数通过。
- `pnpm.cmd depcruise`：452 模块 / 1,667 依赖，**0 errors**，98 warnings（1 条 `survival->game`、3 条 `vfx/entities->game`、94 条 `circular`）。
- `pnpm.cmd knip`：**0** unused files / deps / devDeps；保守保留 71 unused exports & 42 unused types（另有 3 unlisted `vite`、2 binaries、4 `verifyKeyboard.browser.js` URL 导入，均在 root/tools 脚本）。
- Chrome `pnpm.cmd test:e2e`（`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`）：**91/91** 生产冒烟测试通过（9.7m）。

## 3. Unverified & Known Risks

- 4 个独立脚本未删：已将 `tests/lighting-stress.mjs`、`tests/run-ldtk-test.mjs` 加入 `knip.json` `entry`，`tests/e2e/*.e2e.ts` 加入 `ignore`。
- 94 条 `warn-circular-runtime` 最集中 Top 3 枢纽：`systems/world/runElements.ts` (61/94)、`systems/world/runLight.ts` (55/94)、`core/index.ts` 与 `systems/combat/spawnPopulation.ts` (并列 50/94)。
- Firefox/WebKit E2E 未重跑；`src/backend/` Motoko 源码未删。

## 4. Locked Interfaces & Constraints

- 所有游戏运行接口、存档格式、VFX 签名与 `WeakMap` 约定保持不变。
- `src/frontend/package.json` 保留 `phaser`/`react`/`react-dom`/`lucide-react`/`@icp-sdk/core`（因 `vite.config.js` `dedupe` 引用）。

## 5. Next Turn Tasks

- 启动 **P1 核心闭环**：切断 `systems/survival.ts -> game/dev/devTools.ts`、剥离 `darkness.ts -> core/index.ts` 桶导入以削减循环依赖、拆分 `riposte.ts` (638 行)、补齐单测与 `VITE_EXPOSE_TEST_HOOKS` 冒烟。
