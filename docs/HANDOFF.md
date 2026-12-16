# E0 回归保护 · Codex · test/e0-assertions-pages

- 基于 d0f25ab3，仅改四份生产测试与本交接。first-cycle（236 行）恢复免费占验正文可见性。present-camp（79 行）用已修渠、无伐木事件的旅程同时验证水流与完整林带，保留首轮伐木后鹿迹对照。
- adventure-feedback-multi-tab（84 行）并行启动同一上下文的两个真实标签，明确选择冒险按钮，故障注入、编辑、重试、焦点和持久化检查顺序不变。远端原日志只有 30 秒超时，本地未复现超时。
- forest-ochrepore-sponge（97 行）从中立页装载存档，冻结时钟后以 125 ms 步长读真实画布。观察窗口仍为 4750 ms，仍要求四种水流状态、减少动态效果时静止及存档字节不变。
- 本地七项门禁和生产检查通过，单测 1251/1251，桌面与触屏入口 6/6。Chromium 147、单 worker、零重试，首轮与营地等 7/7，多标签重复 3/3，海绵重复 6/6。
- 复验时核对 PR 完整矩阵及主线原生 2/12、8/12。保留所有超时、断言和工作流。#55 保持草稿。

# 六类浏览器回归稳定性 · Codex · ci/stabilize-six

- 基于 a6d6e66。只改测试和交接。冒险会话与纹理分开等待，墨术按 HUD 就绪状态输入。洞窟与乳海在载入前冻结时钟，火盆独立访客提示，钓鱼按咬钩窗口推进并重进核对库存。
- 测试文件行数（星号表示 ≥240）为 adventure-regression.js 299*、adventure-ink-reshape-cooldown 76、forest-cavern-opening 146、survival-brazier-heal 51、survival-fishing-feedback 217、survival-fishing-fixture 62、survival-ocean-milk-pool 166、fixture-clock 18。
- 本地 Chromium 单 worker、零重试，开发版 16/16、生产专项 20/20 通过。首版按 60 FPS 推进火盆遇到一次 30 秒超时，改为按 32 ms 步进后保留实际回血量与存档断言。
- 保持原生六分片、独立视觉检查和生产零重试。完整门禁见本分支 PR。当前发现 1,221 个生产用例与 2 个视觉用例，不能与旧配对样本混算。后续关注慢机时序。

# Stage D cutover

## PR #52 · 接入 97d11cb

从 605a094 接入 Stage D，解决 8 个文件冲突。保留三入口、存档接口、鹿形态与离屏绘制优化，首页选角改走 Heroes & saves。七项检查、生产与体积检查、Knip、专项 36/36 和入口 6/6 通过。待 GitHub 全矩阵检查，保留草稿，勿合并。

PR #52 同步 9ede854。保留 Forest Edge 的离屏暂停、深度排序缓存、路径预览及主线形态与事务状态。七项验证和入口测试通过，触屏钓鱼复验 3/3。继续等待 GitHub 检查，保留草稿。

## PR #52 · 浏览器回归

- 基于 b18f378 修复契约面板高度，保留可见说明与无障碍关联。五个生产测试文件覆盖现用交互、文案及稳定的雾带读回。七项检查、生产包、入口 6/6 和专项 9/9 通过。原 Linux 快照与像素哈希未变，继续跟踪 PR 检查，勿合并。

## PR #52 · CI 包体修复

- 已推送整合分支并创建草稿 PR #52，尚未合并。首轮 CI 超出 gzip 预算 32,302 字节。移除 5 张与现用无损 WebP 解码像素相同的旧法线 PNG，保留动态加载的纹理和原预算。数据、英雄单测、构建、生产检查、预算与 Light2D 冒烟通过，远端结果见 PR。

Codex · arch/pack-d-cutover. See [the acceptance record](handoffs/pack-d-cutover.md) for the base, timing, verification and limitations. Prior handoff at 9ede8542. The four prerequisite packages are in fc435eab, a direct child of 9ede8542. Include that commit when integrating.

## Changes after fc435eab

Counts in lines. A star flags files at or above 240.

- UI · LandingScreen 75, TitleModeOptions 100, TitleScreen 241*, TitleShell 49, adapters/worldText 58.
- Forest Edge · eastArt 41, mapPainter 174.
- E2E · first-cycle 235, east-bank 55, future-deer 46, world-transitions 284*, game 90, quality-gate 84.
- E2E continued · adventure-regression 95, adventure-save-fixture 73, forest-edge 182, save-crash-recovery 176, title-lossless-portraits 93.
- Tests and tools · forestFutureDeer 115, lighting-stress 101, check-runtime-perf 169, map-viewer/verifyKeyboard 189, terrain-art/verify 196, verifyBatch7 123, verifyVariants 87.
- For the full delta use `git diff --name-only -z 9ede8542 HEAD | xargs -0 wc -l`.

## Verification and contracts

- New Game allocates a world. Continue uses the last confirmed v6 world. Eternal retains device progress. The separate Heroes & saves link uses #adventure and title.manage_saves. Controls are in the pause menu.
- Release builds passed the three desktop and three touch entry checks. All 1170 unit tests passed. Browser tests use normal inputs for the first cycle and read the published shard and painted canvas.
- Keep the herd observation marks above the stump layer. Water depends on canal repair and the herd route depends on valley cover. Local deer days do not advance camp recovery.
- Do not change existing storage keys, launch intents, receipt idempotency or thresholds.

## Next verification

Run the hosted CI matrix on the combined history and check the touch flow on physical hardware. Local Pages-path verification does not publish the site.
