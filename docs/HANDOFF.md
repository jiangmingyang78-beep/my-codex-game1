**Codex C0 任务 08 · 2026-12-17**　[水渠与鹿观察联合验收、文件行数和复现](AI_HANDOFF.md) · A #69 与 B 独立提交。七项通过，1268 单测、26 浏览器用例及 main v6 续玩通过。沿用旅行回执和生态投影。待核对远端 CI、实机体验。
# E0 存档安全修复 · 本地 2026-12-17

[改动路径、行数和复验](handoffs/e0-save-integrity.md) · #58 33e0d09 → fix/e0-save-integrity，未推送。独立槽拒绝异常覆写，meta v1 锁内按局入账，v6 历史重访保留原英雄。
七项通过，1264 单测、6 入口、8 冒烟、13 存储开发用例通过。生产新增 17/17、既有回归 23/23、导入及崩溃恢复 9/9，全组退出 0。
锁定原槽字节检查、设备提交唯一入口及同世界回执约束。旧标签、无锁与 P2 触控偏好仍有风险。待授权复验完整 CI 与 Android。

# CI 安装与手动诊断 · Codex · ci/quality-efficiency

- 基于 PR #58 d27e4e6，首版 d7e0880 已推至草稿 #59。变更行数（* ≥240）为工作流 check 184、ci 253*、ci-e2e 268*、health-diagnostics 47，ci-check.sh 122、decide.mjs 122、ci-push-dedup.md 60，另见 AI_HANDOFF.md。
- 原生 Ubuntu 安装锁定 Chromium shell，不再刷新 apt。手动 Fast Health 复用生产入口。保留正式门禁、Windows、游戏、测试、动态分片和部署规则。check.yml 与去重摘要同步维护。
- 七项本地检查、1251 单测、预算、actionlint、桌面 8、移动 1、快速入口 6 均通过。1221+2 只核清单。首轮托管 Fast Health、两平台构建、性能及视觉均通过，生产 1219/1221。
- 修正 forest-copperloop-inchworm.smoke.spec.ts（68 行）及 survival-chunk-stream.smoke.spec.ts（82 行）采样时序，零重试专项 4/4。第二轮 1220/1221，修复 adventure-large-ink-hud.smoke.spec.ts（71 行）按键时序，零重试 3/3。下一步复核完整矩阵。详见 [交接](AI_HANDOFF.md)。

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
