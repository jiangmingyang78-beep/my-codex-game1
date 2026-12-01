# GitHub 工程化护栏与 CI/CD · Codex

- **任务**：修复 Knip，建立依赖告警棘轮，接入 PR 快检、E2E 三分片、Pages 发布及 PR 模板。
- **基线提交**：`920ca39`，P2a。依赖图起点是 0 errors、38 warnings。
- **本轮工作区**：新增 PR、E2E、Pages 工作流和校验脚本。将原未跟踪的 Optimization Checks 整合为共享验证工作流 `check.yml`。旧 `ci.yml` 保留完整手动诊断，旧 `deploy.yml` 由 `deploy-pages.yml` 接替。此前的源包、导出文档和 `output/` 保留。
- **复现步骤**：从仓库根目录运行下列门禁。没有本地 Chrome 路径时，先用 `pnpm exec playwright install chromium` 安装 Playwright Chromium。Ubuntu CI 使用 `--with-deps`。

```powershell
pnpm.cmd typecheck
pnpm.cmd check
pnpm.cmd depcruise:budget
pnpm.cmd knip
pnpm.cmd test
pnpm.cmd build
pnpm.cmd check:production
pnpm.cmd test:smoke
pnpm.cmd test:e2e --list --shard=1/3
```

- **验收标准**：Knip 无告警且 exit 0，依赖 0 errors 且 warnings ≤预算，三个分片交集为空且覆盖默认 E2E 全集，保留原 LDtk、平衡数据和开发 Adventure 验证。生产两入口齐全，测试 Hook 产物零命中，Pages 子路径两种模式可用。

## 工作流与门禁

- `ci-pr.yml` 在 PR、非 main 分支推送和手动触发时调用 `check.yml`。分组按 PR 号或分支，新的 PR 运行取消同 PR 旧运行。检查顺序为 typecheck、Biome、预算、Knip、单测、build、生产剥离、Chromium 冒烟。截图和失败报告分开上传。
- Mermaid 依赖图使用 `MH4GF/dependency-cruiser-report-action@v2`，按改动文件聚焦。写 PR 评论权限只给同仓且具备写 token 的报告 job。fork 与 Dependabot PR 跳过评论，其快检照常运行。
- `ci-e2e.yml` 含三个独立 Chromium 分片，各自保留失败 HTML、截图与 trace。第三分片额外跑原 LDtk、平衡报告及开发版 Adventure 回归。main 推送由 `deploy-pages.yml` 调用本工作流。也可独立手动触发或在每天 07:23 UTC 定时跑。
- Pages 获取 `configure-pages` 的 `base_path`，传入 `VITE_BASE_PATH`。只有共享检查和 E2E 都成功才进入发布 job。保留 artifact 等待及 main SHA 防陈旧发布逻辑。已验证的 `src/frontend/dist` 由 `deploy-pages@v4` 发布。
- 各 Node job 沿用 Node 22、锁文件安装和 pnpm 缓存。保留原 `tools/ci-check.sh` 及现有依赖版本。

## Knip 清理与兼容边界

- 删除无调用的 getItem、quickUseItemId、getEnemyTextureDef、isMuted、makePixelHole、grantCrossModeUnlock 及无消费者的转发。仍有文件内调用的函数、常量和类型留在原地，去除外部导出。
- EnemyManager 的验证函数、riposte 公共类型、VFX impactPresets 通过 `@public` 保留。其他导出继续纳入 Knip 检测。
- 根工具直接使用前端工作区的 Vite，Knip 的 vite 豁免只作用于根工作区。保留环境提供的 caffeine-bindgen 与 xdg-open。配置 map-viewer 浏览器脚本的 /src 别名与 Survival HTML 样式入口。
- 子路径预览暴露旧的 `/survival-balance.json` 请求。浏览器入口以 `BASE_URL` 传给可注入的 `loadSurvivalTuning`，保留纯逻辑默认路径、解析与回退。

## 完整文件清单

