# Antigravity · 2026-12-01 P1b 反击系统拆分与无头验证闭环

- **任务**：执行 P1b：将 637 行的 `systems/combat/riposte.ts` 拆分为 `riposteTell.ts` + `riposteState.ts` + `riposte.ts`；补齐 `tests/riposte.test.ts` 确定性边界单测；新增受 `VITE_EXPOSE_TEST_HOOKS=true` 门控的只读测试 Hook 与 `pnpm.cmd test:smoke` 无头冒烟脚本，并核验默认生产构建零泄露。
- **基线提交**：`276cb65e06b18e5f493a2d936c58e0fcd2d469a1`。
- **本轮改动**：新增 `systems/combat/riposteTell.ts`（202 行）、`systems/combat/riposteState.ts`（166 行）、`game/dev/testHooks.ts`（47 行）、`tests/e2e/headless-hook.smoke.spec.ts`（58 行）；修改 `systems/combat/riposte.ts`（637 → 348 行）、`game/createGame.ts`（+10 行条件动态导入）、`tests/riposte.test.ts`（+108 行，新增 4 个单测）、`playwright.config.ts`（新增 `smoke` 目标）、`package.json`（新增 `test:smoke`）；更新 `docs/HANDOFF.md` 与本文件。
- **复现步骤**：依次运行 `pnpm.cmd typecheck`、`pnpm.cmd check`、`pnpm.cmd depcruise`、`pnpm.cmd knip`、`pnpm.cmd test`、`pnpm.cmd build`、`$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'; pnpm.cmd test:smoke` 与 `pnpm.cmd test:e2e`。
- **验收标准**：`riposte` 判定窗口/数值与重构前 100% 等价；单测 374/374 通过；`dist/assets/*.js` 彻底剥离 `__EMBERWOOD_TEST__`；`test:smoke` 零 console/pageerror 并产出截图；Chrome E2E 92/92 通过。
- **验证结果**：
  - `pnpm.cmd typecheck`：PASS；`pnpm.cmd check`：PASS（441 files）
  - `pnpm.cmd depcruise`：PASS（458 modules / 1,684 deps，**0 errors**，62 warnings）
  - `pnpm.cmd knip`：0 unused files / deps / devDeps（70+ 既有业务导出保留，exit 1）
  - `pnpm.cmd test`：PASS（**374/374**，+4 tests）
  - `pnpm.cmd build`：PASS（`dist/assets/*.js` 扫描 `__EMBERWOOD_TEST__|installTestHooks|uninstallTestHooks` 为 `[]`）
  - `pnpm.cmd test:smoke`：PASS（**1/1**，8.9s，截图 `.cache/smoke-regression/headless-smoke.png`）
  - `pnpm.cmd test:e2e`（Chrome）：PASS（**92/92**，9.1m）
- **待验与下一步**：`riposte.ts` 目前 348 行，可在 P2 初期将 `lungeForRiposte`/`finishRiposteStrike` 拆出为 `riposteStrike.ts` 使其严格 ≤300 行；下一步进入 **P2**（拆分 `EnemyManager.ts`/`GameScene.ts`/`CombatMotionVfxLayer.ts` 并削减剩余 59 条循环依赖）。

# Antigravity · 2026-12-01 P1a 违规依赖切断与桶循环消解

- **任务**：执行 P1a（暂不动 `riposte.ts` 与 `VITE_EXPOSE_TEST_HOOKS`）：切断 `systems/survival.ts -> game/dev/devTools.ts`、剥离 `weatherRenderer.ts` 与 `survivalTuning.ts` 的浏览器 API 耦合、消除 `systems/world/darkness.ts -> @/core` 桶导入并在 `.dependency-cruiser.cjs` 加锁。
- **基线提交**：`5124fd93b76f1de677f20aea8ddcdb62886e1590`。
- **本轮改动**：新增 `core/devFlags.ts`、`game/atmosphere/weatherRenderer.ts`、`game/dev/worldTuningHotReload.ts`；修改 `systems/survival.ts`、`game/dev/devTools.ts`、`systems/survival/weatherRenderer.ts`、`systems/survivalTuning.ts`、`main.tsx`、`survival/survivalEntryImports.js`、`systems/world/darkness.ts`、`.dependency-cruiser.cjs`；更新 `docs/DEPENDENCY_TOPOLOGY.md`、`docs/HANDOFF.md` 与本文件。
- **复现步骤**：依次运行 `pnpm.cmd typecheck`、`pnpm.cmd check`、`pnpm.cmd depcruise`、`pnpm.cmd knip`、`pnpm.cmd test`、`pnpm.cmd build`、Chrome `pnpm.cmd test:e2e` 及 `node tests/lighting-stress.mjs chromium 0`（对 Vite 4196）。
- **验收标准**：`systems/` 零 `game/` 导入、零 `core/index.ts` 或 `core/commands.ts` 导入；`weatherRenderer.ts` 与 `survivalTuning.ts` 零浏览器 API；全部门禁、单测、E2E 与光照视觉检查通过。
- **验证结果**：
  - `pnpm.cmd typecheck`：PASS；`pnpm.cmd check`：PASS（438 files）
  - `pnpm.cmd depcruise`：PASS（455 modules / 1,672 deps，**0 errors**，总警告 98 → **60**，`warn-circular-runtime` **94 → 57**）
  - `pnpm.cmd knip`：**0** unused files / deps / devDeps（unused exports 71 → 70）
  - `pnpm.cmd test`：PASS（370/370）；`pnpm.cmd build`：PASS
  - `pnpm.cmd test:e2e`（Chrome）：PASS（**91/91**，9.0m）
  - `node tests/lighting-stress.mjs chromium 0`：PASS（WebGL1 D3D11 全角色/地形光照响应正常）
- **待验与下一步**：未跑 `lighting-stress.mjs` 多轮压测与 Firefox/WebKit E2E；待用户确认并提交 P1a 后执行 **P1b**（拆分 `riposte.ts` + 固定种子单测 + `VITE_EXPOSE_TEST_HOOKS` 无头冒烟）。

# Antigravity · 2026-12-01 P0b 模板死代码清扫与全量 E2E 验证

- **任务**：在 P0 门禁基础上执行受控 P0b 清理：删除 53 个不可达模板文件（shadcn UI、ICP `backend.ts`、`use-mobile.tsx`、`lib/utils.ts` 等）与 59 个未使用模板依赖（54 runtime + 5 dev），保留 4 个独立测试脚本清单并在 `knip.json` 妥善配置，保守保留业务模块导出/类型，运行全量门禁与 Playwright 冒烟测试。
- **基线提交**：`c72eb9e4faf9abfaa9f469206b38cb365632bdf1`（承接本会话 P0 改动）。
- **本轮改动**：删除 `src/frontend/src/{components/ui/*,components/InternetIdentity.tsx,hooks/use-mobile.tsx,lib/utils.ts,backend.ts,backend.d.ts,declarations/backend.did.*}` 共 53 个文件（-6,248 行）；精简 `src/frontend/package.json`（-58/+1，保留 `@icp-sdk/core` 供 `vite.config.js` `dedupe`）与根目录 `package.json`（移除 `@dfinity/pic`、`@icp-sdk/core` 与废弃 `pnpm.overrides`）；`pnpm.cmd install` 更新 `pnpm-lock.yaml`；更新 `knip.json`（将 `tests/lighting-stress.mjs`、`tests/run-ldtk-test.mjs` 写入 `entry`，`tests/e2e/*.e2e.ts` 写入 `ignore`，`@swc/core` 写入 `ignoreDependencies`）；更新 `docs/DEPENDENCY_TOPOLOGY.md`（补充 `depcruise` 94 条 `warn-circular-runtime` Top 3 枢纽统计）、`docs/HANDOFF.md` 与本文件。
- **复现步骤**：依次运行 `pnpm.cmd typecheck`、`pnpm.cmd check`、`pnpm.cmd depcruise`、`pnpm.cmd knip`、`pnpm.cmd test`、`pnpm.cmd build` 与 `$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'; pnpm.cmd test:e2e`。
- **验收标准**：无任何业务代码与 4 个独立测试脚本被误删；`typecheck`/`check`/`depcruise`/`test`/`build`/`test:e2e` 全部通过；`knip` 无未用文件与未用依赖；汇总 `warn-circular-runtime` Top 3 枢纽文件。
- **验证结果**：
  - `pnpm.cmd typecheck`：PASS
  - `pnpm.cmd check`：PASS（Biome 435 files）
  - `pnpm.cmd depcruise`：PASS（452 modules / 1,667 deps，**0 errors**，98 warnings）
  - `pnpm.cmd knip`：**0** unused files、**0** unused dependencies、**0** unused devDependencies；保留 71 unused exports / 42 unused types（另有 3 unlisted `vite`、2 binaries、4 `verifyKeyboard.browser.js` URL 导入，exit 1）
  - `pnpm.cmd test`：PASS（370/370）
  - `pnpm.cmd build`：PASS
  - `pnpm.cmd test:e2e`（Chrome）：PASS（**91/91**，耗时 9.7m）
- **待验与下一步**：等待用户确认 4 个独立测试脚本的后续去留（保留手动或并入自动化），以及确认是否进入 **P1**（斩断 `systems/survival.ts -> game/dev/devTools.ts`、打破 `darkness.ts -> @/core` 桶循环依赖、拆分 `riposte.ts` 并接入 `VITE_EXPOSE_TEST_HOOKS`）。

# Antigravity · 2026-12-01 P0 架构门禁与基线盘点

- **任务**：在只读架构审计之后执行 P0（将项目架构铁律合入 `AGENTS.md`，接入 `dependency-cruiser` 单向依赖守护与 `knip` 死代码基线检查，并生成 `docs/DEPENDENCY_TOPOLOGY.md` 拓扑摘要；本轮不删除模板死代码，不改任何游戏运行时逻辑）。
- **基线提交**：`c72eb9e4faf9abfaa9f469206b38cb365632bdf1`（保留工作区原有未跟踪 `.github/workflows/check.yml`、`Emberwood-AI-Source.md`、两个 ZIP 与 `output/`）。
- **本轮改动**：修改 `AGENTS.md`（+22/-0）、`package.json`（+5/-0，新增 `depcruise`、`knip` 脚本及 `dependency-cruiser`、`knip`、`@swc/core` 开发依赖）、`pnpm-lock.yaml`；新增 `.dependency-cruiser.cjs`（82 行）、`knip.json`（22 行）、`docs/DEPENDENCY_TOPOLOGY.md`（43 行）；更新 `docs/HANDOFF.md` 与本文件。
- **复现步骤**：仓库根目录依次执行 `pnpm.cmd typecheck`、`pnpm.cmd check`、`pnpm.cmd depcruise`、`pnpm.cmd test`、`pnpm.cmd build`、`pnpm.cmd knip`。
- **验收标准**：`depcruise` 正确解析 `typescript@7.0.2` 项目与 `@/` 路径别名（通过 `@swc/core`），`error` 规则 0 违例且精确捕获已知 `warn` 技术债；`typecheck`/`check`/`test`/`build` 全数通过，游戏零回归；`knip` 输出完整死代码基线。
- **最小差异摘要**：
  - `.dependency-cruiser.cjs`：硬性阻断 `core/systems` 引入 `phaser`/`react`/`components`/`survival` 或反向导入 `game/`（仅 `systems/survival.ts -> game/dev/devTools.ts` 暂列为 `warn` 豁免），并将 `vfx/entities -> game` 与 `circular` 标为 `warn`。
  - `knip.json`：配置根工作区测试/工具入口与 `src/frontend` 入口（`main.tsx`、`survival/main.js`、`survivalEntry.tsx`）。
- **验证结果**：
  - `pnpm.cmd typecheck`：PASS
  - `pnpm.cmd check`：PASS（484 files）
  - `pnpm.cmd depcruise`：PASS（550 modules / 1,850 deps，**0 errors**，98 warnings：1 条 `survival->game`、3 条 `vfx/entities->game`、94 条 `circular`）
  - `pnpm.cmd test`：PASS（370/370）
  - `pnpm.cmd build`：PASS（Vite 生产构建 + `copy:env` 成功）
  - `pnpm.cmd knip`：按预期因未删模板代码退出 1，报出 55 unused files、54 unused deps、5 unused devDeps、71 unused exports、42 unused exported types（仅 1 条 `.css` 提示）。
- **待验与后续项**：Playwright E2E 本轮未重跑（未改业务源码）；待用户确认模板死代码清理范围（是否保留 `backend.ts` / `@icp-sdk/*`），随后进入 P1（斩断 `survival.ts -> devTools.ts`、拆分 `riposte.ts`、接入 `VITE_EXPOSE_TEST_HOOKS` 冒烟）。

# Codex · 2026-11-30 Batch 7 累计源码合并并提交

- **任务**：用户选择方案 2：合并 `Emberwood-Batch-7-Source.zip` 的累计功能，保留本地确定性雪地变体及已提交的风速扰动，验证后创建英文 Git 提交；不推送。
- **基线提交**：本地 `91210b188149a2e4205f47f83cf23476ac1a4861`；ZIP 从其父提交 `e5a4532` 累计发展，没有 Git 元数据，不能整包覆盖工作区。
- **进入时未提交改动**：雪地 PNG 接入、四帧变体、原创贴图主稿、离线验证工具及四份交接文档。无关 `.github/workflows/check.yml`、`Emberwood-AI-Source.md`、`Emberwood-game-source-19a5270.zip`、`Emberwood-game-source-e5a4532.zip` 保留且不纳入提交。
- **本次改动**：按共同基线逐文件合并矿区图集/JSON、DawnLike 冰霜宝箱及署名、火把姿态提示、户外小径薄雪与存档、粒子预算、带种子阵风、小径接缝、事件驱动横斩高光、Adventure 整数缩放与飘雪视差。重叠的 `worldTexture.ts`、`weatherRenderer.ts` 手动融合；保留本地 BootScene、雪地渲染链及原 `drift`。补齐薄雪核心累计逻辑，恢复 ZIP 删除的旧 `syncHeroSlash` 接口。
- **复现步骤**：根目录执行 `pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd test`、`pnpm.cmd build`；开发服务器在 `src/frontend` 启动 Vite 4193 后运行 `node tools/terrain-art/verify.mjs batch7` 和 `node tools/terrain-art/verifyBatch7.mjs`。生产预览运行新 viewport 用例以及 game/adventure-guidance/eternal-hud/eternal-loadout-keyboard/survival-provisions 六份 smoke spec。
- **验收标准**：累计功能不覆盖已验证的本地改动；同坐标雪地四帧选择与法线一致且重载稳定；原 VFX 公开方法保留；旧存档缺少 `trailSnow` 时按 0 恢复；整数缩放、窄屏回退与标题/Eternal 还原正确；所有验证无非预期浏览器错误；英文提交且不包含无关文件、不推送。
- **交付状态**：已完成合并及源码验证，最终测试结果、最小摘录和明确待验项见本文末尾；提交标识以 Git 日志为准，避免将尚未生成的提交 hash 写入自身。
- **阅读约定**：下方历史各轮的基线、测试数量、zoom 3 截图及“未提交”状态属于当时记录，不代表本次合并后的最终状态；当前 Adventure 为原生 400×225、相机 zoom 1、CSS 整数倍率。

# Codex · 2026-11-30 少量确定性雪地变体

- **任务**：用户要求“增加少量确定性变体”；在已接入的 Adventure 原创雪地 PNG 上打散重复纹样，不扩展到 Survival 或冻土。
- **基线提交**：`91210b188149a2e4205f47f83cf23476ac1a4861`。进入本轮时已有未提交的 PNG 加载配置、贴图主稿、离线工具和四份交接文档；另有无关 CI/Markdown/ZIP，全部保留。
- **本轮未提交改动**：新增 `game/textures/snowVariants.ts`、`snowVariantTextures.ts`、`tests/snowVariants.test.ts` 和 `tools/terrain-art/verifyVariants.mjs`；修改 `terrainTextures.ts`、`worldTexture.ts`、`world/WorldView.ts`、`ElementSurfaceView.ts` 与既有截图验证脚本；更新工具 README、本文件、HANDOFF、架构审查和 MVP 清单。未提交、未推送。
- **复现步骤**：在 `src/frontend` 启动 Vite `--host 127.0.0.1 --port 4193 --strictPort`；仓库根按工具 README 运行 `verify.mjs single`（WebGL）与 `verify.mjs variants`（默认四路径）。查看 `.cache/terrain-art/variants-comparison.png`，左单图、右变体，上白天、下夜晚。也可从标题进入 Adventure → New Game / Continue 后刷新继续检查同一位置。
- **验收标准**：总计四帧且色板、透明度与两像素边缘不变；同一地图种子/瓦片坐标固定选择，不消耗玩法 RNG、不增加存档字段；WebGL 与 Canvas 选择一致；每帧法线与 diffuse 对齐；PNG 缺失仍能运行；昼夜/火把及重载无回归。
- **结果**：原图、两种内区偏移、一种安静内区组成 64×16 图集；原 `terrain-snow` 16×16 与外部接口保留。固定 seed 42 的 7,327 块雪地相关瓦片使用全部四帧，分布为 1779 / 1774 / 1900 / 1874；真实重载后逐项一致。
- **验证摘要**：四路径 12 张昼夜/熄火截图与单图基线 3 张均通过；无非预期 console/pageerror；Canvas 和关闭法线各 5,207 块逐像素匹配。全量单测 366/366、生产浏览器 3/3、typecheck/fix/build 通过。最小差异、证据和待验项见末尾。

# Codex · 2026-11-30 Adventure 雪地 PNG 接入与昼夜验证

- **任务**：用户确认先在 Adventure 检查雪地材质与冷暖火把效果；将上一阶段的原创雪地 PNG 接入现有加载入口，完成固定种子、坐标与镜头的真实昼夜对比。
- **基线提交**：`91210b1`；保留已有风雪、Antigravity/Codex 代码。进入本轮时已有未提交的贴图源、离线导出工具与交接文档，以及无关未跟踪 CI/Markdown/ZIP。
- **本轮未提交改动**：修改 `game/scenes/BootScene.ts` 的雪地文件配置；新增运行时 `public/assets/tiles/snow.png` 与 `tools/terrain-art/verify.mjs`；更新工具说明、本交接、HANDOFF、架构审查与 MVP 清单。未提交、未推送。
- **复现步骤**：在 `src/frontend` 启动 Vite `--host 127.0.0.1 --port 4193 --strictPort`；仓库根执行 `node tools/terrain-art/verify.mjs before` 与 `after`。查看 `.cache/terrain-art/day-night-comparison.png` 和各阶段 `results.json`；生产版通过标题进入 Adventure → New Game 或 Continue。
- **验收标准**：雪地 diffuse 与原创 PNG 逐像素一致；仅 WebGL Light2D 生成有效法线；临时输入纹理被释放；PNG 缺失回退程序纹理；固定种子 42、英雄 (456,600)、相机和时段后，白天比夜晚亮、燃烧火把比熄火更亮更暖；生产新游戏和重载通过。
- **范围**：仅接入雪地。冻土原稿保留在美术源目录，不映射为 `scorched` 焦土；未修改 Survival、地形逻辑、JSON 平衡、VFX 接口、依赖或存档版本。
- **验证摘要**：三条基线路径和四条新材质/缺图路径均验证纹理、法线与三种昼夜/火把状态；生产入口回归 2/2；typecheck、fix、build 通过。截图夹具曾因零视觉 dt 留住旧光晕，已改为核心时间冻结但视觉过渡先收敛，避免把夹具问题当作游戏缺陷。最终证据与风险见末尾。

# Codex · 2026-11-30 雪地与冻土原创贴图准备

- **任务**：按用户图片中的第 1 项，先制作两张原创 16×16 雪地/冻土贴图并用 LibreSprite 导出；目标是后续固定种子和镜头检查真实昼夜画面。
- **基线提交**：`91210b1`（风雪视觉层微优化）；保留所有已提交的 Antigravity/Codex 改动。
- **未提交改动**：新增 `docs/art/terrain-masters/tiles.json`、两张 PNG 和 `tools/terrain-art/{export.mjs,README.md}`；更新本交接与 `docs/HANDOFF.md`。既有未跟踪 CI、Markdown 和两个 ZIP 不纳入本轮。未提交、未推送。
- **复现步骤**：运行 `node tools/terrain-art/export.mjs`；查看 `.cache/terrain-art/repeat-preview.png`，左侧雪地、右侧冻土，均为 3×3 平铺并最近邻放大；用官方 LibreSprite v1.3 `--batch --save-as` 重导出美术源目录下的两张 PNG。
- **验收标准**：像素源为原创；两图严格 16×16、不透明且各 3 色；相对边逐像素一致；LibreSprite 导出后 RGBA 与源稿逐像素一致。最终游戏验收另需确定模式，再验证固定场景昼夜、火把与接缝。
- **待确认**：已向用户询问模式。Phaser Adventure 的现成入口是 `BootScene.TERRAIN_FILES`，支持 `snow/scorched/water/ice`，其中 `scorched` 是焦土，并非冻土。Survival 使用独立地表生成器。两张稿件暂不接入任何运行时；不要擅自把冻土映射为焦土。
- **工具与预览边界**：已下载官方 LibreSprite v1.3 便携包到忽略目录 `.cache/terrain-art-tools`，批处理导出均退出 0；已检查脚本生成的 3×3 平铺图。未操作 LibreSprite GUI 平铺模式，也未执行真实游戏浏览器/昼夜验证。未引入游戏依赖、修改存档或 VFX。
- **验证结果**：尺寸/色号/相对边导出检查通过；LibreSprite 导出 PNG 与原稿逐像素一致；`pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd build` 通过，Biome 检查 475 个文件且未修改源码。当前阶段最小差异与待验项见文件末尾。

# Codex · 2026-11-30 Survival 补给与保暖优化

