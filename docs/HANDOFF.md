# P0 · 生存模式随机数隔离

Codex 在本地 main a6d6e66 上建立 codex/survival-rng-isolation。P0 独立提交到工作分支，保留原有三份未跟踪设计文档。详见 [AI 交接](AI_HANDOFF.md)。

- 源码相对 src/frontend/src/，星号表示至少 240 行。systems/survival/plantSystem.ts 239。
- survival/ 下 farmCoordinates.js 203、farmCultivatedTools.js 238、newSurvivalWorld.js 79、save.js 269*、saveCodec.js 209、survivalRunContext.d.ts 147。
- tests/ 下新增 fixtures/survivalFarm.js 121、survivalPlantRng.test.js 198，复用夹具后 survivalBatch5c.test.js 152。交接文件为 docs/AI_HANDOFF.md 和 docs/HANDOFF.md。
- 种子 1–100 的成熟松树末击对照中，插入三片落叶导致的掉落差异从仅发射器 96/100、完整粒子 91/100 均降为 0/100。连续操作、固定掉落、挖掘、连收、新旧档和世界切换已验证。
- 锁定 survival.plantLoot.rng、域名 survival/plantLoot 和两个公开 RNG 注入参数。世界创建或恢复时分配游标，固定掉落不推进。v8 载荷、v6 分片、地图与回放协议不变。缺失或非法游标按种子初始化，经典档取 0，无法恢复旧全局序列。
- 七项检查通过，单测 1,257/1,257，Knip、生产入口与体积检查通过。 浏览器专项 25/25，三入口 Chromium 桌面及横屏触控模拟 6/6。
- 未跑远端 CI 或真机。后续新增采收入口须传当前世界游标，避免沿用公开函数的 Math.random 默认值。战斗反馈未动。

## 历史交接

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