| 状态 | 文件 | 当前行数 |
| --- | --- | ---: |
| 新增 | `.github/PULL_REQUEST_TEMPLATE.md` | 28 |
| 整合原未跟踪文件 | `.github/workflows/check.yml` | 85 |
| 新增 | `.github/workflows/ci-pr.yml` | 56 |
| 新增 | `.github/workflows/ci-e2e.yml` | 69 |
| 新增 | `.github/workflows/deploy-pages.yml` | 75 |
| 新增 | `scripts/check-depcruise-budget.mjs` | 54 |
| 新增 | `scripts/depcruise-budget.json` | 3 |
| 新增 | `scripts/check-production-build.mjs` | 18 |
| 修改 | `.github/workflows/ci.yml` | 38 |
| 修改 | `knip.json` | 35 |
| 修改 | `package.json` | 38 |
| 修改 | `playwright.config.ts` | 63 |
| 修改 | `src/frontend/src/core/dataTypes.ts` | 300 ⚠ |
| 修改 | `src/frontend/src/core/gameData.ts` | 100 |
| 修改 | `src/frontend/src/core/index.ts` | 15 |
| 修改 | `src/frontend/src/core/itemTypes.ts` | 91 |
| 修改 | `src/frontend/src/core/meta.ts` | 262 ⚠ |
| 修改 | `src/frontend/src/core/save.ts` | 444 ⚠ |
| 修改 | `src/frontend/src/core/snapshot.ts` | 155 |
| 修改 | `src/frontend/src/core/types.ts` | 209 |
| 修改 | `src/frontend/src/entities/adventureSpecialEnemies.ts` | 200 |
| 修改 | `src/frontend/src/entities/enemySeeds.ts` | 306 ⚠ |
| 修改 | `src/frontend/src/game/adventureViewport.ts` | 39 |
| 修改 | `src/frontend/src/game/atmosphere/pixelLightMask.ts` | 20 |
| 修改 | `src/frontend/src/game/audio/sfx.ts` | 295 ⚠ |
| 修改 | `src/frontend/src/game/dev/devTools.ts` | 214 |
| 修改 | `src/frontend/src/game/dev/testHooks.ts` | 46 |
| 修改 | `src/frontend/src/game/dev/worldTuningHotReload.ts` | 39 |
| 修改 | `src/frontend/src/game/feedback/combatFeelPresets.ts` | 116 |
| 修改 | `src/frontend/src/game/textures/terrainBasePaint.ts` | 142 |
| 修改 | `src/frontend/src/game/ui/ToastManager.ts` | 317 ⚠ |
| 修改 | `src/frontend/src/game/ui/pixelFont.ts` | 35 |
| 修改 | `src/frontend/src/game/ui/store.ts` | 209 |
| 修改 | `src/frontend/src/game/ui/toastBridge.ts` | 111 |
| 修改 | `src/frontend/src/game/ui/toastTheme.ts` | 256 ⚠ |
| 修改 | `src/frontend/src/game/world/heroAnimations.ts` | 239 |
| 修改 | `src/frontend/src/shared/metaUnlocks.js` | 81 |
| 修改 | `src/frontend/src/shared/monsterCatalog.js` | 80 |
| 修改 | `src/frontend/src/survival/adventureGear.js` | 214 |
| 修改 | `src/frontend/src/survival/campActivities.js` | 11 |
| 修改 | `src/frontend/src/survival/campCrafting.js` | 220 |
| 修改 | `src/frontend/src/survival/campCritterSite.js` | 145 |
| 修改 | `src/frontend/src/survival/campCrittersActivity.js` | 201 |
| 修改 | `src/frontend/src/survival/campTechAndCraft.js` | 88 |
| 修改 | `src/frontend/src/survival/characterSprites.js` | 109 |
| 修改 | `src/frontend/src/survival/colorAndPixelArt.js` | 184 |
| 修改 | `src/frontend/src/survival/config.js` | 180 |
| 修改 | `src/frontend/src/survival/itemSprites.js` | 59 |
| 修改 | `src/frontend/src/survival/lighting.js` | 173 |
| 修改 | `src/frontend/src/survival/lightingPostFx.js` | 148 |
| 修改 | `src/frontend/src/survival/nightVisitors.js` | 160 |
| 修改 | `src/frontend/src/survival/raidsAndEncounters.js` | 168 |
| 修改 | `src/frontend/src/survival/terrainSprites.js` | 223 |
| 修改 | `src/frontend/src/systems/EnemyManager.ts` | 194 |
| 修改 | `src/frontend/src/systems/campCircle.ts` | 99 |
| 修改 | `src/frontend/src/systems/combat/bossFsm.ts` | 192 |
| 修改 | `src/frontend/src/systems/combat/loot.ts` | 228 |
| 修改 | `src/frontend/src/systems/combat/riposte.ts` | 237 |
| 修改 | `src/frontend/src/systems/combat/tensionDirector.ts` | 97 |
| 修改 | `src/frontend/src/systems/eternal/eternalDirector.ts` | 196 |
| 修改 | `src/frontend/src/systems/eternal/eternalHud.ts` | 48 |
| 修改 | `src/frontend/src/systems/eternal/eternalLoadout.ts` | 177 |
| 修改 | `src/frontend/src/systems/eternal/eternalTypes.ts` | 78 |
| 修改 | `src/frontend/src/systems/eternal/eternalWorld.ts` | 94 |
| 修改 | `src/frontend/src/systems/inventory.ts` | 163 |
| 修改 | `src/frontend/src/systems/movement.ts` | 274 ⚠ |
| 修改 | `src/frontend/src/systems/survival/campCritterWork.ts` | 195 |
| 修改 | `src/frontend/src/systems/survival/iceFishing.ts` | 182 |
| 修改 | `src/frontend/src/systems/survival/plantRegistry.ts` | 101 |
| 修改 | `src/frontend/src/systems/survival/plantSystem.ts` | 356 ⚠ |
| 修改 | `src/frontend/src/systems/survival/survivalPasses.ts` | 325 ⚠ |
| 修改 | `src/frontend/src/systems/survival/survivalWorldGen.ts` | 227 |
| 修改 | `src/frontend/src/systems/survivalTuning.ts` | 66 |
| 修改 | `src/frontend/src/systems/world/setPieceStamp.ts` | 162 |
| 修改 | `src/frontend/src/systems/world/torchStance.ts` | 120 |
| 修改 | `src/frontend/src/systems/world/worldLayout.ts` | 270 ⚠ |
| 修改 | `src/frontend/src/vfx/particleSimulation.js` | 158 |
| 修改 | `src/frontend/vite.config.js` | 65 |
| 修改 | `docs/HANDOFF.md` | 49 |
| 修改 | `docs/AI_HANDOFF.md` | 153 |
| 移除并迁移 | `.github/workflows/deploy.yml` | — |

