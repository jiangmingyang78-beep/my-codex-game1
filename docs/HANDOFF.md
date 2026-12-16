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
