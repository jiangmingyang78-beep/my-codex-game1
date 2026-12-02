# 《余烬林》第 16、17 批 · 足迹、路标与生存反馈

- 任务：把 `Emberwood-Batch-16-17-Source.zip` 合入当前项目，验证累计冬季改动。
- Git 基线：`6d1c0aa69cf3ba6e5ee3a23be8ec2dec4e004106`。开始时工作区已有验证过的 Batch 14–15 整合及测试时钟修正。
- 源包校验：第 16、17 批 ZIP 的 SHA-256 为 `ec2c623f9d86a6dc33d7bb25efa4a15aa407eb410aa77ce37b98e417e960b1d4`。逐路径对比第 14、15 批 ZIP `9fc89ad47cc98ea28e3024e75859a37f82f4583a10f845b62722ddae3acdfbf5`。
- 未提交改动：在前一批工作区基础上应用 29 个新一批的源码、测试及素材路径。保留前一批测试修正，给本批的两处类似测试入口也留出调度余量。四份本地交接、架构及验收文档记录两批状态。

## 复现与验收

| 项目 | 操作与验收 |
| --- | --- |
| 落雪覆盖冒险脚印 | 从旧磨坊门外世界坐标 (824, 360) 朝东走 72 px。下雪每 0.42 s 盖回脚印的一个像素，晴天停留 2.4 s 后淡出。镜头平移 (8, 3) px 后，脚印仍锚定世界地面。 |
| 旧磨坊路标 | 前往旧磨坊西侧入口。确认灯在 (936, 383) 路肩，原生 64 × 64 贴图、1× 比例、(32, 58) 锚点。隐藏贴图时光照采样一致。 |
| 雪鼬蓄力轮廓 | 让两只 Snow Weasel 的图像错位重叠，只有蓄力的一只出现 1 px 暖边。进恢复后隐藏。减动态下，静态轮廓与地面预警仍可见。 |
| 冰钓咬钩 | 生存种子 42，在冰面和下雨时分别冰钓。现有咬钩反馈触发一次六帧水花，45 ms 一帧。减动态用静态波纹，浮标、音效与咬钩窗口沿用原规则。开发页 `?biteSplash=0` 可对比原水粒。 |
| 松林风声 | 开发页 `/survival.html?pineWind=1`，种子 42，从格子 (63, −65) 向东三格进入 Deep cedars。验证松林与原风声的交叉混音，避风区和静音接入原音量包络。生产版使用现有风声。 |
| 生存性能采集 | 在 Vite 开发服务上运行拍摄脚本，分别获取同种子、天气和视口的平静与袭击 Chrome Performance JSON。用随附 SQL 可在 Perfetto 按 `EW.frame`、`EW.postProcess`、`EW.weather` 与 `EW.particleGlow` 比较。 |

在仓库根目录运行：

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm depcruise:budget
pnpm test
pnpm build
pnpm check:production
$env:VITE_EXPOSE_TEST_HOOKS = 'true'
$env:E2E_TARGET = 'snow-night'
pnpm exec playwright test
$env:VITE_EXPOSE_TEST_HOOKS = 'false'
$env:E2E_TARGET = 'production'
pnpm exec playwright test game.smoke.spec.ts batch89-weather.smoke.spec.ts
# 另开本地 Vite 开发服务（端口 4179），然后执行：
node tools/profiling/capture-survival.mjs .cache/batch-16-17-merge/profile
```

## 范围与素材

- 正式版包含脚印、路标、雪鼬和咬钩反馈。松林风声和性能注入用于开发；后一项仅在测试 HTTP 响应内挂接采样。
- 素材说明：[路标许可](../src/frontend/src/assets/adventure/old-mill-lamp-LICENSE.md)、[松林风声许可](../src/frontend/src/assets/survival/pine-wind-LICENSE.md)、[冰钓水花配方](../tools/map-viewer/previews/fishing-bite/README.md)。
- [性能采集说明](../tools/profiling/README.md) 和 [标记查询](../tools/profiling/survival-annotations.sql) 已合入。随原交接另行交付的 Perfetto ZIP 与等响度 WAV 不在本次源码包内。前一批验证见 [架构审查](ARCHITECTURE_REVIEW.md) 和 [MVP 清单](MVP_CHECKLIST.md)。

## 相关源码

`game/atmosphere/SnowFootprintLayer.ts` 存储印刻时的降雪时钟。绘制减少脚印的可见像素，直接露出原雪面。脚印和镜头在同一世界坐标系中。

```ts
const covered = Math.floor((this.snowSec - mark.snowAt) / FILL_PIXEL_SEC);
const top = Math.ceil(covered / 2);
const bottom = Math.floor(covered / 2);
```

`game/world/OldMillLamp.ts` 添加静态图片并按灯脚排序。纹理注册时为雪鼬生成一次外轮廓，`EnemyEntity` 在蓄力时同步轮廓位置、翻转、深度和透明度。

`game/textures/fishingSplash.ts` 消费既有 `fishing_bite` 反馈，素材未就绪时使用原水粒。切换世界清除水花。 `game/audio/survivalWind.ts` 的可选松林循环以 180 ms 常数交叉混音，再接入共同的风声增益。

## 本地验证

- typecheck、Biome fix/check、depcruise、依赖预算、单测 378/378、build、生产产物检查及 knip 通过。依赖 0 错误，仍有 38 项基线警告。Knip 有既有配置提示。
- Windows Chromium 冬季场景 16/16，生产冒烟 8/8。冰面与下雨的实际冰钓均只触发一次咬钩水花，松林风交叉混音、避风增益和静音断言通过。生产构建未包含松林录音或性能采集注入。
- 浏览器截图与状态采样在 `.cache/batch-16-17-merge/snow-night/`。
- 本地 Chrome 158 / SwiftShader 重新生成两份 trace，均为种子 42、小雪、384 × 224 Canvas。平静与袭击分别记录 135/132 次游戏回调，最大入镜袭击者为 0/4。直接读取两份 JSON，确认采样边界、帧、后处理、天气和粒子发光标记均存在。文件为 [平静](../.cache/batch-16-17-merge/profile/Survival-calm.json) 和 [袭击](../.cache/batch-16-17-merge/profile/Survival-raid.json)。本机未运行 Perfetto SQL。

## 待验证

- 在真实设备上试听原风与松林风的辨识度，并检查较暗光照下的雪鼬轮廓。软件渲染下的帧间隔不用于推断硬件呈现瓶颈。