## 相关源码摘录

```diff
+ depcruise:budget = node scripts/check-depcruise-budget.mjs
+ check:production = node scripts/check-production-build.mjs
+ scripts/depcruise-budget.json = { "warnings": 38 }
+ Vite base = process.env.VITE_BASE_PATH || "/"
+ Chromium executablePath is set only when an override is supplied.
+ CI Playwright uses list plus per-target HTML reports.
+ Gated Pages publish after verify and e2e.
```

## 已执行测试与结果

| 检查 | 结果 |
| --- | --- |
| typecheck / fix / check | 通过，Biome 447 files |
| depcruise / depcruise:budget | 通过，0 errors / 38 warnings |
| knip | 通过，exit 0，无问题 |
| test | 374/374 |
| build / check:production | 默认根路径与 Pages 子路径均通过，无测试 Hook |
| test:smoke | 内置 Chromium 1/1，最终 6.0 秒 |
| E2E 分片发现 | 32/30/30，已与未分片的 92 项逐项比对 |
| LDtk / 平衡数据 | 19/19，0 critical / 0 warning |
| actionlint / git diff --check | 通过 |
| 预算正反例 | 等于预算、下调通过，超额、error、上调及非法报告失败 |
| Pages 生产浏览器预览 | /my-codex-game1/ 两模式可用，36 个资源均带前缀，无 404 或 console/pageerror |

最初的 Windows 自管 Vite 冒烟用例通过，关闭等待阶段结束后报告也成功写出。最终以 `E2E_BASE_URL` 使用受控 Vite 服务复验，并明确清除 Chrome 路径覆盖。截图与 HTML 位于 `.cache/smoke-regression/headless-smoke.png` 和 `.cache/playwright-report/smoke/index.html`。

待确认 GitHub 托管 Ubuntu 的实际全量分片、PR 评论和部署上传。Pages 工作流需要仓库 Pages 源设为 GitHub Actions；本轮验证了本地预览。完整 E2E 在本轮做了分片发现校验和 Pages 浏览器实跑，全部 92 项与开发 Adventure 留给托管执行。