- **任务**：结合 GitHub 高星项目的固定版本实现，修复野外/背包补给的抗寒持续时间、无收益消耗及实际恢复反馈。
- **基线提交**：`b0f595f`；保留 Antigravity 和此前各轮已经验证的改动，包括 Eternal、地形、Survival 营地与存档优化；按用户后续要求一并提交代码、测试及交接文档，不推送。独立 CI 文件及导出 Markdown/ZIP 不纳入。
- **本轮未提交改动**：修改 `survival/farmCareAndFood.js`、`survival/campPackUi.js`，新增 `survival/provisionEffects.js`、`tests/survivalProvisions.test.js` 和 `tests/e2e/survival-provisions.smoke.spec.ts`；更新本交接、HANDOFF、架构审查与 MVP 清单。
- **复现步骤**：正式标题进入 Survival，创建种子 52；用隔离存档准备临界满血/满饱、较长已有抗寒、无收益热药及空快捷栏补给；通过正常右键使用、背包按钮与 Enter 操作，再重新加载检查存档。
- **验收标准**：较短热食不缩短已有抗寒；没有治疗/饱食/保暖实际收益时不扣补给并说明原因；Cozy 的低温、发抖及最低饱食恢复保持；成功只反馈实际恢复与剩余抗寒；背包状态和消费判断一致，成功存档重载不重复扣费。
- **开源依据**：[Mindustry v146 StatusComp.apply](https://github.com/Anuken/Mindustry/blob/v146/core/src/mindustry/entities/comp/StatusComp.java) 对同类状态取较长时长；[Cataclysm-DDA 0.H Character::will_eat / consume](https://github.com/CleverRaven/Cataclysm-DDA/blob/0.H-RELEASE/src/consumption.cpp) 在消费前给出失败原因并仅在成功后产生消费事件。本地实际差值提示为根据这些原则作出的设计，不声称外部项目原样采用此提示；未复制代码或新增依赖。
- **验证摘要**：原生产包五项浏览器回归全部在目标行为处失败；修复后新增定向单测 15/15、全量单测 364/364、Chrome 生产回归 13/13 通过。typecheck、fix、check、build 与 diff 检查通过。最终源码摘录、复现数值和待验项见文件末尾。

# Codex · 2026-11-30 Eternal 补给与键盘优化

- **任务**：继续检查交接待办，联网参考 GitHub 高星项目，修复 Eternal 配装及中途补给的键盘操作和状态恢复。
- **基线提交**：`b0f595f`；保留 Antigravity 已合入的存档、场景与空间网格优化，以及原有未提交的纹理、Survival、Eternal 和 CI 文件。
- **本轮改动**：本轮只修改 `game/ui/EternalPrepPanel.tsx`、`game/input/InputController.ts`，新增 `game/ui/useLoadoutKeyboard.ts` 和 `tests/e2e/eternal-loadout-keyboard.smoke.spec.ts`；另更新交接、架构审查和 MVP 清单。并行出现的 Survival 第 7 批完整保留，不计入本轮。
- **复现步骤**：标题进入 Adventure → Eternal；用 Enter 切换选装模式或全选/清空，用 Space 选装备；战斗取得补给后，以 Enter 打开、Escape 或 Close 关闭，再领取最后一份补给。
- **验收标准**：模式与批量按钮保留焦点；准备和补给面板支持 Space、Tab，导航键不移动或攻击角色；关闭补给回到入口，领完回到 Pause；准备阶段 Escape 仍可暂停，关闭后无残留按键，正常战斗输入恢复。
- **开源依据**：已联网核实 [Phaser](https://github.com/phaserjs/phaser) 约 40.8k stars、[Mindustry](https://github.com/Anuken/Mindustry) 约 30k stars；星数仅为查询时快照。采用 [Godot 键盘焦点与游戏输入分离原则](https://github.com/godotengine/godot-docs/blob/master/tutorials/ui/gui_navigation.rst)，并核对 [Phaser 3.90.0 的键盘捕获](https://github.com/phaserjs/phaser/blob/v3.90.0/src/input/keyboard/KeyboardManager.js)与 [Key.reset](https://github.com/phaserjs/phaser/blob/v3.90.0/src/input/keyboard/keys/Key.js)。本地实现未复制外部代码，未增加依赖。
- **改动结果**：模式与批量按钮保留焦点；Space 能正常选装；补给打开、关闭及领完后的焦点正确恢复；界面焦点期间清空游戏按键，释放后不残留移动。准备阶段 Escape 直接调用既有暂停命令，避免短按在两帧之间丢失。
- **验证摘要**：修复前五项回归均在目标行为处失败；修复后开发版六项通过，连续两份补给另测通过；349/349 单测、typecheck、fix、check、build 通过。生产版浏览器验收、最小差异和待验项见文件末尾的本轮记录。

# Codex · 2026-11-30 每日优化第 7 批（Survival 夜间营地）

- **任务与基线**：HEAD `b0f595f`，开始前已交付 24 项。本批只改睡觉、农田状态推进和营火互动；并行纹理保持原样，未 Git 提交、未推送。
- **复现与验收**：从 Survival 正式入口开种子 52，用隔离浏览器存档安排床、湿麦地及进行中的袭击。真实点击床或营火，再查看存档和提示。不修改真实玩家存档。
- **1. 睡觉照常推进农田湿度**：干夜未成熟小麦的湿度按现有规则下降；若天气会自动浇水，仍按原规则回湿；黑夜不会催熟。真实对比旧版睡醒湿度约 4.96，现为 0，小麦进度均为 7。
- **2. 睡醒反馈真实变化**：晨起显示实际恢复的生命与实际变化的饱食度，保留黎明奖励消息，未改恢复和扣减公式。
- **3. 袭击期间睡不成的原因更清楚**：袭击将至就提示等它结束，已经发生就提示先击败袭击者。不会跳时，不改变判定。
- **4. 营火直接指出烤面包缺什么**：例：只有 1 份小麦时提示再缺 1 份，指向营火选项，失败不扣材料。
- **开源参考**：[Minetest Game 的湿土与光照作物规则](https://github.com/luanti-org/minetest_game/wiki/Farming)、[Cataclysm-DDA 区分不安全的睡眠场景](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/data/core/help.json)和[列出配方实际缺料](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/requirements.cpp)。仅借鉴做法。
- **改动**：`farmHandActions.js` 200 行，`survivalEntryFarmTick.js` 85 行，`farmPlotClock.js` 14 行，`survival-sleep-and-hearth.smoke.spec.ts` 87 行，`survivalFarmPlotClock.test.ts` 32 行。Phaser、存档字段、数值和 VFX 接口不变。
- **验证与风险**：旧生产版 0/4，新生产版 4/4，另外 4 个既有营地用例无回归；定向 Biome、全树只读 check、typecheck、单测 349/349、隔离构建通过。天气自动浇水由单测覆核；未跑整夜自然等待和最新版全部浏览器矩阵。今日累计 28/40。

# Codex · 2026-11-30 每日优化第 6 批（Eternal 准备与触屏）

- **任务与基线**：开始时本地 `3f4dfaa`，验收前 Antigravity 独立合入 `b0f595f`，本批之前已交付 20 项。仅修改两个界面文件并新增四个浏览器回归，不暂存、不提交、不推送。保留其他人的存档、场景、纹理、空间网格及测试改动。
- **复现/验收**：真实主界面进入 Adventure → Eternal，先用键盘完成装备准备，再用触屏进入战斗。验证初次开局、失败后重开，标准与自由选装，以及实际输入到战斗的通路。
- **1. 手机端可战斗**：Eternal 战斗复用原有方向、攻击和冲刺控件，准备、暂停和结算不显示；仍遵守设备检测、左右手与可见性设置。
- **2. 开局和重开可直接用键盘**：准备面板取得焦点；按 Tab 进入标准/自由选装，不必从整个 HUD 重找。
- **3. 选装备后保留键盘位置**：按 Enter 选择/取消装备不会丢焦点；鼠标和触屏仍延续原有处理。
- **4. 补给信息与实际发放一致**：两种选装模式都列出 Baked Berry Cake ×2、Bandage ×2、Snow Herb Salve ×1，从现有物品表与发放数据读取，不再把烘焙莓果蛋糕写成浆果。
- **开源参考**：[Mindustry 的移动输入](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/input/MobileInput.java)、[Godot 的初始与键盘焦点](https://github.com/godotengine/godot-docs/blob/master/tutorials/ui/gui_navigation.rst)。只借鉴控制和导航原则。
- **代码与边界**：`EternalPrepPanel.tsx` 219 行，`GameUi.tsx` 55 行，`tests/e2e/eternal-prep-access.smoke.spec.ts` 54 行；Phaser、VFX、接口、存档和进程内输入契约不变。
- **验证**：老生产包 0/4，隔离生产包 4/4；另用真实 Chrome 手机模拟确认连续方向产生坐标变化、点击攻击产生挥击、点击 Dash 产生正常冲刺输入；真实结算入口按 Enter 重开，焦点正确回到准备面板。定向 Biome、全树只读 check、typecheck、隔离生产打包通过；全量单测并行运行时旧流场 1 ms 计时断言波动，停止浏览器后 346/346 通过。今天累计 24/40；未跑本版全浏览器矩阵或真实手机。

# Antigravity 合入 · 累计优化包（含第 1–5 批 core/game/systems 优化与存档重用）

- **任务**　将用户上传的累计源码包 `emberwood-optimize-and-extend_(1).zip` 中相对当前工作区有实质新增/改动的 10 个源码文件与 4 个单元测试文件无冲突合入 `d:\Codex-Antigravity`，保留 Codex 在 `survival/`、`game/textures/`、`systems/eternal/` 等处的既有未提交改动，并修复 `tests/survivalBatch5a/c/d/e.test.js` 中缺少 `toDataURL` 的 Canvas stub 导致的同进程模块缓存污染。
- **基线提交**　本地 HEAD `3f4dfaa`（核实目标 10 个文件自 `19a5270` 至 `3f4dfaa` 期间均无冲突改动）。
- **合入文件清单**：
  - 源码（10 个）：
    - `src/frontend/src/core/save.ts`（444 行 ⚠）：主备槽按原文重用 JSON 解析缓存、跳过重复备份写入、小型导入 UTF-8 上界快速路径、生存遭遇进度 `Set` 保序去重。
    - `src/frontend/src/game/feedback/CombatFeelController.ts`（215 行）、新增 `CombatHudMarkers.ts`（200 行）、新增 `FloatingCombatText.ts`（117 行）、`InputBuffer.ts`（86 行）。
    - `src/frontend/src/game/scenes/GameScene.ts`（404 行 ⚠）、新增 `GameSceneView.ts`（127 行）、`src/frontend/src/game/ui/uiSync.ts`（50 行）。
    - `src/frontend/src/systems/world/elementGrid.ts`（381 行 ⚠）、`src/frontend/src/systems/world/lightGrid.ts`（372 行 ⚠）。
  - 新增单测（4 个）：`tests/elementGridSnapshot.test.ts`（49 行）、`tests/lightGridViewport.test.ts`（43 行）、`tests/saveSlotReuse.test.ts`（112 行）、`tests/sceneInputBuffer.test.ts`（41 行）。
  - 测试稳定性修复（4 个）：为 `tests/survivalBatch5a.test.js`、`5c`、`5d`、`5e` 的 Canvas stub 补齐 `toDataURL: () => "data:image/png;base64,"`，消除与 `survivalBatch4b`/`5b` 共用 `itemSprites.js` 缓存时的顺序敏感失败。
- **复现步骤**　依次执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，并定向复测 `node tests/run-unit-tests.mjs tests/spatialRuntime.test.ts tests/elementGridSnapshot.test.ts tests/lightGridViewport.test.ts tests/saveSlotReuse.test.ts tests/sceneInputBuffer.test.ts`。
- **验收标准**　Biome、TypeScript、生产构建与新增回归测试全部通过，且不回滚 Codex 既有工作区改动。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：472 文件通过，0 错误（`No fixes applied`）。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
  - `pnpm.cmd test`：全量 346 条中 345 通过，1 条失败为既有的负载敏感计时用例 `tests/spatialRuntime.test.ts:281`（并发负载下 `max=5.206 ms`）。
  - 定向复跑 `spatialRuntime.test.ts` + 4 个新合入单测：19/19 全部通过（`spatialRuntime` 单次流场重算 `p50=0.045ms, p95=0.142ms, max=0.834ms`）。
- **尚待核验**：本轮未重跑 Playwright 浏览器 E2E 套件（`tests/e2e/`）及真机移动端保存耗时/内存峰值；工作区改动尚未 `git commit`。

# Codex · 2026-11-30 每日优化第 5 批（Survival 家畜与营地时间）

- **任务、基线与隔离**：本地 HEAD `3f4dfaa`。此前 16 项已交付，未提交。既有的地形纹理与测试改动校验值保持不变；本批没有提交或推送。
- **复现与验收**：在隔离 Chrome 从正式入口创建种子 52。通过测试专用存档布置家畜、床和夜晚时间，再用真实游戏点击验证；不修改玩家存档。
- **1. 家畜喂养**：喂鸡或绵羊时显示消耗的 1 Wheat 和对应产物等待时间；再次互动会正确显示剩余秒数，不重复扣除。
- **2. 家畜产物**：明确指出掉落的是几个鸡蛋或 1 份羊毛，以及走近即可拾取。提示和掉落共用同一数量，包含喂食槽的鸡蛋加成。
- **3. 白天躺床**：反馈改为离可睡觉的夜幕还有多少秒；白天仍不跳时。已有的袭击限制不变。
- **4. 普通夜晚提示**：无袭击的傍晚显示距入夜还有几秒，夜间显示距天亮还有几秒；计划中或进行中的袭击信息优先，和平模式仍保留原提示。
- **开源参考**：[Cataclysm-DDA 的动物交互](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/monexamine.cpp)、[Minetest Game 的时段睡眠判定](https://github.com/luanti-org/minetest_game/blob/master/mods/beds/functions.lua#L292-L310)。仅借鉴根据当前状态给出反馈的做法。
- **最小改动**：`farmCareAndFood.js` 159 行；`farmHandActions.js` 185 行；`timeAndWeather.js` 233 行；`tests/e2e/survival-camp-rhythm.smoke.spec.ts` 94 行。倒计时只读 `dayTime`、`dailyClock` 及现有喂食计时；现有数值、存档、公开接口、Phaser 和 VFX 不变。
- **测试与待查**：定向 Biome 写入、全树只读 `check`、`typecheck`、`test` 336/336、`build`、Chrome 4/4 通过。核对喂两次只扣 1 Wheat、拾取 2 Eggs 后写入存档、白天点床不跳时、无袭击傍晚/入夜提示和袭击优先级。未跑最新版全浏览器矩阵、真实移动端或完整的自然昼夜。今日累计 20/40。

# Codex · 2026-11-30 持续优化第 4 批（Survival 返营与读档）

- **基线**：Windows 本地 HEAD `3f4dfaa`；已交付前三批和另外一组纹理改动保留。未 Git 提交或推送。
- **1. 重开倒下的存档会恢复返营界面**：不再加载成满血并跳过返营，也不会因为饥饿直接在复活后再次倒下。按下返营才扣木，之后再次刷新不重复结算。
- **2. 返营前后明确显示实际木材代价**：仍按原取整规则计算；3 木材没有损失，8 木材损失 2，不再不分数量一律提示损失。
- **3. 返营可用键盘直接操作**：倒下时聚焦返营按钮，Enter 确认；返回游戏后焦点回到 Pause，不滞留在隐藏按钮。
- **4. 存档坐标受阻时挪回营地但保留生命**：活着的角色存档落在墙内，安全移回营地时保持原 HP，不再额外获得满血。
- **文件**：`hudOverlay.js`（129 行）、`survivalEntryModeChange.js`（171 行）、`survivalEntryModes.js`（155 行）、`campReturnWoodLoss.js`（3 行）、`tests/e2e/survival-camp-return.smoke.spec.ts`（86 行）。
- **参考**：[Luanti 5.18.0 分离死亡和重生阶段](https://github.com/luanti-org/luanti/blob/5.18.0/doc/lua_api.md#L6147-L6154)；[W3C 键盘焦点指引](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)。
- **复现与验证**：Chrome 通过实际标题入口创建并重新进入种子 52。用隔离存档分别复现已倒下、临界饥饿、墙内低血量。正常键盘/按钮返营并检查存档；不修改真实玩家存档。
- **最小差异**：根据载入的 HP 分开显示倒下 UI 和活人坐标修复；使用同一内部函数计算提示和扣费，保留 75% 向上取整。客户端存档字段、Phaser、VFX 和公共接口不变。
- **结果**：旧生产构建 0/4、新生产 Chrome 4/4。定向 Biome、全仓只读 check、typecheck、test（336/336）、build 均通过。外部纹理文件校验和未改变。 今日累计 16/40。另行自然开垦、播种、浇水、收获，保存小麦 2→4，刷新后仍 4；这是复测，不计入改进。未跑全量浏览器套件和真实移动端。

# Codex · 2026-11-30 持续优化第 3 批（Survival 种植）

- **任务与基线**：本地 HEAD `3f4dfaa`；保留此前已交付的 Eternal、Survival 改动与独立的未跟踪文件。本批未暂存、未提交、未推送。
- **1. 空耕地可以用 E 播种**：用手指向已开垦且没种植的格子时，键盘 E 和原先点击一样走现有播种流程；仍检查距离、种子、其他种植占用。Shift 砍伐、当前工具、访客、钓鱼点和遗迹交互优先级保留。
- **2. 开垦完成提示下一步**：不再显示难懂的占位翻译，直接说明点击该格子或按 E 播种。
- **3. 查看小麦会说明土壤是否需要水**：保留实际进度，根据湿度显示土壤湿润或要用 Watering Can，收获仍按原规则。
- **4. 浇水回执说明何时生长**：向小麦成功浇水后，说明水分与白天必须同时满足。短时间重复浇水继续给出“土壤已经湿润”，不会多耗水。
- **文件**：`combatInteract.js`（164 行）、`survivalEntryCombat.js`（101 行）、`farmHandActions.js`（184 行）、`farmTerrainTools.js`（205 行）、`tests/e2e/survival-farming-first-steps.smoke.spec.ts`（78 行）；另更新两份交接。
- **开源参考**：[Cataclysm-DDA 情境式耕地交互](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/EXAMINE.md)；[Minetest Game 播种判定](https://github.com/luanti-org/minetest_game/blob/master/mods/farming/api.lua#L124-L178)与[湿度和光照门槛](https://github.com/luanti-org/minetest_game/blob/master/mods/farming/api.lua#L181-L223)。只借鉴交互规则和反馈设计，未引入依赖。
- **复现**：生产 Chrome 从标题进入 Survival 的种子 52，选择手，在出生点西面开垦；分别用鼠标和 E 播种。检查干燥小麦后选择 Watering Can 浇水，核对两次操作只扣一次水。
- **最小改动**：Survival 键盘的手交互分支委托给现有 `tapTerrain`；新版提示读取已有 `plot.growth` 和 `plot.water`。未改变 Phaser 3.90.0、VFX、存档、门面接口和耕种数值。
- **结果**：旧生产构建 0/4、新生产 Chrome 4/4；fix、typecheck、test（334/334）、build 全通过。 验收期间工作区出现两份地形纹理改动，不属于本批，不计入数量；继续写代码前先确认工作区无并行编辑。 今日累计 12/40。未验证自然首夜、移动真机、全量浏览器套件。

# Codex · 2026-11-30 持续优化第 2 批（Survival）

- **任务与基线**：Windows `D:\Codex-Antigravity`，本地 HEAD `3f4dfaa`。保留已交付的 Eternal 第 1 批与三个既有未跟踪文件；本批未暂存、未提交、未推送。
- **1. 背包显示实际合成缺口**：以当前库存和配方成本为准，只列尚缺材料和数量。绷带缺羊毛时显示 `Need Wool ×1`；耗尽小麦后，种子配方禁用并显示 `Need Wheat ×1`。
- **2. 指明锁住配方的营地设施**：例如木炭块从 `YesCharcoal Kiln` 改为 `Build Charcoal Kiln`，设施、科研、营火、距离和独有物品的判定顺序不变。
- **3. 标明当前合成项目**：活动配方的按钮显示 `Crafting…`，状态行用 `Crafting <物品名>…`；完成后重绘为可用或正确阻塞，不改变合成时间与扣费时机。
- **4. 蓝图显示实际建材缺口**：沿用已有的选材和替代成本判定，床的蓝图会列出实际缺少的木材、羊毛；库存足够的木地板仅显示原成本。未修改放置验证或扣费。
- **文件**：`campCrafting.js`（220 行）、`campPackUi.js`（163 行）、`hudQuickbar.js`（188 行）、`materialShortfall.js`（10 行）、`tests/e2e/survival-crafting-guidance.smoke.spec.ts`（85 行）；另更新两份交接。原门面与 VFX 接口、存档格式、Phaser 3.90.0 不变。
- **参考**：[Cataclysm-DDA 缺失需求计算](https://github.com/CleverRaven/Cataclysm-DDA/blob/0463030/src/requirements.cpp#L594-L627)及[重复合成时的库存检查](https://github.com/CleverRaven/Cataclysm-DDA/blob/0463030/src/crafting.cpp#L440-L458)；[Mindustry v160.8 生产的进行中与完成边界](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/world/blocks/production/GenericCrafter.java#L218-L242)。借鉴判定和反馈思路，未引入依赖。
- **复现**：从标题页进入 Survival，新建种子 52。打开背包核对绷带与木炭块；正常点击种子合成两次，逐次确认存档每次减少 1 小麦并增加 2 种子。另从快捷栏选木材切换床/地板蓝图。
- **最小改动**：`materialShortfall` 只格式化正缺口；`recipeProblem`、蓝图 HUD 仍先按原逻辑检测可用性。活动按钮绑定 `craftJob.id`，实际支付与保存保持在原完成分支。
- **结果**：旧生产构建四项均在目标行为处失败；新生产构建 Chrome 四项通过，`pnpm.cmd fix`、`typecheck`、`test`（334/334）、`build` 全部通过。另用 Chrome 触屏模拟确认木地板仍可放置、耗料并自动保存，无页面错误。 今日累计 8/40。未跑全量浏览器套件、移动实机或完整自然首夜。

# Codex · 2026-11-30 持续优化第 1 批（已验证 4/4）

- **任务与基线**：在本地提交 `3f4dfaa` 上优化 Eternal；原有三个未跟踪文件保留。此前独立交付的触屏建造修复不计入本批。新改动未提交、未推送。
- **1. 战斗 HUD 可读性**：之前开场显示 `Sniping 0`，且将敌人生命倍率与首领倒计时写成含混文案。现在备战有明确指示，实战显示生存时长、击败数、敌人生命倍率和下一波首领倒计时；不到一秒向上取整，避免提前显示 00:00。参考 [Mindustry v160.8 HUD](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/ui/fragments/HudFragment.java#L990-L1055)。
- **2. 补给领取提示**：旧按钮显示 `Replenishment equipment (+)1)`，面板显示 `Sub-election`。按钮及面板现在明确可用次数、只能选择未拥有的装备；领用后的条目名称也清楚。参考 [Mindustry v160.8 配置界面](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/ui/dialogs/LoadoutDialog.java#L80-L106) 中随当前值更新的数量显示。
- **3. 修复末帧漏计击败**：同一帧击败雪鼬后因饥饿阵亡，原结算只显示 0。结算前纳入该帧已发生的击败，同时保留阵亡后不继续刷怪、不掉额外补给、不推进时间的规则。参考 [Mindustry v160.8 的击败事件计数](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/core/Logic.java#L198-L206)。
- **4. 修复无法领取的额外补给**：旧逻辑在只剩一件未拥有装备时仍累加多张补给机会。上限现在取剩余可领装备数；领走最后一件后按钮消失，后续结算点也不再发放无法使用的机会。保留 90 秒节奏和已有可用机会。参考 [Mindustry v160.8 的资源消耗上限](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/ui/dialogs/ResearchDialog.java#L520-L547)。
- **改动范围**：`eternalHud.ts`、`EternalPrepPanel.tsx`、`eternalLoadout.ts`、`eternalDirector.ts`；新增 `eternalTerminalKill.test.ts`、`eternalResupply.test.ts`、`eternal-hud.smoke.spec.ts`。Phaser 3.90.0、原有接口、存档格式、地图与 VFX 不变。
- **复现与验收**：从 Adventure 菜单进入 Eternal，按 Start fighting。新旧构建的浏览器回归验证 HUD；隔离 Chrome 开发版通过测试夹具将时钟设在 90/120/180/270 秒阈值前，再由真实游戏帧触发补给和首领；用实际按钮领取最后一件确认不可用补给消失；用 Space 让击败和饥饿阵亡同刻发生，结算从 0 修正为 1。生产构建另测暂停与设置往返，两个计时保持不变，继续后恢复。
- **结果**：Windows fix、typecheck、test（334/334）、build 全部通过。Chrome 生产 HUD 用例通过；隔离 Chrome 的补给、末帧计分、补给上限和暂停四项探针通过。120 秒阈值确认只生成一名 Mill Overseer。未验证完整自然长局、移动设备或重跑全量浏览器套件。今日已验证 4/40。

# Codex · Batch 5E 主入口收口与 Batch 5 全量复核

- **任务与基线**：在 19a5270 上完成 5A–5E。顺序与入口不变；main.js 仍无导出。前置未跟踪 CI 未触碰；期间出现的源码 ZIP 未纳入改动；未读取 Survival HTML 源文件；未提交、未推送。
- **启动时序**：保留统一的原始依赖加载顺序和顶层调参 await；先同步装配原先提升的回调，再依序执行原有窗口、系统初始化、输入、诊断和 requestAnimationFrame。按模式、移动、玩家帧、天气/生存帧、农场帧划开函数。
- **变更文件和行数**：
- `main.js`：2423 → 54 行
- `survivalEntryActivities.js`：136 行
- `survivalEntryCombat.js`：100 行
- `survivalEntryData.js`：15 行
- `survivalEntryEcology.js`：77 行
- `survivalEntryElements.js`：103 行
- `survivalEntryEnvironment.js`：114 行
- `survivalEntryFarming.js`：156 行
- `survivalEntryFarmTick.js`：94 行
- `survivalEntryFeedback.js`：121 行
- `survivalEntryFrame.js`：52 行
- `survivalEntryHud.js`：86 行
- `survivalEntryImports.js`：208 行
- `survivalEntryLaunch.js`：127 行
- `survivalEntryModeChange.js`：171 行
- `survivalEntryModes.js`：152 行
- `survivalEntryMovement.js`：105 行
- `survivalEntryPlayer.js`：209 行
- `survivalEntryProjects.js`：77 行
- `survivalEntryRenderer.js`：134 行
- `survivalEntrySaveGear.js`：104 行
- `survivalEntrySession.js`：121 行
- `survivalEntryState.js`：130 行
- `survivalEntryTick.js`：178 行
- `survivalEntryWorld.js`：140 行
- `survivalBatch5e.test.js`：99 行
- **关键启动变更**：主模块由 prepareSurvivalEntryData(run) 准备调参回调；同样在顶层 await loadWorldTuning(...)，然后依原顺序装配系统，最后调用 launchSurvivalEntry(run)。
- **接口与复现**：Phaser 3.90.0、VFX 外部接口、存档格式与交互数值未改。用 Windows PowerShell 依序运行 pnpm.cmd fix、pnpm.cmd typecheck、pnpm.cmd test、pnpm.cmd build，再运行 pnpm.cmd run test:e2e。
- **测试结果**：四项必跑命令退出 0。5A–5E 分别通过 327、328、329、330、331 项单测；最终复测 331/331。新增 6 个 node:test 用例。逐一核对 Survival 目录 112 个 JS 和 5 个新单测，117 个文件最长 236 行；本批 72 个源码 JS 的内部导入无环，门面导出无差异。
- **末轮补验**：静态复核发现并修复 5A 地标入口漏传 worldCell，增加点击回归；重跑了完整验收。保留原有工作区改动。
- **浏览器**：最终生产构建 Chrome 端到端 51/51 通过；另用隔离 Chrome 验证 Survival 种子 52、地标增删、背包、暂停/继续、保存按钮，未捕获未处理页面异常。
- **残余风险**：未做逐像素/长局比较。触屏持建筑材料路径中未绑定 solidTerrain 的引用原已存在，为保持零行为差异未改变，宜作独立修复。

---

# Codex · Batch 5D

- **任务与基线**：按地形、人物、敌人、场景、天气、特效和帧编排拆分渲染器，静态动画帧外置 JSON。 基于 19a5270；保留前序批次及原有 CI 改动。
- `renderer.js`：1672 → 160 行
- `rendererCursor.js`：153 行
- `rendererEnemies.js`：134 行
- `rendererFrame.js`：103 行
- `rendererFrameActors.js`：44 行
- `rendererGroundItems.js`：141 行
- `rendererHero.js`：142 行
- `rendererHeroTools.js`：137 行
- `rendererPrimitives.js`：115 行
- `rendererScreen.js`：75 行
- `rendererStructures.js`：100 行
- `rendererSurvivalActors.js`：167 行
- `rendererTerrain.js`：175 行
- `rendererWeatherFx.js`：56 行
- `rendererWildlife.js`：81 行
- `rendererWorldScenery.js`：120 行
- `survivalAnimationFrames.json`：60 行
- `survivalBatch5d.test.js`：123 行
- **外部契约**：工厂单一导出与 31 项返回键不变；相机平滑与抖动缓存保持实例隔离，帧相位按原先顺序调用。
- **复现与验收**：Windows PowerShell 运行 pnpm.cmd fix、pnpm.cmd typecheck、pnpm.cmd test、pnpm.cmd build；node -e 核对本批所有 JS 文件严格小于 240 行。
- **结果**：四条命令均退出 0，单测 330/330；新增用例验证门面键、镜像和缩放 Canvas 指令顺序、动作默认方向及可见格缓存。
- **尚待核验**：尚未进行逐像素比较，雨雪、特效和不同设置下的画面待实机复验。

---

# Codex · Batch 5C

- **任务与基线**：按坐标、地块、指针、动作分派、工具、采收、交互和饮食拆分农事。 基于 19a5270；保留前序批次及原有 CI 改动。
- `farmActionDispatch.js`：117 行
- `farmBuildingTools.js`：112 行
- `farmCareAndFood.js`：160 行
- `farmCoordinates.js`：104 行
- `farmCultivatedTools.js`：150 行
- `farmHandActions.js`：181 行
- `farmHarvest.js`：89 行
- `farmingAndActions.js`：1301 → 191 行
- `farmPlacement.js`：106 行
- `farmPointer.js`：221 行
- `farmTerrainTools.js`：208 行
- `survivalBatch5c.test.js`：149 行
- **外部契约**：原门面单个导出及 46 项返回键不变；原动作 break 路径保留 HUD 刷新与保存顺序，早退仍不保存；私有状态留在每个工厂实例中。
- **复现与验收**：Windows PowerShell 运行 pnpm.cmd fix、pnpm.cmd typecheck、pnpm.cmd test、pnpm.cmd build；node -e 核对本批所有 JS 文件严格小于 240 行。
- **结果**：四条命令均退出 0，单测 329/329；新增测试覆盖锄地、播种、种子用尽、指针状态及 HUD/存档顺序。
- **尚待核验**：未重跑浏览器；基线中触屏持建筑材料分支对未绑定 solidTerrain 的引用未顺手修，保留行为范围，需单独确认修复。

---

# Codex · Batch 5B

- **任务与基线**：拆分生态：静态图鉴、植物查询与区块播种、野生动物、掉落拾取。 基于 19a5270；保留前序批次及原有 CI 改动。
- `ecologyAndWildlife.js`：705 → 82 行
- `ecologyContent.js`：102 行
- `ecologyGroundItems.js`：133 行
- `ecologyPlantSeeding.js`：154 行
- `ecologyQueries.js`：86 行
- `ecologyWildlife.js`：196 行
- `survivalEcologyArt.json`：127 行
- `survivalBatch5b.test.js`：144 行
- **外部契约**：原工厂导出与 34 个返回键保留，图鉴按实例复制，跨模块通过依赖传入，无循环导入。
- **复现与验收**：Windows PowerShell 运行 pnpm.cmd fix、pnpm.cmd typecheck、pnpm.cmd test、pnpm.cmd build；node -e 核对本批所有 JS 文件严格小于 240 行。
- **结果**：四条命令均退出 0，单测 328/328；新增用例覆盖门面键、喂养与等待、掉落落地前拒绝、拾取及效果顺序。
- **尚待核验**：未重跑实机浏览器；植物区块、野生动物渲染和拾取画面待实机复验。

---

# Codex · Batch 5A 小地图、HUD 与输入绑定拆分

- **任务与基线**：在 `19a5270` 上将 5A 按职责拆分，保持外部契约、交互、绘制顺序和英文文案。开工时只有未跟踪的 CI 文件，未改动；未读生存 HTML 源码。
- **工作区变更（未提交）**：
- `minimapAndHud.js` 635 → 103；`hudOverlay.js` 126，`hudQuickbar.js` 180，`survivalStatusHud.js` 70，`minimapLandmarks.js` 100，`minimapTerrain.js` 175。
- `inputBindings.js` 644 → 99；`inputKeyboard.js` 130，`inputGameControls.js` 91，`inputQuickSlots.js` 101，`inputCampPanels.js` 76，`inputMapControls.js` 69，`inputWorldDialogs.js` 118，`inputPointer.js` 113。
- `tests/survivalBatch5a.test.js` 219 行，新增 2 项。
- **原有行为**：HUD 共 31 个返回键，输入门面 4 个。地图缓存保留原画布、复制偏移及重绘顺序；碰到第二根指针时不会清掉原所有者。内部联系用依赖传递，不产生循环导入。
- **开源对照**：[Phaser 3.90.0 TouchManager](https://github.com/phaserjs/phaser/blob/v3.90.0/src/input/touch/TouchManager.js#L225-L349) 的监听注册、回调分派和选项；[CullTiles](https://github.com/phaserjs/phaser/blob/v3.90.0/src/tilemaps/components/CullTiles.js#L21-L43) 的裁剪区间与输出顺序用作测试思路。没有引入依赖。
- **复现与验收**：运行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，及 `node -e` 核对格式化后全部 15 个 JS 文件严格小于 240 行。
- **结果**：四条命令均退出 0，327/327 单测通过，其中 5A 新增 2 项；行数检查通过。浏览器端画面与手感仍须实测。

---


# 第 4 部分 B-2 批收口：combat.js 拆分为 4 子模块并完成第 4 部分

- **任务**　延续第 4 部分同模式，将第 4 部分最后一个超大文件 `src/frontend/src/survival/combat.js`（809 行）按交互与区域查询、敌人弹道与 AoE 威胁、 seeded/classic 敌人 AI、近战/弓箭命中判定拆分为 `< 240` 行的独立模块，保持全部对外导出与 18 项返回值 100% 不变。至此 `src/frontend/src/survival/` 中第 1–4 部分 JS 文件全部 `< 240` 行（仅剩第 5 部分 6 个 `.js` 文件 `>= 240` 行）。
- **基线提交**　`d5dd9cc`（`refactor(survival): connect modular runtime to game entry`；建立在未提交的第 2 批、第 4A 批与第 4B-1 批改动之上）。
- **未提交改动（第 4 部分 B-2 批，含前序工作区未提交改动）**：
  - `src/frontend/src/survival/combat.js`（809 → 146 行）：保留 `ATTACK_PATH_STEP = 3` 与 `createSurvivalCombat(deps)`，`chaseStep`、`clearCombatPath`、`automaticAttack`、`attack` 留于门面并装配 4 个子模块，精确返回原 18 项 API。
  - 新增 `src/frontend/src/survival/combatInteract.js`（162 行）：导出 `createCombatInteract(deps)`，负责 `target`（`< 26px` 最近候选物）、`interact`（生存模式冰钓/夜访/地块动作与冒险模式篝火/祭坛/封印门/灰烬核心）与 `zoneAt`。
  - 新增 `src/frontend/src/survival/combatThreats.js`（185 行）：导出 `createCombatThreats(deps)`，管理 `shotPool` 对象池、`hurtFromEnemy`、`survivalEnemyHooks`、`updateEnemyThreats`、`clearNightThreats` 与 `releaseRaidProjectiles`。
  - 新增 `src/frontend/src/survival/combatEnemyAi.js`（182 行）：导出 `createCombatEnemyAi(deps)`，拆出 `stepSeededEnemy` 与 `stepClassicEnemy` 并通过 `enemyUpdate` 分派。
  - 新增 `src/frontend/src/survival/combatStrikes.js`（212 行）：导出 `createCombatStrikes(deps)`，负责 `attackable`、`shieldRaised`、`strikeEnemy`、`strikeSurvivalEnemy`、`strikeFeedback`、`advanceArrows` 与 `drawArrows`。
  - 新增单测 `tests/survivalBatch4c.test.js`：验证门面 18 项导出键与 `clearCombatPath`、守门人祭坛解锁条件与盾兵正反面受击、`hurtFromEnemy` 减伤与 `releaseRaidProjectiles` 仅释放夜袭弹道、`target` 与 `zoneAt`。
- **关键摘要（门面装配）**：

```js
export const ATTACK_PATH_STEP = 3;
export function createSurvivalCombat(deps) {
  const chaseStep = { x: 0, y: 0 };
  // clearCombatPath, automaticAttack, attack ...
  return {
    clearCombatPath, automaticAttack, attack, ...interactOps,
    hurtFromEnemy, updateEnemyThreats, clearNightThreats, releaseRaidProjectiles,
    ...enemyAiOps, ...strikeOps,
  };
}
```

- **复现步骤**　依次执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，并在浏览器打开 `survival.html` 实测近战/弓箭命中、盾兵格挡绕背、敌人弹道与夜袭撤退、祭坛与篝火交互。
- **验收标准**　`combat.js` 及 4 个新子模块全部 `< 240` 行；`fix`、`typecheck`、`test` 与 `build` 退出码均为 0；原 18 项返回键与对外导出零变更。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：398 文件通过，0 错误（`No fixes applied`）。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd test`：325/325 全部通过（含新增 `tests/survivalBatch4c.test.js` 4 条用例）。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
- **尚待核验**：本轮未重跑 `pnpm.cmd test:e2e` 与浏览器实机战斗/弓箭/敌人 AI 循环核验；文档更新完成于最后一次构建之后；工作区改动尚未 `git commit`。

## 既有交接记录

# 第 4 部分 B-1 批拆分：campTechAndCraft 与 adventureGear 数据/UI/渲染解耦

- **任务**　延续第 4 部分 A 批同模式，将 `campTechAndCraft.js`（692 行）与 `adventureGear.js`（792 行）按数据表、逻辑核心、面板 UI 与渲染职责拆分为 `< 240` 行的独立模块，保持全部对外导出与返回签名 100% 不变。
- **基线提交**　`d5dd9cc`（`refactor(survival): connect modular runtime to game entry`；建立在未提交的第 2 批与第 4A 批改动之上）。
- **未提交改动（第 4 部分 B-1 批，含前序第 2 批与第 4A 批）**：
  - `src/frontend/src/survival/campTechAndCraft.js`（692 → 92 行）：保留 `stockCanPay`、`stockPay`、`availablePlanCost`、`costLabel` 与重导出 `hearthFixtures`/`craftDuration`/`craftFrames`，装配以下 4 个子模块并返回原 30 项 API：
    - `campTechPanel.js`（136 行）：科研先决校验、研究树渲染与弹窗控制。
    - `campProjectsPanel.js`（168 行）：导出 `hearthFixtures`，管理营火燃料供给与营地设施捐献面板。
    - `campCrafting.js`（215 行）：导出 `craftDuration`、`craftFrames`，管理配方校验、Canvas 预览动画与合成进度推进。
    - `campPackUi.js`（162 行）：管理背包快捷槽分配与道具栏/配方列表渲染。
  - 新增静态装备数据表 `src/frontend/src/data/adventureGear.json`（169 行）：外置品质、装备槽位、宝箱风格与像素模板、`siteRects`、`blessings`、`blades` 与 `treasures` 配置。
  - `src/frontend/src/survival/adventureGear.js`（792 → 214 行）：重导出 `qualities`/`gearSlots`/`chestStyles`、`itemValue`、`blessingText` 与核心装备状态/数值重算/战利品交互，聚合以下 3 个子模块并返回原 34 项 API：
    - `adventureGearCatalog.js`（91 行）：由 `adventureGear.json` 构建祭坛祝福、武器与防具词条库。
    - `adventureGearRender.js`（220 行）：宝箱/祭坛/地标渲染、`adventureMini` 与装备面板 UI。
    - `adventureQuests.js`（122 行）：委托任务进度、领奖与地标勘察记录。
  - 新增单测 `tests/survivalBatch4b.test.js`：验证装备属性重算、启封加血与装备切换（含默认武器锁定）、加权宝箱掉落、`availablePlanCost` 与快捷槽位交换。
  - 第 4 部分仅剩 `combat.js`（809 行）待按同模式拆分；第 5 部分与 `.github/workflows/check.yml` 仍在工作区未动。
- **复现步骤**　依次执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，并在浏览器打开 `survival.html` 验证营地科研/捐献/合成、背包快捷栏以及冒险模式宝箱、祭坛与装备切换。
- **验收标准**　第 4 部分 B-1 批 9 个 JS 文件 + 1 个 JSON 全部 `< 240` 行；`fix`、`typecheck`、`test` 与 `build` 退出码均为 0；`main.js` 与 `renderer.js` 现有调用完全无需改动。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：394 文件通过，0 错误（0 修复待应用）。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd test`：321/321 全部通过（含新增 `tests/survivalBatch4b.test.js`）。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
- **尚待核验**：本轮未重跑 `pnpm.cmd test:e2e` 与浏览器实机弹窗/画布交互验证；第 4 部分尚余 `combat.js`（809 行）待拆，且工作区改动尚未 `git commit`。

## 既有交接记录

# 第 4 部分 A 批拆分：夜袭防御/奇遇与营地小游戏/小动物子系统解耦

- **任务**　将第 4 部分中的 `raidsAndEncounters.js`（455 行）与 `campActivities.js`（694 行）按高内聚单一职责拆分为 `< 240` 行的独立模块（波次导演 / 防御与接近路径 / 奇遇点位 / 营地小动物与寻路站点 / 冰钓 /  peaceful 夜访者），保留 100% 原有公共导出、返回键及运行时行为。
- **基线提交**　`d5dd9cc`（`refactor(survival): connect modular runtime to game entry`；建立在未提交的第 2 部分精简之上）。
- **未提交改动（第 4 部分 A 批，含第 2 部分精简）**：
  - `src/frontend/src/survival/raidsAndEncounters.js`（455 → 170 行）：转为薄门面与夜袭波次导演，重导出 `MAX_RAID_ICE` 并组合 `raidDefense.js` 与 `encounters.js`。
  - 新增 `src/frontend/src/survival/raidDefense.js`（164 行）：导出 `MAX_RAID_ICE` 与 `createRaidDefense(...)`（信标庇护半径、方向接近路径、薄冰与火盆防线暴露）。
  - 新增 `src/frontend/src/survival/encounters.js`（144 行）：导出 `createEncounters(...)`（奇遇点位发现、拍照恢复敌人、机关/治疗触发与交互检查）。
  - `src/frontend/src/survival/campActivities.js`（694 → 17 行）：薄聚合门面，重导出 `CRITTER_GIFT_INTERVAL`、`CRITTER_WORK_TILES`、`OFFER_REACH` 并合并三套营地子系统。
  - 新增 `src/frontend/src/survival/campCrittersActivity.js`（205 行）：导出 `CRITTER_GIFT_INTERVAL`、`CRITTER_WORK_TILES` 与 `createCampCrittersActivity(...)`（营地小动物状态推进、礼物冒泡、状态条绘制）。
  - 新增 `src/frontend/src/survival/campCritterSite.js`（145 行）：导出 `CRITTER_WORK_TILES` 与 `createCampCritterSite(...)`（可达网格、BFS 寻路、农作物/落果扫描与拾取/投喂适配器）。
  - 新增 `src/frontend/src/survival/iceFishingActivity.js`（228 行）：导出 `createIceFishingActivity(...)`（冰洞生成、投竿咬钩周期、钓鱼战利品与背包兑换）。
  - 新增 `src/frontend/src/survival/nightVisitors.js`（160 行）：导出 `OFFER_REACH` 与 `createNightVisitors(...)`（宁静之夜访客刷出、树枝/浆果投喂与提示刷新）。
  - 新增单测 `tests/survivalBatch4a.test.js`：验证信标庇护与防线薄冰保护、奇遇敌人快照恢复、宁静夜访客阶段门控与投喂优先级、冰钓距判定。
  - 第 4 部分 B 批（`adventureGear.js` 792、`combat.js` 809、`campTechAndCraft.js` 692）与第 5 部分尚未精简；`.github/workflows/check.yml` 仍在工作区。
- **复现步骤**　依次执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，并在浏览器打开 `survival.html` 验证夜袭预报与迎敌、地图奇遇点、冰钓、和平夜访客及营地小动物帮忙。
- **验收标准**　第 4 部分 A 批全部 8 个 JS 文件均 `< 240` 行；`fix`、`typecheck`、`test` 与 `build` 退出码均为 0；公共导出与返回值结构零破坏。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：386 文件通过，退出码 0。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd test`：319/319 全部通过（含新增 `tests/survivalBatch4a.test.js` 与 `tests/survivalBatch2.test.js`）。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
- **尚待核验**：本轮尚未执行 `pnpm.cmd test:e2e` 与浏览器实机游玩测试；第 4 部分 B 批 3 个大文件仍超 240 行，且工作区修改尚未 `git commit`。

## 既有交接记录

# 第 2 部分精简：静态配置表 JSON 外移、光影后处理解耦与存档编解码分离

- **任务**　结合 GitHub 开源游戏架构模式（静态配置驱动、Offscreen 后处理 Pass 与光照网格分离、版本化存档编解码/迁移与 `localStorage` 槽位 I/O 分离），将第 2 部分 `config.js`、`lighting.js`、`save.js` 精简至 `< 240` 行，使第 2 部分 7 个 JS 文件全部达到 `< 240` 行，并保持所有对外导出签名与游戏行为 100% 不变。
- **基线提交**　`d5dd9cc`（`refactor(survival): connect modular runtime to game entry`）。
- **未提交改动（工作区）**：
  - 新增静态配置数据表 `src/frontend/src/data/survivalConfig.json`（246 行）：外置 `tileColors`、`pickupsAt`、`enemySpecs`、`dayStages`、`raidWeakness`、`raidAdvice`、`buildLightRadius`、`altars`、`landmarks`、`basicStock`、`provisions`、`gardenRecipeIds`、`plans`、`technologies`、`technologyBranches`。
  - `src/frontend/src/survival/config.js`（404 → 181 行）：改由 JSON 装配静态表与 `createSurvivalCatalogConfig(...)`，保留全部常量、数学助手与返回值结构。
  - 新增 `src/frontend/src/survival/lightingPostFx.js`（148 行）：承担 `VIEWPORT_WIDTH`/`VIEWPORT_HEIGHT`、`createSizedCanvas`、`radialInView` 与 `createLightingPostFx(...)`（阴影投射、光晕桶缓存、离屏 Bloom + 色调映射 + 暗角）。
  - `src/frontend/src/survival/lighting.js`（314 → 175 行）：重导出 `radialInView` 并专注 `lightLayer` 网格光照、灯源裁剪与 `applyLighting`。
  - 新增 `src/frontend/src/survival/saveCodec.js`（194 行）：承担 `quickItem`、`normalizeQuickbar`、`makeSurvival`、`keyFromContentId`、`convertSurvivalSave` 与 `hydrateLoadedSave`（含 `playtestSaveGeneration` 判断及 v1/v6 迁移）。
  - `src/frontend/src/survival/save.js`（369 → 182 行）：聚焦 `localStorage` 多世界目录读写、`writeSave`/`readSave` 与世界选择弹窗 `openWorldPicker`。
  - 新增单测 `tests/survivalBatch2.test.js`：覆盖配置表/数学函数、`lightingPostFx` 视口裁剪与 90 项光晕缓存淘汰、`saveCodec` 快捷栏去重、内容 ID 双向转换与 v1  legacy 迁移。
  - `timeAndWeather.js`（227 行）与 `worldMap.js`（222 行）维持不变；独立文件 `.github/workflows/check.yml` 仍保留在工作区未提交。
- **复现步骤**　在仓库根目录依次执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`，再打开 `survival.html` 验证新开局、制作与存档读档恢复、昼夜光照与泛光效果。
- **验收标准**　第 2 部分 7 个 JS 文件全部 `< 240` 行；`fix`、`typecheck`、`test` 与 `build` 全部退出码 0；原有对外导出与行为零回归。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：380 文件通过，0 错误（0 修复待应用）。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd test`：315/315 通过（含新增 `tests/survivalBatch2.test.js`）。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
- **尚待核验**：本轮未重跑 `pnpm.cmd test:e2e` 与浏览器实机游玩测试（`writeSave`/`readSave` 全链路 `localStorage`、光照阴影、Bloom 后处理观感仍待浏览器实景复测）；改动尚未 `git commit`。

## 既有交接记录

# Survival 模块化入口接入

- **任务**　将已经验证的 Survival 模块化实现接入生产入口，并把入口、样式和全部运行依赖放入同一个提交。
- **基线提交**　`5ffc71e`（`refactor(survival): streamline batch 3 particle and sprite modules`）。该提交已包含粒子、精灵和地形模块，基线的 `survival.html` 仍运行内联实现。
- **提交前工作区**　修改 `src/frontend/survival.html`、`src/frontend/src/survival/config.js` 和 `colorAndPixelArt.js`。`src/frontend/src/survival/` 新增 18 个文件，覆盖入口、样式、存档、输入、渲染与游戏系统。`.github/workflows/check.yml` 是独立的未跟踪改动，留在工作区。两份交接文档随模块化提交更新。
- **复现步骤**　从仓库根目录依次运行 `pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd test` 和 `pnpm.cmd build`，再运行 `pnpm.cmd test:e2e`。在生产预览打开 `/survival.html`，通过 World 输入种子 `42`。从初始库存制作面包、保存并刷新。可通过 `survival-balance.json` 的 `dayDurationMultiplier` 与 `nightDurationMultiplier` 加快昼夜切换。
- **验收标准**　独立页面加载 Canvas、样式和全部模块。相同种子能创建世界，制作一份面包扣除两份小麦，刷新恢复种子和库存。存档保持格式 8，已发布存档迁移逻辑保留。粒子与地形模块沿用既有导出和返回值接口。

## 本次接入与验证

`src/frontend/survival.html` 将内联样式和运行逻辑替换为以下资源入口。`main.js` 负责装配并运行 Canvas 2D 游戏循环，Vite 继续将 `survival.html` 作为独立生产入口。

```html
<link rel="stylesheet" href="./src/survival/survival.css">
<script type="module" src="./src/game/diagnostics/survivalEntry.tsx"></script>
<script type="module" src="./src/survival/main.js"></script>
```

- 提交前重新运行 `pnpm.cmd typecheck`、`pnpm.cmd fix` 和 `pnpm.cmd build`，均通过。Biome 检查 377 个文件，应用 0 项修复。`pnpm.cmd test` 通过 312/312。
- 提交前的同一游戏源码已通过 Chrome 生产版 `pnpm.cmd test:e2e` 51/51。种子 `42` 的额外浏览器验证覆盖 8 个快捷槽、科技树、面包制作、格式 8 存档刷新恢复，以及缩短昼夜周期后的黄昏和长夜。浏览器记录 0 个页面及控制台错误。
- 待复测原始旧版 Survival 存档迁移、完整夜袭和粒子、树冠及天气画面的重构前后对照。

## 既有交接记录

# 第 3 批粒子与地形精灵二次精简（开源模式：声明式 JSON + 职责正交拆分）

- **任务**：结合 GitHub 开源游戏架构模式（`@pixi/particle-emitter` / `particlesystemsjs` 数据驱动粒子配置 + 解耦 Canvas 2D 渲染器 + 发射器模块；`LittleJS` 离屏网格/树木预烘焙 + JSON 地形数据表 + 独立弹簧草叶与自动拼接边场），继续将第 3 批高行数 JS 模块精简至全部 `< 240` 行，同时保持 100% 行为、数值与公共导出签名一致（且已清理 `exports/`）。
- **基线提交**：`54471af`（`chore: release Emberwood v5.0.0`）
- **未提交改动（本轮第 3 批及现有工作区）**：
  - 新增粒子数据表：`src/frontend/src/data/survivalParticles.json`（439 行），集中定义 `types`、`leafFrames`、`glowStops`/`softStops`、7 种 `sparks` 预设、10 种 `ambient` 预设与 `leafPalettes`。
  - 拆分 `particles.js`（956 → 236 行）为：`particleEmitters.js`（198 行，预设解析与发射器）、`particleRender.js`（211 行，色阶/光晕离屏缓存与 `SHAPE_DRAWERS` Canvas 2D 绘制）及精简后的 `particles.js`（236 行，粒子池与物理步进）；`PT`、`lightOf`、`createSurvivalParticles` 签名与返回值完全不变。
  - 新增地形数据表：`src/frontend/src/data/survivalTerrain.json`（49 行），存放 `bayer`、`treeOrigin`、`treePalettes`、`canopyLayers`、`waterRamp`、`waterThresholds`、`tuftBlades`、`flameHeights`、`barkPalette`、`barkRects`、`edgeDirs`。
  - 拆分 `terrainSprites.js`（573 → 219 行）为：`terrainField.js`（160 行，草叶风摆弹簧场 `foliage` 与 `edgeInfo`/`edgeDither` 缓存）、`treeSprites.js`（154 行，树木冠层/树干离屏烘焙与风摆绘制）及精简后的 `terrainSprites.js`（219 行，地面/水面/草簇/火焰纹理缓存）；`makeCanvas`、`px`、`plainPixelArt`、`tone`、`createTerrainSprites` 签名与 21 键返回值完全不变。
  - 新增单测：`tests/survivalBatch3.test.js`（覆盖粒子/地形 JSON 契约、7 种火花预设 + 环境粒子生命周期与绘制、`createTerrainField` 弹簧衰减与边缘位掩码缓存）。
  - 其余保留模块：`characterSprites.js`（109 行）、`itemSprites.js`（59 行）、`src/frontend/src/data/survivalSprites.json`（281 行）。
- **复现步骤**：
  1. 在仓库根目录执行 `pnpm.cmd fix`、`pnpm.cmd typecheck`、`pnpm.cmd test`、`pnpm.cmd build`。
  2. 在浏览器启动前端并打开 `survival.html` 检查火花粒子、环境落叶/萤火虫/风雪、地面水波纹理、树冠摇曳与水岸/冰岸拼接渲染。
- **验收标准**：所有第 3 批 JS 文件严格 `< 240` 行；Biome、TypeScript、全量单元测试与 Vite 构建均以退出码 0 通过；游戏行为与对外接口零变化。
- **已执行测试与结果**：
  - `pnpm.cmd fix`：377 文件通过，0 错误。
  - `pnpm.cmd typecheck`：`tsc --noEmit` 退出码 0。
  - `pnpm.cmd test`：312/312 通过（包含新增 `tests/survivalBatch3.test.js`）。
  - `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。
- **尚待核验**：本轮重构后未重新运行 Playwright `test:e2e` 与真机/无头浏览器渲染抽查（`treeSprites.js`、`flameFrame`、`groundTexture` 等视觉像素与实机手感依赖已有流程复测）；工作区变更尚未 `git commit`。

## 既有交接记录

# 单文件优化分支的 CI 门禁

- **任务**　为单文件优化提供 GitHub Actions 门禁，并通过 `main` 的分支保护将检查结果用于合并决策。
- **基线**　`54471af145866b1cf4338a42301c7bd5de9c6fd1`（`v5.0.0`）。
- **未提交改动**　新增 `.github/workflows/check.yml`，更新两份交接文档。工作区已有独立的 Survival 模块化改动，详见下方记录。
- **复现步骤**　在仓库根目录执行 `pnpm install --frozen-lockfile` 和 `pnpm check:all`。推送含工作流的 `opt/<file>` 分支，再向 `main` 提 PR，检查两次触发。
- **验收标准**　锁定安装、严格类型检查、静态检查、单测和构建均通过时，`Typecheck, tests, and build` 为绿。任一步骤失败时该检查为红。首次成功后在 GitHub 将该检查设为 `main` 必需项，并开启必须通过 PR、分支保持最新及禁止绕过。

## 既有交接记录

# 阶段一第 3 批精简：data-driven JSON 精灵表 + LittleJS 声明式粒子 + 统一缓存助手

- **任务**：参考 GitHub 开源游戏架构实践（LittleJS 声明式粒子配置包装、PICO-8 / `TileCacheManager` 数据驱动紧凑 JSON 精灵表 + 离屏贴图统一缓存、弹簧场循环合并），精简第 3 批 4 个文件并更新打包产物 `exports/survival-batches/batch-3-particles-and-sprites.zip`，保持公共导出签名、渲染与逻辑 100% 一致。
- **基线**：阶段一第 5 批收口后未提交工作区（基于 `v5.0.0`、`dd3938a`）。
- **本轮改动（未提交）**：
  - `src/frontend/src/data/survivalSprites.json`（282 行）：统一存放主角、敌人、底座/符文、道具图案、色调与生态道具映射（与既有 `survivalRockArt.json` 同构的紧凑单行字符串编码），生成时做字段与计数断言校验。
  - `src/frontend/src/survival/characterSprites.js`（317 → 110 行）：改读 `survivalSprites.json`，保留全部 17 个公共导出（含 `heroCloth`）。
  - `src/frontend/src/survival/itemSprites.js`（397 → 60 行）：改读 `survivalSprites.json`，保留全部 5 个公共导出。
  - `src/frontend/src/survival/particles.js`（1063 → 957 行）：引入 `cached`、`emit`/`burst`（LittleJS 声明式预设包装）、`LEAF_FRAMES` 查表与 `pushActors` 去重；保留 `PT`、`lightOf`、`createSurvivalParticles` 接口。
  - `src/frontend/src/survival/terrainSprites.js`（611 → 574 行）：引入统一 `cached` 离屏贴图缓存封装、`CANOPY_LAYERS` 树冠配置循环与 `kickFoliageInRadius` 共享草叶/冲击场遍历；保留全部导出。
  - `exports/survival-batches/batch-3-particles-and-sprites.zip`（19,292 B）：已重新打包并附带 `src/frontend/src/data/survivalSprites.json` 与更新后的 `BATCH_README.md`。
- **已执行验证**：`pnpm.cmd typecheck` 通过、`pnpm.cmd fix`（371 文件 0 错误）通过、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 通过；无头 Chrome 实测 `survival.html` 0 `pageErrors`/0 `consoleErrors`（快捷栏 8 格、科技树/背包弹窗、`The meadow` 区域渲染正常）。
- **待验与风险**：改动尚未 `git commit`；`particles.js`（957）与 `terrainSprites.js`（574）因 Biome 多行展开仍高于 300 行，若需进一步压缩至 ≤300 行，可继续将 `sparks`/`spawnAmbient` 参数与树冠生成表外移为 JSON/独立渲染子文件；此外 `exports/` 未加入 `.gitignore`。

## 既有交接记录

# 阶段一第 5 批（收口）：ecologyAndWildlife / farmingAndActions / minimapAndHud / renderer / inputBindings 抽离与全量 Biome 启用

- **任务**：完成 `src/frontend/src/survival/` 阶段一拆分收口，抽离生态野生动植物、农耕交互建造、小地图与 HUD、游戏渲染器、输入事件绑定 5 个模块，修复 `characterSprites.js` 中潜在缺失的 `heroCloth` 导出，并将 `src/frontend/biome.json` 中的 `src/survival/main.js` ignore 移除以启用全量严格校验。
- **基线**：阶段一第 4 批（基于 `v5.0.0`、`dd3938a` 之后未提交工作区）。
- **第 5 批改动（未提交）**：
  - `src/frontend/src/survival/characterSprites.js`（317 行）：补充导出 `heroCloth`（修复 `hero()` 姿态手臂绘制时 `heroCloth` 未定义隐患）。
  - `src/frontend/src/survival/ecologyAndWildlife.js`（708 行）：生态群落、矿脉/野生植物/动物定义、野生刷怪与区块播种、资源采集定义与地面掉落/拾取条；导出 `createEcologyAndWildlife(...)`。
  - `src/frontend/src/survival/farmingAndActions.js`（1306 行）：农田开垦/播种/浇水/施肥/收获、建筑放置/拆除/栅栏掩码与手动动作分发、饱食与补给（为适配 Biome `useHookAtTopLevel` 规则，内部重命名为 `interactWithHand` / `consumeProvision` 并别名 `applyHotProvision`，行为 100% 不变）；导出 `createFarmingAndActions(...)`。
  - `src/frontend/src/survival/minimapAndHud.js`（632 行）：小地图渲染与地标/矿脉标记、快捷栏/蓝图栏/状态 HUD 刷新与暂停结算浮层；导出 `createMinimapAndHud(...)`。
  - `src/frontend/src/survival/renderer.js`（1678 行）：Canvas 2D 世界/实体/角色/建筑/掉落物/光标/冲击环主渲染管线与相机平滑跟随；导出 `createSurvivalRenderer(...)`（并通过 `getState().elementMarks` 动态读取重置后的元素标记）。
  - `src/frontend/src/survival/inputBindings.js`（650 行）：集中绑定键盘、触控按键、对话窗、拖拽分配、世界选择与指针动作监听；导出 `bindSurvivalInputs(...)`。
  - `src/frontend/src/survival/main.js`（2424 行）：转型为模块化装配与主循环协调入口（`update`、`updateSurvival`、`resetTerrain`、`changeMode`、`frame` 等）；已取消 Biome ignore。
  - `src/frontend/biome.json`：移除 `"src/survival/main.js"` 豁免项。
- **已执行验证**：
  - `pnpm.cmd typecheck`：退出码 0。
  - `pnpm.cmd fix`：370/370 文件 0 错误通过（含 `src/survival/main.js`）。
  - `pnpm.cmd test`：309/309 单元测试通过。
  - `pnpm.cmd build`：退出码 0。
  - `pnpm.cmd test:e2e tests/e2e/game.smoke.spec.ts`（Chrome）：5/5 通过（含 Survival 创建种子世界与异步诊断检查）。
  - 无头 Chrome 直接实测 `survival.html`：`pageErrors` 0、`consoleErrors` 0，快捷栏 8 格、`T` 科技树与 `I` 背包弹窗开关正常、`zone` 与 HUD 正常渲染。
- **待验与后续**：尚未执行除 `game.smoke.spec.ts` 外的其余全量 E2E 用例与人工游玩手感测试；尚未提交 Git；`renderer.js`（1678）、`farmingAndActions.js`（1306）、`main.js`（2424）及 `particles.js`（1063）等后续可按需继续子拆为 ≤300 行文件；**阶段二**可转向主工程 Adventure 模式高行数 `.ts`/`.tsx` 模块拆分。

## 既有交接记录

# 阶段一第 4 批：adventureGear / combat / campTechAndCraft / raidsAndEncounters / campActivities 抽离

- **任务**：继续从 `src/frontend/src/survival/main.js` 按职责剥离冒险装备/委托、战斗与敌人 AI、营地科技与制造、夜袭/奇遇、冰钓/夜访/营地小助手 5 个业务系统模块，严格保持行为、数值与交互 100% 一致。
- **基线**：阶段一第 3 批（基于 `v5.0.0`、`dd3938a` 之后未提交工作区）。
- **第 4 批改动（未提交）**：
  - `src/frontend/src/survival/adventureGear.js`（812 行）：祝福祭坛、宝箱与装备系统、委托任务与战利品渲染；导出 `qualities`, `gearSlots`, `chestStyles`, `itemValue`, `blessingText`, `createAdventureGear(...)`。
  - `src/frontend/src/survival/combat.js`（829 行）：自动/手动攻击、近战与弓箭判定、敌人投射物/AOE 池、敌人与生存模式夜袭 AI 更新、`interact()` 与 `zoneAt()`；导出 `ATTACK_PATH_STEP`, `createSurvivalCombat(...)`。
  - `src/frontend/src/survival/campTechAndCraft.js`（669 行）：库存校验/扣减、营地设施捐献与科技树面板、背包快捷栏分配与配方合成队列；导出 `hearthFixtures`, `craftDuration`, `craftFrames`, `createCampTechAndCraft(...)`。
  - `src/frontend/src/survival/raidsAndEncounters.js`（452 行）：方向夜袭路径缓存、防线撒冰与点燃暴露、夜袭生成/取消/结算，以及探索奇遇事件；导出 `MAX_RAID_ICE`, `createRaidsAndEncounters(...)`。
  - `src/frontend/src/survival/campActivities.js`（680 行）：冰钓点生成与钓鱼交互、和平夜客投喂与回礼、营地小动物帮忙（浇水/捡拾/添柴）与礼盒冒泡；导出 `CRITTER_GIFT_INTERVAL`, `CRITTER_WORK_TILES`, `OFFER_REACH`, `createCampActivities(...)`。
  - `src/frontend/src/survival/main.js`（2879 行）：再缩减 1214 行，接入上述 5 个模块并改为通过回调/getter 通信。
- **复现与验收**：在 `survival.html` 切换 Survival/Adventure 模式并验证战斗、科技树、合成、夜袭、奇遇、冰钓、和平访客与小动物助手均行为不变；不引入多余防御代码与全局隐式状态。
- **已执行验证**：`pnpm.cmd typecheck` 通过、`pnpm.cmd fix`（364 文件 0 错误）通过、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 通过。
- **待验**：拆分后尚未执行 `pnpm.cmd test:e2e`（Playwright Chrome 冒烟）与人工浏览器试玩；尚未提交 Git；`main.js` 第 5 批（农耕采集、渲染、UI/输入与瘦身收口）待下一轮执行。

## 既有交接记录

# 阶段一第 3 批：particles / characterSprites / itemSprites / terrainSprites 抽离

- **任务**　继续从 `src/frontend/src/survival/main.js` 剥离粒子系统与程序化精灵/地形贴图模块，保持行为与视觉 100% 一致。
- **基线**　阶段一第 2 批（基于 `v5.0.0`）。
- **第 3 批改动**：
  - `src/frontend/src/survival/config.js`（424 行）：新增导出 `easeOut`、`easeInOut`。
  - `src/frontend/src/survival/particles.js`（1062 行）：粒子池、环境粒子、火花/木屑/水花/余烬与发光渲染；导出 `PT`, `lightOf`, `createSurvivalParticles(...)`。
  - `src/frontend/src/survival/characterSprites.js`（316 行）：英雄/敌人/动物精灵、基座与印记符文定义；导出 `ink`, `deep`, `shade`, `slate`, `silver`, `ivory`, `heroArt`, `enemyArt`, `animalFeedTime`, `animalArt`, `pedestalArt`, `shrineRunes`, `sealRune`, `shrineRune`, `createSealRunes`, `dullSealRune`。
  - `src/frontend/src/survival/itemSprites.js`（396 行）：道具像素图案与图标缓存；导出 `itemPatterns`, `itemPalette`, `itemTints`, `itemArt`, `itemIcon`。
  - `src/frontend/src/survival/terrainSprites.js`（610 行）：地砖/水面/草丛/火焰/树冠贴图缓存、树叶风摆弹簧与边缘过渡缓存；导出 `makeCanvas`, `px`, `plainPixelArt`, `tone`, `createTerrainSprites(...)`。
  - `src/frontend/src/survival/main.js`（4093 行）：较上批再减少 1063 行，已接入以上 4 个模块。
- **验证**　`pnpm.cmd typecheck`、`pnpm.cmd fix`（359 文件 0 错误）、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 全部通过。未跑 E2E 与真机浏览器核查；未提交 Git。

## 既有交接记录

# 阶段一第 2 批：config / lighting / timeAndWeather / save / worldMap 抽离

- **任务**　继续按绞杀者模式从 `src/frontend/src/survival/main.js` 剥离配置、光照、昼夜气象、存档与世界地图模块，保持行为 100% 一致。
- **基线**　阶段一第 1 批（基于 `v5.0.0`）。
- **第 2 批改动**：
  - `src/frontend/src/survival/config.js`（420 行）：常量与纯数学工具（`WIDTH`, `HEIGHT`, `SIZE`, `MAX_HP`, `WATER_CAPACITY`, `dayStages`, `raidWeakness`, `raidAdvice`, `buildLightRadius`, `point`, `distance`, `clamp`, `hash`, `rgb` 等）及 `createSurvivalCatalogConfig(...)` 目录配置工厂。
  - `src/frontend/src/survival/lighting.js`（266 行）：光晕缓存、阴影、夜光照层与后处理（`radialInView`, `createSurvivalLighting(...)` → `{ castShadow, haloSprite, radial, postProcess, syncSurvivalLight, applyLighting }`）。
  - `src/frontend/src/survival/timeAndWeather.js`（220 行）：昼夜时钟、天光插值、夜袭预报 UI 与破晓结算（`createTimeAndWeather(...)` → `{ DAY_SECONDS, syncDailyClock, lightAt, updateTime, syncNightForecastUi, paintNightForecast, drawRaidMarker, announceWinter, beginWinterDay }`）。
  - `src/frontend/src/survival/save.js`（373 行）：v8 存档读写、旧档迁移、多世界管理与开局状态工厂（`createSurvivalSave(...)` → `{ SAVE_VERSION, validWorldId, getActiveWorld, setActiveWorld, worldLabel, randomWorldId, seedFromText, quickItem, normalizeQuickbar, makeSurvival, keyFromContentId, convertSurvivalSave, writeSave, readSave, registerWorld, openWorldPicker }`）。
  - `src/frontend/src/survival/worldMap.js`（218 行）：区块加载/卸载、地形与近水判定、热源缓存及营地庇护（`tilePoint`, `createWorldMap(...)` → `{ containsTile, validCell, biomeAt, groundTile, survivalChunk, unloadDistantChunks, terrainTile, isSurvivalNearWater, getSurvivalTerrainTag, survivalHeatSources, invalidateHeatSources, resetActiveChunk, mainCampCircle, updateCampShelter }`）。
  - `src/frontend/src/survival/main.js`（5156 行）：接入以上 5 个模块，删除重复定义。
- **验证**　`pnpm.cmd typecheck`、`pnpm.cmd fix`（355 文件 0 错误）、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 全部通过。未跑 E2E 与真机浏览器核查；未提交 Git。

## 既有交接记录

# 阶段一第 1 批：survival.html 基线拆分与叶子模块抽离

- **任务**　按绞杀者模式（Strangler Fig）将 `src/frontend/survival.html` 拆分为高内聚、低耦合的独立模块，保持行为 100% 一致。
- **基线**　`v5.0.0` 发布提交（含 `dd3938a` 之后的版本号更新）。
- **第 1 批改动**：
  - `src/frontend/survival.html`（170 行）：抽出内联 `<style>` 与 `<script type="module">`，改用 `./src/survival/survival.css` 与 `./src/survival/main.js`。
  - `src/frontend/src/survival/survival.css`（1503 行）：独立生存模式样式表（Biome 格式化）。
  - `src/frontend/src/survival/colorAndPixelArt.js`（190 行）：颜色工具与像素画生成（`parseColor`, `toHex`, `shiftColor`, `mixColor`, `gradeColor`, `refineSprite`, `pixelArt`）。
  - `src/frontend/src/survival/audio.js`（146 行）：Web Audio 音效库与播放控制器（`createSurvivalAudio({ clamp, isMuted })` → `{ unlockAudio, sound, setMuted, getContext, getMix }`）。
  - `src/frontend/src/survival/contentRegistry.js`（46 行）：目录与内容定义工厂（`createContentRegistry(catalogDefinitions)` → `{ contentById, contentByKey, contentEntry, contentId, defineContent, defineContentGroup }`）。
  - `src/frontend/src/survival/main.js`（5579 行）：过渡主模块；已在 `src/frontend/biome.json` 临时加入 `src/survival/main.js` ignore，待第 4 批拆完后移除。
- **验证**　`pnpm.cmd typecheck`、`pnpm.cmd fix`（350 文件通过）、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 全部通过。未跑 E2E 与真机浏览器核查；未提交 Git。

## 既有交接记录

# Emberwood v5.0.0 发布交接

- **任务**　将当前 Emberwood 游戏源码标为 V5 并提交到 GitHub。
- **基线**　`dd3938a`，包含任务 1–14、Batch 01–10、R2 优化和已确认的文件清理。
- **未提交改动**　开始发布前工作区干净。本轮更新根目录与前端的版本号、README 版本记录和两份交接文档。
- **复现**　运行 `pnpm build` 和 `pnpm --dir src/frontend preview`，检查标题页和 `/survival.html` 的页眉，再启动 Adventure、Eternal 和 Survival。
- **验收**　两个包版本都是 `5.0.0`，冒险与生存页眉显示 `v5.0.0`，GitHub 的 `main` 与 `v5.0.0` 标签指向同一个发布提交。

V5 包含余烬契约、祝福、火炬姿态和种子竞技场，也包含生存模式的冰钓、营地动物工作与营火事件。触屏控制、手记、便携存档及其恢复流程随当前源码发布。

## 既有交接记录

# 清理过时与重复文件

- **任务**　删除项目中已确认无引用的过时文件与重复文件，保留原始备份（`assets/portraits-backup/`、`docs/art/hero-sprite-masters/*.png`）及工作区中 Codex 的并行交接/回归测试改动。
- **基线**　`b6d9db9`（加上工作区 `src/frontend/tests/adventure-regression.js` 等 Codex 后续验证改动）。
- **已删除文件**：
  - 未跟踪历史归档与临时产物：`emberwood-current-game.zip`、`emberwood-current-source.zip`、`emberwood-src-2026-11-27-0a5246d.zip`、`emberwood-src-2026-11-27-849d5e4.zip`、`emberwood-src-2026-11-28-0e7f842.zip`、`emberwood-src-latest.zip`、`emberwood-v3.2.0-latest.zip`、`repomix-output.xml`、`tmp-visual-audit/`（含未跟踪审查截图与已跟踪的 `tmp-visual-audit/survival-retest-2026-11-27/*.png` 共 18 张旧截图）。
  - 已跟踪重复/过时文件：`src/frontend/public/assets/sprites/heroes/lin_tinder_normal.png`（已被 `lin_tinder_n.png` 替代）、`docs/art/hero-sprite-masters.zip`（与 `docs/art/hero-sprite-masters/*.png` 完全重复）、`tools/sprite-workbench.html`（已被 `tools/sprite-workbench/` 替代）。
- **验证**　删除后执行 `pnpm.cmd typecheck`、`pnpm.cmd fix`（346 文件 0 新增修复）、`pnpm.cmd test`（309/309 通过）、`pnpm.cmd build` 全部通过。未重新运行 E2E 与真机试玩，尚未单独提交本次删除改动。

## 既有交接记录

# 任务 1–14 合并到当前 Emberwood

- **任务**　将 `Emberwood-Last-Torch-Tasks-1-14-Source.zip` 的游戏改动合并到当前工作区。
- **基线**　双方共同基线为 v4.1.0 `e630e18`。并行的 Antigravity 提交 `b6d9db9` 纳入合并源码及 R2 优化。
- **未提交改动**　合并前已有 70 个跟踪文件的改动和一批新文件。保留现有地形与法线贴图、触屏控制、手记、辅助设置和本地存档改进。完成验证时，开发服回归脚本与两份交接文件有后续工作区改动。逐文件清单见 [HANDOFF.md](HANDOFF.md)。
- **复现**　运行 `pnpm build`，再用 `pnpm --dir src/frontend preview` 启动。进入 **Adventure Mode**，展开 **Ember Contracts**，选择 **Bitter Cold** 和 **Shadow Frenzy**，然后开始新局。在营火外测试 F 和 G，暂停存档，回标题导出，导入并继续。单独打开 **Survival Mode**，创建种子 42 的世界。
- **验收**　空选契约显示 `0 Heat · ×1.00`，两项显示 `6 Heat · ×1.50`，五项显示 `11 Heat · ×2.00`。契约和进度随本地及便携存档往返。重开沿用契约并清零本局计数。冒险的现有辅助设置和新战斗反馈同时可用。

## 架构检查与功能清单

- Adventure 沿用 React 标题与 Phaser 3.90.0 场景。余烬契约、祝福、敌人和生存内容由 JSON 及运行时校验驱动。战斗和世界模块管理首领状态机、种子竞技场、元素反击、潜行侧袭和伏击节奏。
- 竞技场使用当前双网格地表绘制冰面与熔化状态。柱子与油桶使用独立精灵。Phaser 的 Light2D 光照随火炬姿态变化，环境光罩继续使用现有光照网格。
- Adventure 保留并发写入保护、备份槽、崩溃恢复和便携存档确认。新增竞技场种子和余烬契约字段可选，旧 Adventure 存档沿用原地图。Survival 继续使用独立的 v8 及历史迁移。
- Survival 继续走独立 Canvas 入口，接入营地动物工作、冰钓、营地事件、收获反馈、建造弹簧动画和环境风声。两种模式继续复用现有 VFX 入口。
- 冒险音效的原有和合成音色共用一个受现有音量设置控制的 Web Audio 输出。

## 既有交接记录

# Emberwood merge: 40 Optimizations R2 + Batch 01–10 playable updates

- Task: Merge the updates from both uploaded archives (`Emberwood-v4.1.0-2026-11-29-Playable.zip` and `Emberwood-40-Optimizations-R2-Task14.zip`) into the workspace without discarding Codex's Batch 01–10 UX/comfort/save/lighting/terrain changes.
- Baseline: `e630e18` plus uncommitted Batch 01–10 (Task 1–14, journal, touch, save safety, comfort settings, emissive hero lighting, terrain tile art).
- Uncommitted changes: Applied `patches/emberwood-40-r2-task14.patch` (25 clean files) and manually merged the 2 conflicting files (`heroAnimations.ts`, `worldTexture.ts`), plus Biome formatting normalization (`pnpm.cmd fix`).
- Reproduce: Run `pnpm.cmd typecheck`, `pnpm.cmd fix`, `pnpm.cmd test`, and `pnpm.cmd build` from `d:\Codex-Antigravity`; launch `vite preview` or `playwright` to exercise Adventure and Survival in-browser.
- Acceptance: All 40 Optimizations R2 (with #05 superseded by pre-baked `snow` canvas) coexist with Batch 01–10 (`playerFeedback`, hero emissive textures, `terrainTileArt`, Bitter Cold contract, camp critters), typecheck/Biome/build succeed, and all unit tests pass.

## Merge summary and conflict resolutions

1. **Zip 1 (`Emberwood-v4.1.0-2026-11-29-Playable.zip`)**: Confirmed to be the built playable output of the current workspace's uncommitted Batch 01–10 changes (`game/` static assets + `serve.mjs` + `Play-Emberwood.cmd`). All source changes were already present in the working tree.
2. **Zip 2 (`Emberwood-40-Optimizations-R2-Task14.zip`)**: Applied `patches/emberwood-40-r2-task14.patch` cleanly to 25 files (19 source files + 6 unit test suites including `optimizationRevision.test.ts` and `fenceMasks.ts`).
3. **`src/frontend/src/game/world/heroAnimations.ts` (Optimization #04)**: Merged `Readonly<...>` descriptors and `sheetVisuals`/`staticVisual` caching in `resolveHeroVisual` while preserving `emissiveKey` and `emissiveTorch`, ensuring cache invalidation if `emissiveKey` availability changes.
4. **`src/frontend/src/game/textures/worldTexture.ts` (Optimizations #06–#07)**: Kept the newer `bakeWorldCanvas(world, art, snow)` signature and `drawWinterTrail` (superseding #05 `makeSnowfield`), and merged 4-bit `sides` bitmask + `CORNERS` lookup in `drawWinterTrail` (#07) plus bake-local `ground`/`edges`/`tufts` canvas caches in `bakeWorldCanvas` (#06).

## Relevant excerpts

- `src/frontend/src/game/world/heroAnimations.ts`: `resolveHeroVisual` caches `HeroVisual` per `heroId` only when `visual.emissiveKey === resolvedEmissiveKey`, preserving `emissiveTorch`.
- `src/frontend/src/game/textures/worldTexture.ts`: `drawWinterTrail` computes `sides |= 1 << side` via `joinsWinterTrail` and loops `CORNERS`; `bakeWorldCanvas` caches `ground` Map, `edges[]`, and `tufts[]`.

## Verification and remaining items

- `pnpm.cmd typecheck`: passed (`tsc --noEmit`).
- `pnpm.cmd fix`: passed (`Checked 346 files`, `No fixes applied` on final run).
- `pnpm.cmd test`: 309/309 unit tests passed (`tests/run-unit-tests.mjs`; note: `spatialRuntime.test.ts` test #196 `32 x 32 Weighted flow field single-time recalculations` failed once on the first run at `4.419 ms` under concurrent load before passing on re-run).
- `pnpm.cmd build`: passed (`vite build && pnpm copy:env`).
- Remaining to verify: Playwright E2E (`pnpm.cmd test:e2e`), interactive browser playtesting (Adventure + Survival), and re-packaging a combined playable ZIP if desired.

## Earlier handoffs retained below


# Emberwood batch 10: Display and sound comfort

- Task: Provide four independent player controls: camera shake, hero flashes, larger HUD text, and sound-effects volume. Package the verified playable game when today's ledger reaches 40.
- Baseline: e630e18 plus batches 01–09 and separate working-tree work.
- Reproduce: Pause Adventure, open Display and sound, adjust each preference, resume and reload. Extract the final ZIP and start its loopback-only server, then enter both Adventure and Survival.
- Acceptance: Preferences take effect without touching a save. System reduced-motion preferences still suppress camera shake. Larger HUD text changes the real gameplay display. Sound volume reaches the Web Audio mix. The package boots from a clean extraction.


## Batch 10 changes and references

1. Camera shake can be disabled independently of other feedback. The operating system's reduced-motion preference still suppresses it when the in-game control is enabled.
2. Hero flashes can be disabled. This suppresses the player's hurt tint, brief invulnerability blink, and riposte tint without hiding the hit result or changing invulnerability.
3. Larger HUD text increases the actual stats, clock, objective, and warning text without magnifying the world or changing the save.
4. Sound effects has a 0–100% control. It updates the live gain node with a soft transition and does not change the mute setting.

These choices were informed by [Luanti's merged damage-flash option](https://github.com/luanti-org/luanti/pull/16009), [audio settings](https://github.com/luanti-org/luanti/blob/master/builtin/settingtypes.txt#L3414-L3431), and [HUD scaling](https://github.com/luanti-org/luanti/blob/master/builtin/settingtypes.txt#L3497-L3501). Luanti has an active [release stream](https://github.com/luanti-org/luanti/releases). Emberwood uses its own frontend code and did not copy upstream assets.

- Delivery ledger: 2026-11-29 (UTC−05:00), verified batches 01–10 = **40/40**. Package after verifying the extracted runtime. No document or test count contributed to the 40.

## Earlier handoffs retained below


# Emberwood batch 09: Adventure field journal

- Task: Provide four independently useful views in the Adventure pause menu: carried inventory, local terrain guidance, milestone checklist, and collected lore notes.
- Baseline: e630e18 plus batches 01–08 and separate saves and lighting work.
- Reproduce: Pause a default Adventure, inspect inventory and current region, then load a checkpoint with a campfire upgrade and an unlocked lore note. Reopen the journal and expand each view.
- Acceptance: Only owned items, the current region, actual milestones, and unlocked notes are shown. No simulation time advances while browsing and no save keys change.


## Batch 09 changes and references

1. The Inventory view works away from camp, grouping carried supplies, materials, equipment, and quest items with actual counts.
2. Current region preserves the region description after its arrival toast. A region with a defined hazard shows the corresponding Rule-aware guidance without previewing undiscovered areas.
3. Adventure milestones keeps the live objective alongside actual camp, gate, seal, and beacon progress. Completed and outstanding items are labeled in words, not color alone.
4. Camp notes lets users reopen only the notes already collected without returning to the title.

References: [Endless Sky's categorized ship log](https://github.com/endless-sky/endless-sky/wiki/CreatingMissions) and [Cataclysm-DDA's inventory categories and presentation](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/data/changelog.txt). Both have active release streams ([Endless Sky](https://github.com/endless-sky/endless-sky/releases), [Cataclysm-DDA](https://github.com/CleverRaven/Cataclysm-DDA/releases)). No external code or game data was copied.

- Delivery ledger: 2026-11-29 (UTC−05:00), verified batches 01–09 = 36/40 changes.

## Earlier handoffs retained below


# Emberwood batch 08: Safer Adventure saves and build identification

- Task: Prevent accidental checkpoint replacement, make save status visible, avoid silent loss on exit failure, and display the real game build version.
- Baseline: e630e18 plus batches 01–07 and independent uncommitted work.
- Reproduce: Visit Adventure with an existing checkpoint and choose New Game. Pause an active Adventure run and save. Force the save storage to reject writes, then return to title. Compare the title version with package.json.
- Acceptance: New Game requires confirmation if a save exists. Manual save shows a real result. Failed exit-save preserves the run unless the player explicitly leaves. The title uses the build package version.


## Batch 08 changes and references

1. Starting a new Adventure with an existing save now requires explicit confirmation. Keeping the current save leaves its bytes untouched; if the checkpoint revision changes, the confirmation must be opened again.
2. The Pause save button shows that a write is in progress, then reports the actual result inline. Duplicate save/leave clicks are disabled while the current operation finishes.
3. Returning to the title from a live paused Adventure only leaves automatically after a successful save. A failed save keeps the player in the run and exposes a clearly labeled manual exit without saving.
4. The title reads its build version from the frontend package, replacing a stale hard-coded version.

Design precedents: [Endless Sky's save and snapshot rules](https://github.com/endless-sky/endless-sky/wiki/PlayersManual) and [OpenTTD's separation between saving and abandoning](https://github.com/OpenTTD/OpenTTD/blob/master/src/lang/english.txt). Both projects publish current releases ([Endless Sky](https://github.com/endless-sky/endless-sky/releases), [OpenTTD](https://github.com/OpenTTD/OpenTTD/releases)). The Emberwood save schema and lock mechanics were not changed.

- Delivery ledger: 2026-11-29 (UTC−05:00), batches 01–08 = 32/40 verified changes.

## Earlier handoffs retained below


# Emberwood batch 07: Touch ergonomics

- Task: Add sustained touch attack, dash readiness feedback, manual overlay visibility, and mirrored movement placement.
- Baseline: e630e18 plus prior working-tree changes and batch 06.
- Reproduce: On touch, hold Attack across several cooldowns and release. Dash and compare the cooldown and low-fullness states. In Pause > Controls, set Always on or Off and choose the opposite movement side; reload.
- Acceptance: Buffered and held actions use actual game rules; settings are saved separately from runs; mirrored controls keep their directional mapping.


## Batch 07 changes and references

1. Attack registers even a quick tap and keeps attacking while held, using the existing combat cooldown. Releasing or cancelling a pointer stops its held state; no automatic actions remain after pausing.
2. The touch Dash control explains readiness, displays the real remaining cooldown, or identifies insufficient fullness. It still uses the existing dash rules and input buffer.
3. Pause > Controls provides Automatic, Always on and Off for the touch overlay. The setting persists separately from game saves, so a hybrid or desktop user can explicitly enable the controls.
4. Movement side swaps the D-pad and action groups without changing their mapping. The layout setting persists, with the same minimum targets in either orientation.

The options were informed by [Luanti's touch visibility and layout settings](https://docs.luanti.org/for-players/controls/#touchscreen) and [5.18 releases](https://github.com/luanti-org/luanti/releases). No upstream code or assets were imported.

- Delivery ledger: 2026-11-29 (UTC−05:00), batches 01–07 = 28/40 verified changes.

## Earlier handoffs retained below


# Emberwood batch 06: Adventure touch input

- Task: Fill the four touch-only Adventure gaps: sustained movement, on-screen attack, on-screen dash, and contextual touch instructions.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c plus uncommitted batches 01–05 and the independent save, lighting, and art changes.
- Reproduce: Open Adventure on a coarse pointer, hold and release a directional control, tap Attack and Dash, then inspect Pause > Controls and use the existing world prompt.
- Acceptance: Touch actions use existing gameplay rules, controls stay above the compact bar, and movement clears on release/cancel/pause. Desktop keyboard behavior, the save format and VFX API are unchanged.


## Batch 06 changes and precedents

1. A coarse-pointer only directional pad supports holding one direction or combining two pointers. It releases each pointer independently and clears input on pause, panel changes, unmount, and scene exit.
2. An on-screen Attack action feeds the existing combat queue and receives the same cooldown and combat processing as keyboard attacks.
3. An on-screen Dash action submits one edge to the existing dash/input buffer. Movement, stamina cost, cooldown, and invulnerability are controlled by the existing game rules.
4. Pause > Controls explains the touch actions, contextual world prompt, and quick slots while retaining the keyboard reference. The on-screen controls and prompt use separate hit regions; the redundant camp-craft shortcut is hidden on coarse pointers to keep the right action area clear.

[Luanti's touchscreen controls](https://docs.luanti.org/for-players/controls/#touchscreen) and [current releases](https://github.com/luanti-org/luanti/releases) informed the independent movement and action areas. The control layout, React code, and CSS were written for Emberwood without importing upstream assets or code.

## Delivery ledger

- 2026-11-29 (UTC−05:00): five previously delivered batches (20 changes) plus batch 06 (4 changes) = 24/40 verified. Package only after 40 verified changes.

## Earlier handoffs retained below


# Emberwood improvement batch 05: Quick slots and saved progress

- Task: Make quick slots usable on short screens and show Adventure players exactly what their save and results include.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c plus batches 01–04 and independent save, art, and light work in the working tree.
- Initial scope: quick-slot layout and empty state, a checkpoint preview using the validated Adventure snapshot, and explicit scope for the result's kill count after loading. No Git commit or push; no save schema change.
- Reproduce: Load Adventure with nine quick-slot types at 360 × 230, scroll to higher slots, and tap a usable slot. Spend the final item in a default slot. Import a later checkpoint, compare its preview to the resumed HUD, then end the resumed run.
- Acceptance: The bar remains one row at short sizes with 44-pixel targets; empty default slots cannot be tapped; the title shows the saved hero, day/night, region, campfire and seals; results label post-load kills separately from full uninterrupted runs.


## Batch 05 changes and references

1. At widths below 600 CSS pixels or heights up to 400, Adventure switches to a single horizontal quick-slot row. Overflow scrolls horizontally, the full accessible name remains available, and each slot stays 52 × 44 CSS pixels. Desktop retains the expanded labels.
2. A default slot stays recognizable when supplies run out but is a disabled control until restocked. Its tooltip identifies the empty state. Slot numbering, bindings, and inventory actions do not change.
3. Continue Game shows the validated saved hero, region, campfire level, seal count, and in-world time before loading. It uses the same textual Day/Night label as the HUD. No checkpoint card is shown without a valid snapshot.
4. The Adventure result distinguishes kills counted since loading from a complete uninterrupted run. It does not display a fabricated total for kills before loading and makes no change to the save format.

References: [Luanti's viewport-aware hotbar](https://github.com/luanti-org/luanti/blob/master/src/client/hud.cpp#L3488-L3536) (about 13.9k stars, [5.18 release](https://github.com/luanti-org/luanti/releases/tag/5.18.0)) and [Shattered Pixel Dungeon's validated in-progress preview](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/GamesInProgress.java#L776-L870) (about 6.9k stars, [4.0.3 release](https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.3)). Luanti uses two rows when its bar cannot fit; Emberwood deliberately scrolls one row to preserve vertical space. No upstream code or assets were used.

## Earlier handoffs retained below


# Emberwood improvement batch 04: Adventure survival and results

- Task: Deliver four independent improvements to survival guidance and end-of-run feedback.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c plus earlier uncommitted batches and unrelated save, art, and lighting work.
- Scope: Adventure's low-fullness and low-torch HUD, cause-specific results, responsive result card, and focused tests. No gameplay-balance, save-layout, or VFX changes; no Git commit or push.
- Reproduce: In Adventure, restore or play into hunger at 25% fullness or lower, or leave firelight at night at 20% torchlight or lower. Use an owned restorative from its quick slot. Then end a run by hunger or darkness, and test results again at 360 × 230.
- Acceptance: Each risk has stable, actionable text that clears on recovery and respects available supplies; the torch warning stays off by day and in firelight. Defeat text covers verified causes without guessing when unavailable. The full card scrolls and both result actions remain reachable.

## Batch 04 changes and precedents

1. The Adventure HUD distinguishes low fullness (at or below 25%) from starvation (zero). It points to an owned safe food and its actual slot, or suggests finding berries or cooking. It does not recommend raw meat, which costs HP.
2. Outside firelight at night, the HUD distinguishes low torchlight (at or below 20%) from an extinguished torch. It points to an owned restoring item or to a lit campfire or relay. It clears on recovery, by daylight, or in firelight. Both warnings use stable live-region text, not flashing.
3. The result screen gives preparation advice for starvation, darkness, burns, projectiles and the storm timer. It names a recognized enemy when appropriate, and uses a neutral fallback when the cause is unavailable. RunSession only records an attributed hurt event as terminal if the event reports zero HP.
4. The results panel stays within the game viewport and scrolls. Focus starts on the panel so Tab reaches Restart and Return to title; both were checked at 360 × 230.

[Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) has about 6.9k GitHub stars and released [v4.0.3](https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.3) on November 25. Its [hunger states](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/actors/buffs/Hunger.java) and [outcome records](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/Rankings.java) inspired the presentation. No upstream code or assets were copied.


## Earlier handoffs retained below

# Emberwood improvement batch 03: Adventure guidance

- Task: Improve guidance outside the crafting catalog and deliver four independently verified player-facing changes.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c (v4.1.0) plus uncommitted batches 01 and 02 and pre-existing lighting, world, art, and save work.
- New uncommitted changes: objective.ts, interactionGuidance.ts, uiSync.ts, Overlays.tsx, PlayControls.tsx, a localized PauseMenu.tsx addition, the gate-access helper in interact.ts, two test files, and both handoffs. No Git commit or push.
- Reproduce: Start Adventure and check the objective; gather the materials for the first camp upgrade, craft the upgrade, and watch the next objective. Approach Old Mill before and after the upgrade. Open Pause > Controls. On touch, approach an interactable in a small viewport and check that the prompt remains tappable.
- Acceptance: The first objective shows data-driven counts and a clear return-to-camp action when ready; gate, beacon, and relay prompts reflect actual prerequisites; the interaction prompt fits the viewport and responds to taps; Pause provides a compact, dismissible key reference without leaving the run.

## Changes and precedents

1. The Level 2 objective shows owned/required materials pulled from raise_camp_2. With sufficient materials, it points back to the fire; after the upgrade it directs the player to Old Mill.
2. Old Mill and other gate prompts name their area and show the blocker before interaction. Beacon progress shows actual seals; relay prompts stop advertising a missing kit once it is carried. The shared gate-access check keeps the prompt and action aligned.
3. The in-world interaction button wraps and remains inside the viewport. Chrome touch mode hides the keyboard badge and exposes a 44 CSS px minimum height.
4. Pause > Controls gives a concise list of actual movement, interaction, attack, dash, slot, and pause bindings.

The data-driven prerequisites approach was inspired by [Cataclysm-DDA camp upgrade blueprints](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/BASECAMP.md) (13.6k stars, [active releases](https://github.com/CleverRaven/Cataclysm-DDA/releases)). The quick reference follows the visibility idea in [Endless Sky's control reference](https://github.com/endless-sky/endless-sky/wiki/PlayersManual#key-bindings-and-shortcuts) (7.8k stars, [active continuous builds](https://github.com/endless-sky/endless-sky/releases)). No upstream code, assets, dependencies, or new gameplay rules were imported.

## Batch 04 changes and precedents

1. The Adventure HUD distinguishes low fullness (at or below 25%) from starvation (zero). It points to an owned safe food and its actual slot, or suggests finding berries or cooking. It does not recommend raw meat, which costs HP.
2. Outside firelight at night, the HUD distinguishes low torchlight (at or below 20%) from an extinguished torch. It points to an owned restoring item or to a lit campfire or relay. It clears on recovery, by daylight, or in firelight. Both warnings use stable live-region text, not flashing.
3. The result screen gives preparation advice for starvation, darkness, burns, projectiles and the storm timer. It names a recognized enemy when appropriate, and uses a neutral fallback when the cause is unavailable. RunSession only records an attributed hurt event as terminal if the event reports zero HP.
4. The results panel stays within the game viewport and scrolls. Focus starts on the panel so Tab reaches Restart and Return to title; both were checked at 360 × 230.

[Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) has about 6.9k GitHub stars and released [v4.0.3](https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.3) on November 25. Its [hunger states](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/actors/buffs/Hunger.java) and [outcome records](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/Rankings.java) inspired the presentation. No upstream code or assets were copied.


## Earlier handoffs retained below

# Emberwood improvement batch 02: touch and keyboard crafting

- Task: Fix short-viewport layout and keyboard/touch friction in Adventure crafting; deliver four verified changes.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c (v4.1.0), plus the uncommitted Batch 01 recipe filters. Existing lighting, world, art, save, and test changes were left intact.
- New uncommitted changes: CraftPanel.tsx, RecipeCard.tsx, PixelButton.tsx, crafting-filters.smoke.spec.ts, and both handoff documents. No commit or push.
- Reproduction: On Adventure, approach the starter campfire and open Craft. Resize to 390 x 320 or 700 x 260 and scroll to the last locked recipe. On desktop, tab to a recipe category, press Space, apply a filter, type a query, clear it, and press Escape.
- Acceptance: The close button stays reachable while long content scrolls at both sizes; main touch controls use at least 44 CSS px of height and the close button has at least 44 CSS px of width; keyboard focus stays out of the background game, Space activates a control, and Escape closes crafting without opening Pause; clearing a query preserves other filters and returns focus to search.

## Four changes

1. Pin the title and close action above a dedicated vertical scroller. Filters and cards remain reachable after resize, with no horizontal scroll at the two tested sizes.
2. Enlarge touch targets on the crafting inputs and actions. Use a 16 px search field on coarse pointers. Desktop sizing stays compact.
3. Use a native modal for keyboard navigation and separate its key events from Phaser. Opening focuses Close; Space and Tab work on controls; Escape uses the scene's existing close command.
4. Add a Clear search action that keeps the category and other filters. It and the full reset put focus back in search. In the unread-only view, acknowledging a recipe returns focus to the unread filter.

### Maintained open-source references

- [Endless Sky](https://github.com/endless-sky/endless-sky) (7.8k stars): [v0.10.16](https://github.com/endless-sky/endless-sky/releases/tag/v0.10.16) corrected scrolling on window resize, and the project publishes [continuous builds](https://github.com/endless-sky/endless-sky/releases/tag/continuous).
- [Mindustry](https://github.com/Anuken/Mindustry) (30k stars): [v160.2](https://github.com/Anuken/Mindustry/releases/tag/v160.2) fixed portrait layout and category hit-area offsets; [v160.8](https://github.com/Anuken/Mindustry/releases/tag/v160.8) shows ongoing maintenance.
- The changes are original Emberwood code; no dependencies, upstream code, or upstream assets were imported.

## Batch 04 changes and precedents

1. The Adventure HUD distinguishes low fullness (at or below 25%) from starvation (zero). It points to an owned safe food and its actual slot, or suggests finding berries or cooking. It does not recommend raw meat, which costs HP.
2. Outside firelight at night, the HUD distinguishes low torchlight (at or below 20%) from an extinguished torch. It points to an owned restoring item or to a lit campfire or relay. It clears on recovery, by daylight, or in firelight. Both warnings use stable live-region text, not flashing.
3. The result screen gives preparation advice for starvation, darkness, burns, projectiles and the storm timer. It names a recognized enemy when appropriate, and uses a neutral fallback when the cause is unavailable. RunSession only records an attributed hurt event as terminal if the event reports zero HP.
4. The results panel stays within the game viewport and scrolls. Focus starts on the panel so Tab reaches Restart and Return to title; both were checked at 360 × 230.

[Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) has about 6.9k GitHub stars and released [v4.0.3](https://github.com/00-Evan/shattered-pixel-dungeon/releases/tag/v4.0.3) on November 25. Its [hunger states](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/actors/buffs/Hunger.java) and [outcome records](https://github.com/00-Evan/shattered-pixel-dungeon/blob/master/core/src/main/java/com/shatteredpixel/shatteredpixeldungeon/Rankings.java) inspired the presentation. No upstream code or assets were copied.


## Earlier handoffs retained below

# Emberwood improvement batch 01: Adventure crafting

- Task: Make campfire recipes easier to find, choose, and revisit. Deliver four verified changes in one batch.
- Baseline: e630e18466e15258513654b08d2d25b6e431515c (v4.1.0). The checkout already had uncommitted lighting, world, art, save, and related test work; this batch leaves that work intact.
- New uncommitted changes: CraftPanel.tsx, crafting-filters.smoke.spec.ts, and the two handoff documents. No dependencies, recipe data, save format, or source interfaces were changed.
- Reproduction: From the title, start Adventure, approach the starting campfire and click Campfire: Craft. Type a recipe or an ingredient (for example, Fiber); combine categories with the availability and discovery filters; try a search with no matches; reset; press Esc while the search box has focus.
- Acceptance: Search is case-insensitive and trims surrounding whitespace; only unlocked recipes expose ingredient matches. Craftable now follows the same gating as the Craft button. New recipes only clears an entry when the player views it. Zero results show a count/empty-state message and a one-click route to defaults. Typing game keys in the search box must not activate gameplay, and Escape still closes the panel.

## Changes and references

1. Search by displayed recipe name or ingredient. [Mindustry schematic search](https://github.com/Anuken/Mindustry/blob/master/core/assets/bundles/bundle.properties) is a reference for an explicit, in-menu catalog search. [Repository](https://github.com/Anuken/Mindustry) (30k stars); [November 18 release](https://github.com/Anuken/Mindustry/releases/tag/v160.8).
2. Craftable now filters out recipes blocked by ingredients, camp level or another existing constraint. [Cataclysm-DDA's crafting UI](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/crafting_gui.h) is the reference for filtering recipe availability. [Repository](https://github.com/CleverRaven/Cataclysm-DDA) (13.6k stars); [recent experimental builds](https://github.com/CleverRaven/Cataclysm-DDA/releases).
3. New recipes only surfaces recipes the player has not viewed. It uses Emberwood's existing unread state, which already updates through View and Craft.
4. A live result count, an explicit no-match message, and a reset button help players recover from combined filters. Recipe groups now use native fieldset and pressed-button semantics.

No upstream code or assets were copied. This batch applies to Adventure crafting, not the separate Survival page.

## Previous work retained below

# Emberwood Chrome hardware WebGL long-frame retest

- **Task** — Recheck the earlier 130.3 ms frame interval in the five-hero, four-surface, 84-enemy Eternal scene on hardware WebGL in Chrome. Capture a Chrome performance trace if the stall recurs and change game code only if the evidence identifies a source problem. Native Safari is on hold.
- **Baseline** — Git HEAD `e630e18466e15258513654b08d2d25b6e431515c` (v4.1.0). The worktree already contains the dual-grid terrain, hero lighting and art, save/playtest work, and lighting test fixture.
- **Uncommitted changes in this pass** — Updated the two handoff documents. The local driver and raw results are under the ignored `.cache/lighting-chrome-retest/` folder.
- **Reproduction** — Start the Vite development server as below. Run the `combined` workload in fresh foreground Chrome pages at 1024×640, DPR 1. Check Chrome CDP GPU metadata and the game's WebGL renderer string for Intel UHD D3D11. Retain 60 quiet intervals, 40 warm-up frames and 140 sampled frames per trial.
- **Acceptance** — Complete repeated valid trials with five lit heroes, four lit terrain layers, 84 Frost Rats at both sample boundaries and 6,300 surface changes per trial. Report late intervals, the largest interval and adjacent Phaser CPU samples. Correlate any similar stall with the renderer/compositor/GPU timeline before attributing it to source.

## Prior native Safari device work (on hold)

- **Task** — Run the five-hero and four-surface night scene in native Safari on Apple hardware. Record the device, OS, Safari version, frame cost, pacing and rendering anomalies for the dense terrain, 84-enemy and combined workloads.
- **Baseline** — Git HEAD `e630e18466e15258513654b08d2d25b6e431515c` (v4.1.0), with existing uncommitted dual-grid terrain, five-hero diffuse/normal/emissive art, Light2D integration, and save/playtest work.
- **Uncommitted changes in this pass** — Added the development-only device test page and frame, extracted the shared verification rules, and enabled end-of-workload framebuffer capture. Updated this report and the short handoff. The fixture reuses the prior scene, workloads, and timing hooks.
- **Reproduction** — Start Vite on port `4196`. Open `/tests/lighting-device.html` in native Safari, enter the device, OS and Safari version, and run the suite. Export the JSON after reviewing the captures.
- **Acceptance** — Obtain a report from an identified Apple device running native Safari, with twelve successful workload trials and the three framebuffer captures. The WebGL context uses four `Light2D` terrain layers and five `HeroLight2D` bodies. Both faces select the matching normal and keep emissive alignment. All nine groups respond to the point light. Enemy samples retain 84 Frost Rats at both boundaries and each terrain trial submits 6,300 changes. Record errors, late frame intervals, and estimated missed refresh slots.
- **Status** — Native Safari is on hold. The hardware Chrome and Windows WebKit benchmarks in this section belong to the earlier pass.

## Reproduce on the same development build

Start Vite in one terminal and run the browser driver from the repo root in another. Use an isolated browser context and keep the window in the foreground. Playwright Chromium uses a headed window and D3D11 on Windows. These commands reuse the existing local Chrome and WebKit binaries.

```powershell
pnpm --dir src/frontend exec vite --host 127.0.0.1 --port 4196 --strictPort
```

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path .cache/portable-save-browsers).Path
node tests/lighting-stress.mjs chromium 3
node tests/lighting-stress.mjs webkit 3
```

A trial count of `0` regenerates the visual report and framebuffer PNGs without replacing the timed runs.

### Native Safari device page

1. Start the same Vite project on the Apple test machine and open `http://127.0.0.1:4196/tests/lighting-device.html` in Safari. Record the exact model, OS version, and version shown by Safari.
2. Select **Run lighting suite** and keep the tab visible. The suite loads a fresh top-level game page for the two-sided lighting readback and for each of twelve timing trials. Use a 1024×640 browser viewport when comparing to the earlier Windows runs. The report records the actual viewport, canvas size, DPR, WebGL version, vendor and renderer for the visual check and every trial.
3. Review the right-facing, left-facing and combined captures. Enter observations about missing layers, seams, corruption, flickering, or overlapping effects. Select **Download JSON report** to save the per-frame samples, validation issues, browser diagnostics and PNGs. The save runs locally in the page.

The `nativeSafariCandidate` field checks the reported platform and user agent. Record the physical device and installed browser version alongside the JSON, since a user agent alone cannot establish provenance. `sessionStorage` keeps completed stages in the same tab across navigations. Use **Resume test** from the device page if the tab was navigated away during collection.

The original single-workload entry is available from the Vite title page if a Web Inspector probe is needed.

```js
setTimeout(async () => {
  const { runLightingStress } = await import('/tests/lighting-stress.js');
  window.lightingStressResult = await runLightingStress('combined');
  console.log(JSON.stringify(window.lightingStressResult));
}, 3000);
```

## Fixture and measurements

- A fresh 1024×640, DPR 1 Eternal arena starts at night with Lin and four additional sprites wired to the game's hero lighting and emissive layers. The visual check fixes all five at attack frame 9, lights them and the four surface swatches with one point light, and checks facing right and left. The comparison reads opaque non-emissive hero pixels and 81 interior pixels per swatch with the point light on and off. A channel difference of at least five counts as a response. Visual readback and screenshots run outside the timing windows.
- The timing fixture maintains four static swatches and a field of 180 cells that cycles through clear, scorched, melted, and frost every fourth frame. Each burst calls `Scenery.emit` once, exercising the production dirty-cell and ember updates. The 84 enemy workload reuses the previous 12×7 Frost Rat placement, real pursuit, and one boss-hit particle effect per frame. The workload isolates the terrain presentation path with injected element events.
- Each workload runs three times on fresh pages. Each run samples 60 quiet, rendering Phaser frame intervals to establish the local cadence, then warms up for 40 frames and records 140. Main-thread frame work spans `prestep` to `postrender`. Render CPU spans `prerender` to `postrender` and includes the hit effect injection. The frame interval includes browser scheduling. The sampling reports wall time as seen on the main thread.
- A late interval exceeds 1.5× the run's cadence median. Estimated missed slots sum `max(0, round(interval / cadence) - 1)`. Both are inferred from the game's frame callbacks. The runner also records context loss, GL errors, browser exceptions, and asset request failures.

## Relevant source excerpts

```js
if (enemies) state.hero.invulnerableSec = 10;
if (terrain && frame % terrainCadence === 0) {
  phase = (phase + 1) % batches.length;
  view.scenery.emit(batches[phase]);
  if (frame >= warmup) samples.terrainBatch.push(performance.now() - start);
}
```

```js
const cadence = await test.displayCadence(fixture);
result = { cadence, ...await test.sampleLightingFrames(fixture, workload, cadence.p50) };
issues.push(...timingIssues(result));
```

## Tests performed and results

Timing values are in milliseconds. P95 and P99 are the medians of the three trial percentiles. Max is the worst individual frame interval. Each pair in the final column is total late intervals and total estimated missed slots across 420 samples.

### Chrome 158.0.8127.88 on Windows

ANGLE reported Intel UHD Graphics `0xA7A8`, D3D11, driver `32.0.101.6790`, and hardware WebGL enabled. The sampled quiet cadence was 6.9–7.0 ms, approximately 144 Hz.

| Workload | Frame work P95 | Render CPU P95 | Interval P95 / P99 / max | Terrain burst P95 | Late / missed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Static roster and terrain | 1.7 | 1.4 | 7.2 / 7.4 / 8.0 | — | 0 / 0 |
| Dense terrain changes | 2.8 | 1.7 | 7.2 / 7.5 / 7.8 | 1.0 | 0 / 0 |
| 84 Frost Rats plus hit particles | 3.6 | 3.0 | 7.2 / 7.3 / 7.5 | — | 0 / 0 |
| Dense terrain and 84 Frost Rats | 3.8 | 2.7 | 7.2 / 7.5 / 7.9 | 0.8 | 0 / 0 |

An earlier combined trial produced a 130.3 ms interval. The individual CPU work samples in that trial stayed at or below 4.4 ms. The stall did not recur in the formal three runs and its cause is open.

### Playwright WebKit 26.0 on Windows

The WebKit runner created a WebGL 1.0 context. Its generic `Apple GPU` renderer label comes from the Windows runner. Quiet callback medians varied between 12 and 16 ms. The pacing estimates below use that per-trial cadence, with the browser's approximately 1 ms timer resolution.

| Workload | Frame work P95 | Render CPU P95 | Interval P95 / P99 / max | Terrain burst P95 | Late / missed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Static roster and terrain | 2.0 | 2.0 | 18.0 / 20.0 / 26.0 | — | 6 / 9 |
| Dense terrain changes | 2.0 | 2.0 | 18.0 / 20.0 / 36.0 | 1.0 | 13 / 16 |
| 84 Frost Rats plus hit particles | 4.0 | 3.0 | 17.0 / 30.0 / 31.0 | — | 9 / 9 |
| Dense terrain and 84 Frost Rats | 4.0 | 3.0 | 17.0 / 29.0 / 30.0 | 1.0 | 9 / 9 |

The static scene also had late callbacks. One terrain-only run accounted for 11 of that workload's 16 estimated missed slots. An earlier WebKit pilot logged one transient module-import error while the Vite test fixture was being revised. The formal runs and final visual-only rerun had zero browser errors.

### Rendering and checks

- Both runners passed all twelve workload trials, retained 84 enemies at both sample boundaries for every enemy trial, and sent 6,300 surface changes in every terrain trial. No formal sample had a frame interval of 50 ms or more. Browser, shader, WebGL, and context-loss logs were clear.
- All five heroes used normal slots 0/1 when facing right/left and kept their emissive frames aligned. The final visual run found a response at each of the nine groups in both directions, with at least 44 responsive pixels per group on Chrome and 34 on WebKit. The four terrain layers used `Light2D` with WebGL-backed normal textures.
- Reviewed both facing PNGs and the combined workload screenshot in each engine. The framebuffer images show all five bodies with their emissive effects and four terrain materials. The combined screenshot shows overlapping enemy telegraphs around the fixed player, a consequence of the concentrated spawn fixture. The sampled images had no visible missing layers, normal-map seams, or texture corruption.
- `pnpm typecheck`, `pnpm fix`, `pnpm build`, JavaScript syntax checks, and all 184 unit tests passed. The browser verification used Vite development builds.
- Full per-frame results, visual readback counts, and PNGs are in `.cache/lighting-stress/chromium/` and `.cache/lighting-stress/webkit/`. `results.json` holds timing samples and `visual-results.json` corresponds to the final framebuffer PNGs. `combined.png` is a full-page screenshot under the combined workload.

### Device page validation on Windows

- Headed Chrome 158 and Playwright WebKit 26 both ran the final top-level page flow at 1024×640. Each exported twelve valid trials, 420 logged frames per workload, two lighting PNGs, and a combined-pressure PNG. The JSON included the entered device fields, runtime renderer and viewport for every trial, and operator notes. Both reports identified `Win32` and had zero automated lighting or browser diagnostic issues.
- An embedded-frame prototype showed a 31 ms combined interval P95 in Windows WebKit. The final top-level flow measured 16 ms in a subsequent run. The final device suite uses fresh top-level pages to keep its sampling arrangement consistent with the earlier harness.
- The Chrome Playwright command-line smoke also passed the visual check and one combined workload after migrating to the shared assertions. `pnpm typecheck`, `pnpm fix`, `pnpm build`, JavaScript syntax checks, and `git diff --check` passed. The device page was absent from the production output.
- The existing weighted flow-field benchmark exceeded its max-time assertion once at 1.256 ms. A separate `pnpm test` rerun after closing the Vite server passed 184/184, with a 0.213 ms max for that test.
- Final device-page exports are in `.cache/lighting-device-chromium/report.json` and `.cache/lighting-device-webkit/report.json`. Each contains the PNG evidence and is a Windows QA report.

## Chrome retest procedure and source excerpt

Run the local driver from the repo root with Vite listening on port 4196. It opens a new 1024×640 page and isolated context per trial, brings it forward, and uses the existing fixture. Each batch starts a separate headed Chrome process. The trace batch adds User Timing marks on Phaser's `prestep` and `postrender` and records the Chrome renderer, compositor, GPU, and GC timeline through CDP. Baseline batches have no marks or tracing.

```powershell
node .cache/lighting-chrome-retest/probe.mjs baseline-a 12
node .cache/lighting-chrome-retest/probe.mjs baseline-b 16
node .cache/lighting-chrome-retest/probe.mjs traced 8 combined timeline
node .cache/lighting-chrome-retest/summarize.mjs baseline-a baseline-b traced
node .cache/lighting-chrome-retest/trace-summary.mjs
```

The cached driver and evidence are local to this workspace. On a different checkout, the existing `tests/lighting-stress.mjs` runner accepts `chromium 12 combined` and `chromium 16 combined` with the Chrome path set as above. It writes `.cache/lighting-stress/chromium/results.json` relative to the working directory, so run separate batches from separate working directories to retain both.

```js
const fixture = await test.openLightingScene();
const cadence = await test.displayCadence(fixture);
const result = await test.sampleLightingFrames(fixture, "combined", cadence.p50);
```

The fixture records the gap between successive `prestep` callbacks and measures Phaser CPU work from `prestep` to `postrender`. The gap leading into sample index `i` is compared with CPU samples at `i - 1` and `i`. Late intervals exceed 1.5 times the per-trial quiet cadence median. Estimated missed refresh slots come from the callback intervals.

## Chrome retest results

Chrome 158.0.8127.88 on Windows used WebGL 1.0 over Intel UHD Graphics `0xA7A8`, ANGLE D3D11, driver `32.0.101.6790`. Browser CDP reported hardware WebGL enabled. The game's GL context independently identified the same Intel adapter and D3D11. The first batch's local driver flagged a literal string mismatch because CDP appended the driver version. The summary revalidated those 12 trials against both sources using the adapter ID and backend. All 36 trials passed the existing lighting, terrain, population and browser diagnostic checks. Every sample window started and ended with 84 Frost Rats and processed 6,300 surface events.

The percentiles below pool the samples within each batch. The historical tables above use the median of trial percentiles.

| Batch | Trials / intervals | Quiet median range (ms) | Interval P95 / P99 / max (ms) | CPU P95 / max (ms) | Late / estimated missed | Intervals ≥50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline A | 12 / 1,680 | 6.9–7.6 | 8.0 / 12.8 / 26.9 | 6.0 / 8.9 | 34 / 37 | 0 |
| Baseline B | 16 / 2,240 | 6.9–7.3 | 7.8 / 13.5 / 38.1 | 5.2 / 8.3 | 51 / 67 | 0 |
| CDP trace | 8 / 1,120 | 6.9–7.3 | 7.6 / 12.3 / 21.5 | 5.2 / 7.3 | 19 / 21 | 0 |

- The original 130.3 ms interval did not recur in 5,040 samples. The longest baseline interval was 38.1 ms in batch B, trial 10, sample index 46 (zero-based, fixture frame 86). Adjacent Phaser CPU work was 4.5 ms and 3.7 ms. This trial was untraced.
- The eight Chrome performance traces reported no trace data loss. In the longest traced interval (21.5 ms in trial 2, sample index 97), the trace measured 21.4 ms between `lighting:pre:136` and `lighting:pre:137`. The previous Phaser frame reached `postrender` after 5.2 ms, leaving a 16.2 ms gap to the next `prestep`. No prolonged renderer main-thread task or GC occupied the gap. Chrome recorded `SendDidNotProduceFrame` around +12.4 ms and a 5.2 ms `DXGISwapChainImageBacking::Present` on the GPU process from +15.2 ms. The next `ProxyMain::BeginMainFrame` began at +21.1 ms. This locates the observed delay between frame callbacks in the browser's frame delivery timeline. It does not establish the cause of the 38.1 ms or 130.3 ms events or identify a game code issue.
- Raw per-frame JSON is in `.cache/lighting-chrome-retest/{baseline-a,baseline-b,traced}.json`. The longest traced gap is in `traced-2.trace.json.gz`, with the extracted event offsets in `trace-notes.txt`. The prior runs' files were retained.
- `pnpm typecheck`, `pnpm fix`, `pnpm build`, and `git diff --check` passed. Biome applied zero fixes. Hashes of all 307 tracked and untracked files under `src/frontend/src` matched before and after the check. This pass made no game or fixture source edits.

## Still to verify

- The 130.3 ms event has no aligned trace. If a similar gap recurs, keep the raw Chrome trace and compare main-thread, compositor, and GPU timestamps against the adjacent Phaser measurements. Chrome's timeline alone leaves OS scheduling and hardware-level waits unresolved.
- Native Safari on Apple hardware is on hold. The device page and its export procedure are available when the task resumes.

## Batch 01 source and verification

CraftPanel.tsx shares the eligibility condition with the Craft button:

    return row.unlocked && row.blockedReason === null && row.shortfallText === null;

The view composes category, locked-state, readiness, unread-state, and case-insensitive search before rendering. No check changes the simulation or the action's existing validation.

- PASS: pnpm typecheck, pnpm check, pnpm fix, pnpm test (184/184), pnpm build, and git diff --check for the changed game source.
- PASS: pnpm test:e2e tests/e2e/crafting-filters.smoke.spec.ts and tests/e2e/game.smoke.spec.ts (6/6) against the production Vite preview using installed Chrome. An isolated Playwright profile saves and reimports a deterministic Adventure fixture with a ready recipe, blocked recipes, and one unread recipe. The real UI verifies typing, ingredient search, both filter outcomes, clearing the unread badge, empty-state reset, and Escape.
- To verify next: narrow/touch layout and native Safari. No claim about combat, save recovery, or frame timing follows from this change.

## Batch 02 minimal implementation and verification

- CraftPanel uses showModal() with a cleanup close(), and onCancel calls commands.closeCraft(). Its scroll container uses min-h-0, overflow-y-auto, and overscroll-contain underneath a non-shrinking header.
- Modal keystrokes are tracked from their initial keydown so Phaser cannot suppress the browser's Space activation on keyup. Keys that were already held before opening can still release through Phaser.
- RecipeCard was extracted to keep each file focused. canCraft remains the shared display/filter rule; PixelButton's preserveFocus is opt-in and defaults to the old behavior.
- Passed: pnpm typecheck, pnpm fix (zero fixes on final run), pnpm build, pnpm test (184/184), and git diff --check.
- Passed: the production Chrome Playwright command below (8/8). Tests seed an isolated Adventure save through the actual UI to reach a deterministic campfire, then exercise keyboard focus, search and reset behavior, two touch viewport sizes and the standard Adventure/Survival smoke tests.

    pnpm test:e2e tests/e2e/crafting-filters.smoke.spec.ts tests/e2e/game.smoke.spec.ts

- Not verified: native Safari, a physical touchscreen, the real software keyboard, and screen-reader output. Survival crafting was not modified.

## Batch 03 source guide and verification

- objective.ts derives material totals from the existing recipe. interactionGuidance.ts formats region, relay, and beacon prerequisites; the actual gate action shares gateAccess with that module.
- Overlays.tsx clamps the existing projected CSS position using ResizeObserver dimensions, without measuring layout each game frame. PlayControls.tsx is a native collapsed details section, added without replacing pause/save controls.
- Passed: pnpm typecheck, pnpm fix, pnpm build, pnpm test (186/186), and git diff --check.
- Passed: 12/12 production Chrome Playwright tests in adventure-guidance.smoke.spec.ts, crafting-filters.smoke.spec.ts, and game.smoke.spec.ts. The new cases cover an actual camp upgrade, refusing and then opening the Old Mill gate, expanding/collapsing Controls, and tapping the campfire prompt after checking extreme projected positions in a touch viewport.
- Beacon and relay text have direct logic tests. Native Safari, physical touch hardware, and a full end-to-end late-game run remain unverified.

## Batch 04 source excerpts, results, and remaining verification

- `core/survivalWarnings.ts`: check `hero.hunger <= stats.hunger.max * 0.25`; check `state.phase === "night" && !hero.inFire && hero.light <= stats.light.max * 0.2`. Resolve available restorative text from the item JSON and quick-slot order. `Hud.tsx` renders empty-to-warning text in semantic output elements.
- `RunSession.ts`: include `e.payload.hp === 0` before saving `lastCause`. `defeatGuidance.ts` maps supported causes to plain-language feedback and uses neutral text when it cannot name the cause.
- `ResultScreen.tsx`: constrain the card with `max-h-full overflow-y-auto overscroll-contain`, prevent children from shrinking, and focus the result region without scrolling on entry.
- Passed: `pnpm typecheck`, `pnpm fix` (no changes), `pnpm build`, `git diff --check`, `pnpm test` (189/189), and production Chrome smoke tests (16/16: survival feedback, Adventure guidance, crafting filters, and general game smoke). Smoke fixtures use Adventure's actual Import Save / Continue Game path and trigger real hunger and darkness damage.
- Still to verify: Physical touch, Safari, and assistive technology announcement timing. Other outcome causes have rule-level coverage rather than full playthrough coverage; Eternal variants and the standalone Survival page were not changed by the Adventure HUD work. A resumed Adventure run's defeat count is still session-local and is a separate candidate for follow-up.

## Batch 05 source excerpts, tests, and remaining verification

- `quickSlots.css`: at short or narrow sizes, use `flex-wrap: nowrap; overflow-x: auto` and a 52 × 44 CSS pixel slot. `QuickSlots.tsx` uses `disabled={slot.count === 0}` while keeping slot identity.
- `titleInfo.ts` derives a checkpoint only from `load.snapshot`; `phaseLabel(day, phase)` is shared with the live HUD. `TitleScreen.tsx` connects the summary to Continue with `aria-describedby`.
- `RunSession.ts`: set `resumedFromSave` only when Continue found a validated snapshot. `resultView.ts` shows “Enemies defeated since loading” only in that case.
- Passed: `pnpm typecheck`, `pnpm fix` (no fixes), `pnpm build`, `git diff --check`, `pnpm test` (189/189), and production Chrome E2E (13/13 across quick-slots/checkpoint, survival feedback, and portable saves). The new tests check nine slots at 360 × 230, using slot 9 after scrolling, one-to-zero empty transition, a real imported Night 2 save and its live HUD, plus resumed-run results.
- Unverified: Native Safari and a physical touch device. The short-screen case used browser emulation. Kill counts before loading are not persisted by this batch.

## Batch 06 source excerpts, verification, and remaining risks

- `TouchInput` holds directions keyed by pointer ID, clamps the summed axes, and consumes `dashPending` once. `GameScene` merges these axes into the existing move input and clears held/queued input outside live play.
- `TouchControls.tsx` captures a pointer on hold and releases on pointerup, pointercancel or lost capture. Attack uses the existing scene command. The touch overlay is CSS-gated to a coarse pointer and does not mount in Eternal Mode.
- Checks: `pnpm typecheck`, `pnpm fix`, `pnpm build`, `git diff --check`, 191/191 unit tests, 13/13 production Chrome smoke tests (touch-only Adventure, Adventure guidance, and quick slots/checkpoint). Chrome tests verified real position changes, a pause during a held pointer, attack cooldown, dash cost and movement, visible touch help, and desktop suppression.
- Risks: No physical phone or native Safari test; multi-pointer composition has unit coverage. This verifies the core touch controls, not a full end-to-end late-game playthrough.

## Batch 07 source excerpts, tests, and remaining risks

- `TouchInput.holdAttack` queues a press then remains held by pointer ID; `GameScene` merges it with the keyboard and existing command queue.
- `HudModel.dashCooldown` and `canFuelDash` are derived from movement rules; the control state follows the current run without modifying it.
- `touchPreference.ts` writes the mode and movement side to a separate local preference key; the overlay remains gameplay-only and stays above the hotbar.
- Passed: `pnpm typecheck`, `pnpm fix`, `pnpm build`, `git diff --check`, 192/192 unit tests, and 10/10 Chrome production smoke cases across basic touch and touch ergonomics. Verified forced visibility across reload, spacing, mirrored positions, held-repeat attack/release, and both dash status branches.
- Not tested: native Safari, physical phones, and assistive tech. No save, balance, or keyboard-binding changes.

## Batch 08 source excerpts, tests, and remaining risks

- `TitleScreen.tsx`: remember the checkpoint revision when opening the replacement confirmation. No new run starts until the player chooses Start new run. Import `version` from the frontend package.
- `usePausedSave.tsx`: expose pending/success/failure inline and only offer Leave without saving after an exit-save failure.
- `bindSceneCommands.ts`: await real save results and refuse automatic title navigation after a failed write on a live paused Adventure. The explicit discard path does not write.
- Passed: `pnpm typecheck`, `pnpm fix`, `pnpm build`, `git diff --check`, 192/192 unit tests, 11/11 production Chrome smoke cases (save feedback, portable saves, and crash recovery).
- Unverified: Physical devices and native Safari. The resume and settlement data formats did not change.

## Batch 09 source excerpts, tests, and remaining risks

- `buildFieldJournal(state, sys, noteIds)` uses validated state and existing JSON definitions. GameScene creates the model on entering Adventure Pause and clears it on all other screens; it is not persisted.
- `AdventureJournal.tsx` uses native details sections; the Pause panel remains scrollable even when several sections are expanded.
- Passed: `pnpm typecheck`, `pnpm fix`, `pnpm build`, `git diff --check`, 195/195 unit tests and 12/12 production Chrome smoke cases (journal, Adventure guidance, save feedback). Smoke cases verified all four sections through the game's actual load and pause flow.
- Unverified: Native Safari, physical touch, and in-game play through every hazard type. Frozen Brook terrain advice has unit coverage; current region and flavor text have browser coverage.

## Batch 10 source excerpts, package verification, and remaining risks

- `playerFeedback.ts` validates a separate UI preference document. The existing combat feedback gates shake and the hero effect setters honor the visual switch. HUD text uses a CSS-only opt-in selector. The Adventure/Eternal sound-effect mixer uses one GainNode, without changing the existing audio function signatures.
- Passed: `pnpm typecheck`, `pnpm fix`, `pnpm build`, `git diff --check`, 197/197 unit tests and 14/14 Chrome E2E cases running from a clean extraction of the exact ZIP. The browser suite verifies real Phaser shake/tint calls during damage, actual CSS font size, live Web Audio gain, Adventure startup, Eternal loadout, Survival world creation, and the field journal.
- Package: `Emberwood-v4.1.0-2026-11-29-Playable.zip`, 48 files, 3,685,913 bytes. SHA-256: `498468C4EAB7055FAF78DDC450D14DAB0F4C994C90F933E283A998A8E98E314D`. Extracted files matched the staged files by SHA-256. The ZIP contains only compiled game assets, a loopback-only local runner, a Windows launcher and run instructions. It does not include game saves, private configuration, source or user data.
- Unverified: physical phones and native Safari; the packaged smoke checks launch the game modes but do not complete late-game runs. A different host or port uses a different browser storage origin; use the game's export/import workflow if migration is desired.

## Antigravity R2 交接快照

# Merge: 40 Optimizations R2 + Batch 01–10 playable updates

## 1. Tool and changed files
Antigravity, merging `patches/emberwood-40-r2-task14.patch` onto baseline `e630e18` + Batch 01–10 (27 files merged + docs):
- `src/frontend/src/game/world/heroAnimations.ts` (245 lines; size warning)
- `src/frontend/src/game/textures/worldTexture.ts` (222 lines)
- `src/frontend/src/entities/EnemyEntity.ts` (86 lines), `src/frontend/src/game/feedback/CombatFeelController.ts` (478 lines; size warning), `src/frontend/src/game/feedback/TelegraphDrawing.ts` (260 lines; size warning)
- `src/frontend/src/game/world/EntityViews.ts` (335 lines; size warning), `src/frontend/src/game/world/SnowClockArt.ts` (321 lines; size warning)
- `src/frontend/src/systems/combat/`: `skirtLight.ts` (111), `spawnPopulation.ts` (154), `spawnRules.ts` (130), `stealthFlank.ts` (68), `tacticalMovement.ts` (157)
- `src/frontend/src/systems/itemEffects.ts` (126), `src/frontend/src/systems/survival/`: `campApproach.ts` (79), `campCritters.ts` (148), `fenceMasks.ts` (38)
- `src/frontend/src/systems/world/`: `flowField.ts` (197), `interact.ts` (297; size warning), `lightGrid.ts` (362; size warning), `worldContext.ts` (308; size warning)
- `src/frontend/survival.html` (6073 lines; size warning)
- New R2 tests: `hotPathParity.test.ts` (82), `lightEquipment.test.ts` (74), `localFlowLight.test.ts` (47), `optimizationRevision.test.ts` (118), `survivalCampNavigation.test.ts` (84), `tacticalOptimization.test.ts` (19)
- Docs: `docs/AI_HANDOFF.md`, `docs/HANDOFF.md`

## 2. Verified items
- `pnpm.cmd typecheck`, `pnpm.cmd fix` (346 files clean), `pnpm.cmd build` passed.
- `pnpm.cmd test`: 309/309 unit tests passed (including all 6 R2 suites + Batch 01–10 tests).

## 3. Unverified and known risks
- Playwright E2E (`pnpm.cmd test:e2e`), browser playtesting (Adventure & Survival), and re-packaging a playable ZIP were not run after the merge.
- `tests/spatialRuntime.test.ts` (`32 x 32 Weighted flow field single-time recalculations`, `samples[255] < 1ms`) failed once at `4.419 ms` on the initial run before passing on re-run (CPU/GC jitter sensitive).

## 4. Locked interfaces and constraints
- `HeroVisual` sheet variant preserves `emissiveKey: string | null` and `emissiveTorch: boolean`; cache refreshes if `emissiveKey` changes.
- `bakeWorldCanvas(world, art, snow)` preserves the `snow: HTMLCanvasElement | null` signature (R2 #05 `makeSnowfield` superseded).
- Batch 01–10 `playerFeedback`, save schemas, and VFX public interfaces remain intact.

## 5. Next turn tasks
- Run `pnpm.cmd test:e2e` and playtest Adventure/Survival in-browser; optionally rebuild the playable ZIP.
- Commit/organize the working tree or split oversized warning files (`>= 240` lines).

## 本次合并的关键源码与验证

`src/frontend/src/core/save.ts` 在现有存档包络中写入可选契约字段。

```typescript
{
  schemaVersion: RUN_SCHEMA_VERSION,
  savedAt,
  playtestGeneration: playtestSaveGeneration ?? undefined,
  state,
  difficultyContracts: contractArchive(state),
}
```

`src/frontend/src/game/scenes/GameScene.ts` 让键盘和触摸冲刺共用失衡限制。

```typescript
dashPressed:
  (input.dashPressed || touch.dash) &&
  !isPostureBroken(this.session.state),
torchStancePressed: this.pendingTorchStance,
```

- `pnpm typecheck`、`pnpm fix`、`pnpm build` 和 `git diff --check` 通过。最新工作树 309/309 项单测通过。
- Chrome 生产版 50 个既有场景及 1 个新增契约场景通过，包含复跑通过的 3 个场景。提交 `b6d9db9` 后从最新构建复验 4 个关键场景，覆盖两种模式启动、便携契约存档与重开、音效音量。
- 开发服存档隔离与完整冒险回归均通过。完整回归覆盖祝福选择、旧存档恢复、采集、入夜、首领范围攻击及点亮信标。

- 制作回归改用当前输入模式可见的营火入口。完整冒险回归补上新局确认、首领祝福选择和新版首领状态。

- 待验为五条契约全开的长局难度与奖励节奏，以及真机触屏和 Safari。加重浏览器负载时，既有流场耗时测试曾出现超时采样，最终单测复跑通过。

## V5 最小差异与验证

`package.json` 和 `src/frontend/package.json` 应用相同的版本变更。

```diff
-  "version": "4.1.0",
+  "version": "5.0.0",
```

冒险标题和生存页眉读取前端包版本。发布继续使用现有存档格式和迁移。

- `pnpm typecheck`、`pnpm fix`、`pnpm build` 和 `git diff --check` 通过。309 项单测通过。
- Chrome 生产构建通过 5 项定向用例，覆盖标题版本、Adventure 启动、Eternal 配装、Survival 种子建档，以及余烬契约的便携存档、结算和重开。另在生产生存页眉确认 `v5.0.0`。
- 五条契约全开的长局平衡、物理触屏及 Safari 仍待实测。

## CI 门禁摘录与验证

`.github/workflows/check.yml` 中的触发配置

```yaml
on:
  pull_request:
    branches: [main]
  push:
    branches: ['opt/*']
```

独立成功条件覆盖 `pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm check`、`pnpm test` 和 `pnpm build`。根脚本会运行前端 `tsc --noEmit`，前端配置启用了 `strict`。Survival 的 JavaScript 仍由构建和现有测试覆盖已检查的行为，优化 PR 还应核对导出名称、调用约定和变更文件清单。

- 本地 Node 22、pnpm 10.26.1。临时空工作区从本机缓存执行锁定离线安装通过。
- `pnpm.cmd typecheck`、`pnpm.cmd check`、`pnpm.cmd fix` 和 `pnpm.cmd build` 通过。Biome 检查 370 个文件，未改写源码。309/309 单测通过，生产构建生成 `index.html` 和 `survival.html`。
- 本地解析 YAML 并核对触发条件、检查名称和命令顺序。隔离工作区中，跨模块 TypeScript 参数类型不匹配报 `TS2345`，JavaScript 缺失命名导出报 `MISSING_EXPORT`，两条命令均以非零状态退出。
- 待验证 GitHub 托管运行器上的两类触发，以及设为必需检查后红灯和直接推送的合并保护。现有 `Game Health Check` 继续承担浏览器回归与生产构建产物，可一并设为必需检查。

## 本轮 Eternal 键盘优化：源码摘录与最终验证

职责分工：`useLoadoutKeyboard.ts` 负责面板初始焦点、键盘事件及关闭后的焦点恢复；`EternalPrepPanel.tsx` 只连接该 Hook 并保留模式/批量操作焦点；`InputController.ts` 清除被界面接管时的游戏按键。未改变配装额度、补给周期、战斗计时、存档、Phaser 3.90.0 或 VFX。

最小差异（`game/input/InputController.ts`）：

```diff
 poll(): PolledInput {
+  if (document.activeElement?.closest("[data-game-input-block]"))
+    this.flush();
   const k = this.keys;
@@
 flush(): void {
-  this.poll();
+  for (const key of Object.values(this.keys)) key.reset();
+  for (const key of this.slotKeys) key.reset();
+  this.torchStancePressed = undefined;
 }
```

关闭恢复只在 `uiStore.get().screen === "playing"` 且当前焦点为 `document.body` 时执行，避免覆盖结算页或其他已聚焦按钮。优先寻找 `[data-eternal-resupply]`，不存在时选择 `button[aria-label="Pause"]`。准备面板的 Escape 调用 `commands.pause()`，补给面板的 Escape 调用关闭回调。

测试夹具通过 Phaser 现有 `Systems.step` 捕获真实场景；补给由 `RunSession.advance` 正常推进到 90 / 180 秒阈值产生，夹具只维持临时角色的生命、饱食度和亮度。未向产品添加测试全局或修改真实玩家存档。

- **类型/格式/构建**：顺序执行 `pnpm typecheck`、`pnpm fix`、`pnpm build`，均退出 0；Biome 474 个源码文件，修正本轮一处格式。随后只读 `pnpm check` 通过。
- **单测**：`pnpm test` 349/349，通过；未调整既有流场计时阈值。
- **回归范围**：新文件包含八项测试，覆盖模式及批量操作、Space、准备阶段暂停/恢复、死亡后重开、补给关闭、最后一份领取、连续两份领取、按键释放及战斗继续计时；另复测既有 HUD、键盘准备和触屏操作。
- **生产浏览器结果**：独立生产预览端口 `4188` 上 Chrome 13/13 通过，测试命令退出 0（46 秒）。首次由 Playwright 托管预览时，12 项场景通过后 Windows 退出流程阻塞；终止旧启动进程后，改用 `E2E_BASE_URL` 连接独立生产预览，含新增连续两份补给测试的十三项命令级复验通过。
- **仍待验证**：物理手机、Firefox / Safari 及自然长时间战斗；本轮未运行全部浏览器套件。并行 Survival 第 7 批、纹理及 CI 改动保留，未提交、未推送。
- **临时服务清理**：直接启动的开发服务 `4187` 与独立生产预览 `4188` 已关闭；首次托管预览的 `4180` 可能残留。自动审批拒绝终止 PID `27568`，理由为系统进程查询受限、无法核验归属，可能影响无关服务。未绕过拒绝，已询问用户是否保留服务或授权继续核验后关闭；不影响上述代码验收。

## 本轮 Survival 补给：最小差异与验证

共享 `provisionProblem(provision, survival, player)` 供背包与真实消费入口使用。只要存在缺失生命、可恢复饱食、实际延长抗寒，或原 `useHotProvision` 能恢复 Cozy 温度/最低饱食/发抖状态，即可消费。Cozy 的预检只修改临时需求对象，不会触碰真实世界。

`survival/farmCareAndFood.js` 的关键边界：

```diff
-if (!provision || s[id] <= 0) return;
+if (!provision) return;
+if ((s[id] ?? 0) <= 0) {
+  reportProvision(`No ${stockLabels[id]} left.`, phase, "denied");
+  return;
+}
+const problem = provisionProblem(provision, survival, player);
+if (problem) {
+  reportProvision(problem, phase, "denied");
+  return;
+}
@@
-survival.warmUntil = survival.cozyMode
-  ? Math.max(survival.warmUntil, until)
-  : until;
+survival.warmUntil = Math.max(survival.warmUntil ?? 0, until);
```

消费前记录生命、饱食、温度和发抖状态；成功后用实际差值组装消息。饱食和温度使用前后 `Math.ceil` 之差，与 HUD 的整数显示一致；抗寒展示保留后真正剩余的秒数。缺货或无收益的拒绝信息同时写入野外日志和当前背包状态，拒绝不扣物品、不触发收益粒子、不保存。

- **实测数值**：已有 `warmUntil=200`、`age≈10` 时吃 20 秒烤鱼，旧版将截止时间降到约 30.25；新版仍为 200，读档后保持。缺 1 生命时绷带只显示 `Health +1`；饱食约 98 时浆果显示 `Fullness +2`。
- **单测**：新增 `tests/survivalProvisions.test.js` 15 项，修复前 4 通过 / 11 失败，修复后 15/15；随后全量 `pnpm test` 364/364，退出 0。覆盖标准/Cozy、play/pack、无收益、真实延长、低温与发抖、缺货及恢复上限。
- **生产浏览器**：新增五项旧包 0/5、新包 5/5；另复测八项家畜、时段、床、农田和营火用例，合计 Chrome 13/13，退出 0。全部由真实标题入口与正常右键/按钮/Enter 触发；存档夹具仅在独立测试浏览器内。
- **质量检查**：按顺序 `pnpm typecheck`、`pnpm fix`、`pnpm build` 通过；随后只读 `pnpm check` 通过（475 个源码文件），`git diff --check` 通过。未调高既有性能测试阈值。
- **接口与范围**：`createFarmCareAndFood`、`createCampPackUi` 的导出与返回键不变；自动选食优先级、JSON 物品数值、存档格式/版本、Phaser 3.90.0 与 VFX 接口不变。其余既有改动的文件校验和保持。
- **工具收尾**：本轮程序化生产预览 `4190` 通过其自己的 stdin 关闭指令正常退出 0，未使用 PID 终止，也未操作旧 `4180` 服务。
- **仍待验证**：真实手机、Firefox/Safari、自然长局连续冷热补给；本轮未运行全部浏览器套件。本轮与此前已验证代码、测试和交接文档随本次 Git 提交保存，未推送；独立 CI 文件及导出 Markdown/ZIP 保留为未跟踪文件。

# Codex · 2026-11-30 风雪视觉层微优化

- **任务**：结合用户提供的 Kenney Tiny Dungeon、Phaser 3.90 粒子和 Mindustry 天气方向参考，先在不改变天气数值、光照、战斗、存档和 Survival 独立 Canvas 架构的前提下，改善风雪粒子的自然度。
- **基线提交**：`e5a4532`；工作区保留 `.github/workflows/check.yml`、`Emberwood-AI-Source.md` 和导出 ZIP 为未跟踪文件，本轮不纳入。
- **本轮改动**：`src/frontend/src/systems/survival/weatherRenderer.ts`；每个天气粒子新增稳定的 `drift` 随机因子，风速按粒子轻微扰动，暴风扰动幅度高于普通雪；未引入依赖、未改变 `createWeatherRenderer` 返回接口。
- **复现步骤**：从 Survival 正式入口进入，等待或用隔离存档进入 `light_snow` / `blizzard`，观察不同雪粒子的横向移动速度；检查营火遮蔽、雨水落点和天气转场仍按原逻辑运行。
- **验收标准**：同一天气中粒子不再整齐同速；风向仍由 JSON 的 `windX` 和天气状态 `gustPhase` 决定；遮蔽衰减、粒子数量、下落速度、雨滴落点和已有天气数值保持不变；减少动作模式仍使用既有粒子上限。
- **开源依据**：用户参考了 [Kenney Tiny Dungeon](https://github.com/KenneyNL/Tiny-Dungeon)、[Phaser](https://github.com/phaserjs/phaser) 和 [Mindustry](https://github.com/Anuken/Mindustry)；本轮只借鉴 16×16 像素层次、粒子批量更新和方向性天气的设计思想，没有复制代码或素材，也没有把 Phaser 引入 Survival 独立 Canvas。
- **最小差异**：`pool` 粒子记录增加 `drift: 0`；`reset` 为每个粒子分配 `[-1, 1]` 的稳定扰动；更新时使用 `mods.windX * (1 - 0.55 * cover) * (1 + p.drift * (kind === "blizzard" ? 0.16 : 0.08))`。
- **验证**：`pnpm.cmd typecheck` 通过；`pnpm.cmd fix` 通过，Biome 检查 475 个文件且无格式改动；`pnpm.cmd build` 通过。此前 PowerShell 直接执行 `pnpm` 会被本机脚本执行策略拦截，改用 `pnpm.cmd` 验证。
- **仍待验证**：真实手机、Firefox/Safari、长时间暴风自然场景及低端设备帧时间；本轮代码和交接文档随本次提交保存，未推送。

# 本轮末尾摘录 · 原创贴图准备（91210b1）

- **源稿**：`tiles.json` 的 `size: 16`；雪地色板 `#A8B9D1/#8497B2/#DCE7F5`；冻土色板 `#50616E/#43515E/#829399`；每行 16 个色号、每图 16 行。
- **最小差异**：仅新增美术源、PNG 和离线导出工具；`BootScene.TERRAIN_FILES` 仍为空，`createTerrainSprites` 与 `registerTerrainTextures` 未改动。
- **已执行**：导出脚本成功；两次 LibreSprite 批处理退出 0；用 `pngjs` 解码两图确认 16×16 且与草稿 RGBA 完全一致；人工检查 3×3 最近邻平铺预览；typecheck/fix/build 通过。
- **仍待验证**：用户确认模式及冻土映射、运行时加载与失败回退、固定种子/镜头下真实昼夜火把画面、重复纹样观感与设备表现。当前产物是准备稿，不能据此声称游戏贴图替换已完成。

# 本轮末尾摘录 · Adventure 雪地 PNG（91210b1）

```ts
// BootScene.ts: only the authored snow diffuse is supplied; normals use the existing bake.
const TERRAIN_FILES: Partial<Record<DualSurface, { diffuse: string; normal?: string }>> = {
  snow: { diffuse: "snow.png" },
};
```

- **固定条件**：seed 42；英雄 (456,600) 位于实际雪地且离营火 >200px；1024×640 视口，相机 scroll (-56,280)、zoom 3；白天 elapsed 120，夜晚 390；火把按 JSON 最大燃料或 0；视觉时间 10s、游戏核心冻结。基线和新稿相机元数据逐项一致。
- **真实浏览器**：基线 WebGL / `?light2d=0` / Canvas 共 9 张；新稿上述三条路径及 PNG 404 回退共 12 张。验证 16×16 diffuse、法线存在条件与非平坦性、临时输入清理；新稿 baked pixels 与资产完全相同，缺图 baked pixels 与原 `paintTerrainBase` 完全相同；捕获非预期 console/pageerror 作为失败。
- **截图验证**：固定雪地采样区对比白天、夜间燃烧和熄火的 RGB，验证白天更亮、火把更亮且色调更暖。合成图 `.cache/terrain-art/day-night-comparison.png` 左为基线、右为新稿，上为白天、下为夜晚。已人工检查。
- **生产验证**：主文件、美术源、dist 的 SHA-256 均为 `68CF88AE1374B96F5C37D073C258EA33AA1072CBFC23C7F9B3B99D60D9428330`；系统 Chrome 现有 `game.smoke.spec.ts` 的新游戏和重载回标题 2/2，通过零 console error 检查。
- **构建验证**：`pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd build` 均通过；Biome 475 文件无格式修改；未运行全量规则单测，因本轮唯一运行时代码变化是现有加载表的一项素材配置。
- **待验与限制**：单张瓦片仍有可见重复，下一步可评估确定性变体；尚未在物理手机、Firefox/Safari、长局或低端 GPU 验证；没有接入冻土或扩展地图材质语义。

# 本轮末尾摘录 · 确定性雪地变体（91210b1）

```ts
// snowVariants.ts: shared by WebGL tile indices and Canvas source crops.
export const SNOW_VARIANT_COUNT = 4;
export function snowVariantAt(x: number, y: number, seed = 0): number {
  let hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) % SNOW_VARIANT_COUNT;
}
// makeSnowVariants preserves the outer two pixels and changes only x/y 2..13:
// frame 0: original; frame 1: wrapped inner offset (5,3);
// frame 2: wrapped inner offset (2,7); frame 3: quiet base-color interior.
```

- **最小接入差异**：`registerTerrainTextures` 继续注册原始 16×16 snow，另经 `registerSnowVariantTexture` 注册四帧 diffuse 和可选 normal。第 0 帧保留原 normal，其余逐帧调用既有 `bakeTerrainBaseNormals(..., "snow")`，不翻转法线。`WorldView` 改用新图集；`ElementSurfaceView` 选择 `48 + snowVariantAt(x,y,world.arena?.seed)`；`bakeWorldCanvas` 用同一函数裁切对应 16×16 帧，并继续支持旧 16px 单图输入。
- **单元测试**：`tests/snowVariants.test.ts` 检查原数据不变、四种内区唯一、色板/不透明/两像素边缘、安静帧、法线长度及 alpha；带负坐标和 32 位种子回绕的稳定性、种子 42/43 差异、四帧分布与短周期排除。最终定向 snow/terrain/normal 单测 7/7；全量 `pnpm.cmd test` 366/366、0 失败。
- **真实浏览器**：`verify.mjs variants` 四路径（WebGL、`?light2d=0`、强制 Canvas、PNG 故意 404）通过 12 张截图、四帧 diffuse/normal 逐像素检查、所有雪地瓦片对应帧检查与真实保存后重载比对。Canvas 和关闭法线每条路径各检查 5,207 块无装饰雪地。各渲染模式选择样本一致，分布均为 1779/1774/1900/1874。`verify.mjs single` 的 WebGL 基线通过 3 张截图；只拦截开发响应令选择为 0，不改生产代码。
- **视觉证据**：`.cache/terrain-art/variants-comparison.png` 已人工查看；相同 seed 42、英雄 (456,600)、镜头 scroll (-56,280)、zoom 3、elapsed 120/390，对比图可见整齐重复被打散，仍保持原色调；日间亮于夜间，夜间燃烧火把比熄火更亮更暖。新的探针按实际 Vite 模块 URL 附着，避免 HMR 生成另一份场景类；没有加入生产全局。
- **生产与质量**：生产预览 `4194` 上 Adventure 新游戏、刷新回标题、Eternal 准备到战斗 HUD 共 3/3 通过；`pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd build`、只读 `pnpm.cmd check` 与 `git diff --check` 通过；Biome 检查 477 个文件。master/public/dist 雪地 PNG 的 SHA-256 仍一致为 `68CF88AE1374B96F5C37D073C258EA33AA1072CBFC23C7F9B3B99D60D9428330`。
- **兼容约束与待验**：Phaser 3.90.0、VFX 公共接口、JSON 数值、碰撞/地形含义、存档格式与版本不变；legacy/base 地图没有 arena 时种子为 0。图集只在启动构建一次，无逐帧随机或重烘焙。冻土未接入；物理手机、Firefox/Safari、低端 GPU、长局观感及雪地/冰岸衔接仍待验证；本轮不声称已覆盖完整浏览器套件。

# 最终摘录与验证 · Batch 7 合并（本地基线 91210b1）

## 合并后的最小源码摘录

```ts
// runElements.ts: only visual coverage changes; terrain IDs stay intact.
if (!isEternalRun(state)) {
  const snowfall = getWeatherDef(state.weather.weatherId).snowfall ?? 0;
  const change = snowfall > 0 ? snowfall * 3 : -1 / 48;
  state.trailSnow = Math.max(0, Math.min(1, state.trailSnow + change * dt));
}
// snapshot.ts validates/clamps the optional trailSnow field and defaults old saves to 0.
// weatherRenderer.ts composes incoming seeded gusts with HEAD's particle drift:
const wind = frameWind * (1 - 0.55 * cover)
  * (1 + p.drift * (kind === "blizzard" ? 0.16 : 0.08));
```

```ts
// adventureViewport.ts: native 400x225, integer CSS zoom; small-screen fallback.
const factor = available < 1 ? available : Math.floor(available);
if (factor === scale.zoom) scale.refresh();
else scale.setZoom(factor);
// GameScene.ts uses EVT.swing for ordinary slash; riposte uses the existing thrust.
// CombatMotionVfxLayer retains syncHeroSlash(state, sys) for timer-driven consumers.
```

```js
// particles.js: additive option, old factory return methods unchanged.
const parallaxSnow = snowParallax && !reducedMotion;
// Reuse spawn roll for snowDepth; draw offsets never change simulation coordinates.
// Baseline reduced motion already disables ambientAt; no new ambient policy is introduced.
```

## 素材来源与本轮验证结果

- **素材**：保留原创雪地与未接入的冻土主稿、原创矿脉 PNG/JSON。冰霜宝箱源于 DragonDePlatino/DawnBringer，经 Tommy Ettinger 的 [DawnLikeAtlas 固定版本](https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302) 导出；[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名位于 `src/frontend/public/assets/CREDITS.txt`，随构建分发。ZIP 所述离线 Pixelorama/Tiled/jfxr 工具不作为运行时依赖引入；其过往测量不冒充本次实测。
- **必跑命令**：最终 `pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd build` 全部退出 0；Biome 检查 484 个源码文件、无修改；只读 `pnpm.cmd check` 通过。`git diff --check` 按仓库行尾设置通过；强制关闭 CRLF 转换会把既有混合行尾误报为空白，不因此重写历史文档。
- **全量单测**：最终 `pnpm.cmd test` 370/370、0 失败；包含新薄雪实际 localStorage 接口的保存/读取、旧存档默认值、天气累计/消退、预算迟滞、阵风稳定性、视差模拟/RNG 与雪地变体测试。
- **最终生产浏览器**：重新构建后系统 Chrome + SwiftShader，六份 smoke spec 合计 **25/25** 通过，零非预期 console/pageerror。覆盖 Adventure 引导/触屏提示 4、缩放/DPR 2、Eternal HUD 1、Eternal 键盘 8、基础启动/重载/Survival/诊断 5、Survival 补给存档 5。
- **缩放证据**：800×450 → 2x，1200×675 → 3x，1001×613 → 800×450 居中，320×220 → 320×180；始终原生 400×225。标题/Eternal 恢复 1001×613；DPR 2 与减少动态模式仍是 400×225。首轮失败因尺寸仍为原 2x 时测试抢读了旧位置，现同时等待实际尺寸和居中坐标，不修改游戏来迎合测试。
- **当前四路径纹理证据**：`node tools/terrain-art/verify.mjs batch7` 通过 WebGL、关闭 Light2D、Canvas、故意缺雪地 PNG 四模式；12 张昼/夜/熄火截图、diffuse/normal 逐帧匹配、7327 块分布 1779/1774/1900/1874、重载稳定；两条非光照路径各 5207 块精确裁切。采样随原生画布和镜头缩放换算；已查看当前夜景图。结果位于忽略目录 `.cache/terrain-art/batch7/results.json`，不是旧 zoom-3 证据。
- **特效/资产浏览器探针**：`node tools/terrain-art/verifyBatch7.mjs` 普通/减少动态两种模式均通过。薄雪存档覆盖率 0.7 → alpha 0.574；Flare/Dim 绘制且约 300ms 消失；普通横斩高光 1/0 次；弹反不触发旧横斩，下次旧接口仍正常；普通雪层实际有透明度像素、depth < 0，减少动态不分配雪视差层。远近组均存在、两种模拟各 792 次 RNG 调用且全部坐标/寿命一致；64×16 矿脉解码、宝箱开合绘制不同。探针只在隔离测试上下文附着，没有生产调试全局。
- **资产一致性**：雪地主稿/public/dist 的 SHA-256 均为 `68CF88AE1374B96F5C37D073C258EA33AA1072CBFC23C7F9B3B99D60D9428330`。
- **交接与提交范围**：更新 `docs/HANDOFF.md`（≤60 行，含全部改动文件行数）、架构审查和 MVP 清单。只提交游戏/素材/测试/离线工具与交接文档；四个无关未跟踪文件保留；不推送。

## 明确仍待验证

- 本轮未按 seed 52 实走矿区采矿、宝箱 E 键奖励/开盖重载防重复、F/G 实际输入和真实命中停顿/弹反场景；渲染方法探针不等同于完整玩法验收。ZIP 中这些路径的历史验证须视作外部交接记录。
- 未跑完整浏览器套件；物理手机、Firefox/Safari、低端 GPU、长局暴雪/质量降档回升、窄屏 toast 重叠、雪地/冰岸接缝与战斗观感仍待复核。冻土仍是未接入稿，不可映射成焦土。
