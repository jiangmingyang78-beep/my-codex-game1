# 《余烬林》构建确定性与 Phaser 4.3 Arrakis 独立实验

2026-12-22 · [基准 main](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/cd1e75717fef81153d8eb0b91401250142b88073) · `cd1e75717fef81153d8eb0b91401250142b88073` · `spike/phaser-4-3-poc`

**整包直升 No-Go。单场景探索条件 Go。** 3.90 保留在主线。4.3 实验只在 [独立工具目录](../../tools/phaser43/README.md) 内运行，未替换业务依赖。核心障碍是引擎入口、渲染补丁与预算。渲染成功仍有可测色差。

## 一、历史 18 项与最新发布

**原 18 个文件逐项核实：未验证（缺少历史 Windows 归档与 SHA-256）。** 编号 01–18 只是待查范围，没有可靠文件名、构建 SHA、原始配对方式或逐项校验值。以下三类不能计为零，也不能用今天的 CI 文件名回填。

| 待查分类 | 01–18 的可判定数量 | 缺少的判据 |
| --- | --- | --- |
| 仅路径、斜杠或大小写不同 | 未知 | 原始路径不同，唯一配对且内容摘要相同 |
| 仅 hash 或内容不同 | 未知 | 同路径或由入口图唯一匹配的逻辑资产，逐字节与规范化差异分别保留 |
| 仅一端存在 | 未知 | 两侧完整清单，排除改名和同名多 chunk 歧义后的未配对条目 |

无法判定这 18 项是否改变线上行为或隔离。禁止由总数或同名推导内容一致。文件名带 hash 的两个 metaUnlocks 等同前缀输出不可按去 hash 的名字强配。

### 已有构建证据

[Pages #107](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895) 的 [release](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895/job/157562053572) 与 [deploy](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895/job/157562280262) 均实际成功。以下两台 Actions 机器使用同一主线 SHA。

| 项目 | [Linux 发布构建](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895/job/157543832139) | [Windows CI](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895/job/157543832247) | 历史 Windows 本地 |
| --- | --- | --- | --- |
| OS | Ubuntu 24.04.5 | Windows Server 2025，10.0.26100 | 未验证 |
| Node / npm | 22.23.5 / 10.9.9 | 22.24.0 / 10.9.9 | 未验证 |
| Vite / Rolldown | 8.3.8 / 1.2.19 | 8.3.8 / 1.2.19 | 未验证 |
| esbuild | 未见独立锁定包 | 同左 | 未验证 |
| base / commit | /，基准 SHA | /，基准 SHA | 未验证 |
| 所有权与禁用扫描 | 1195 源文件，56 JS，0 可选 G3；62 标记、72 文本、0 命中 | 同左，未上传 Windows dist | 未验证 |

工具版本来自 [锁文件](../../pnpm-lock.yaml) 和冻结安装，npm 是运行环境信息，仓库声明 pnpm 10.26.1。esbuild 只见可选 peer 约束，不能当成安装版本。两个 CI 的 Node 补丁级别确有差异，未建立因果。未将 Windows 和 Linux 字节混算。

**实测通过，限定 Linux 发布链。** [复核脚本](../../tools/phaser43/archive.py) 校验两个 ZIP 的 GitHub 摘要，解开 Pages artifact.tar 并比对 verified-game。各有 98 个普通文件，路径集合差 0、同路径内容差 0、大小写折叠碰撞 0。仅表示同一次构建的打包传递有效。三个入口根相对链接数分别为 index 16、survival 41、forest-edge 12，连同可识别的相对 JS 引用共 279 条去重边，未发现悬空边。动态拼接路径未穷举。

| 产物 | ID | ZIP SHA-256 |
| --- | --- | --- |
| github-pages-1 | 17534544397 | 99fdf3072804f57109b0a6e3e196436e2ad7833d92eb34084c38a097dd6d37e4 |
| verified-game-1 | 17533926782 | d7f7812616e9444edde6225599f696ccbe7fa8917f7d35ed47c59ddcd59dc5a8 |

归档独立复扫 72 个文本文件含 56 个 JS，62 个冻结标记及测试钩子、扩展事件写入特征无命中。原始 .cache/production-modules.json 不在 dist，所有权结论取自本次 CI 原构建，无法从归档还原。可选 G3 清单不代表所有功能的语义证明。核对 [flags.ts](../../src/frontend/src/core/features/flags.ts) 中 graph、ancientTree、lighthouse、bird、wolf、mechWeapon 均为 false。已有常量 ENABLE_LIGHT2D_NORMALS 未动。

### 确定性风险与最小修复顺序

1. **优先复现注入值。** [vite.config.js](../../src/frontend/vite.config.js) 第 29、70–81 行使用 VITE_BASE_PATH、CANISTER_*、DFX_*、II 配置。game/diagnostics/report.ts 第 76 行以 Local build 回退，game/createGame.ts 还读取 VITE_EXPOSE_TEST_HOOKS。#107 的 report-BIwPSgMF.js 出现完整 SHA，11 个其他文件直接引用其文件名，包括 index 和 survival。改 SHA 或 base 能引起引用级联。错误报告内容也会变，base 不正确可导致实际加载失败。没有证据把这 11 个文件映射为历史差异。扫描发布 JS/HTML/CSS/JSON 未见 CRLF、指定构建日 ISO 时间、/home/runner/ 或转义盘符样式。时间扫描未覆盖 epoch 和任意格式。两构建插件未发现主动注入构建时间。
2. **文本与路径。** [.gitattributes](../../.gitattributes) 只限定自身和少数 F1 文件为 LF。公开文本直接复制、env.json、着色器字符串仍有换行风险。[phaser-source-build.mjs](../../src/frontend/phaser-source-build.mjs) 第 26–77、94–115 行归一化路径，分块正则兼容两种分隔符。VBO 变换还原原始换行，发光片段插入 LF。Linux 上用 3.90 WebGLPipeline 源码做斜杠和 CRLF 输入夹具，归一化后输出匹配；未执行 Windows 原生构建。
3. **排序与扫描。** [production-modules.mjs](../../scripts/production-modules.mjs) 第 12、22–29、46–65 行使用 relative、去 query、统一斜杠。未做大小写折叠，盘符、软链接、虚拟模块及 src/ 过滤会影响覆盖。两插件都未使用 locale 排序。图和 chunk 清单沿用迭代顺序，可能改变 dist 外报告字节。校验使用集合与实际代码摘要，排序元数据不能修复产物差异。预算脚本同大小的 localeCompare 只影响并列名称。原有所有权正反夹具 2/2 通过。
4. **建议，未应用。** 先固定 Node 补丁版本、pnpm、锁、工作目录、base 及注入值，保留两端原始路径、大小、SHA-256、所有权 sidecar、HTML 与 import 边。随后逐一改变一个变量，用同一逻辑图重写引用后比较，再排除换行与元数据。源码、shader、二进制和运行时 URL 各自核验。只为确认受影响的文本追加 LF 规则，报告排序用固定码点顺序，大小写冲突应报错。不得改动原始字节校验，禁止仅按 basename 合并记录。

## 二、Phaser 4.3 最小兼容性实验

[可复现命令](../../tools/phaser43/README.md) · [单场景实现](../../tools/phaser43/scene.js) · [六次实测记录](../../tools/phaser43/results.jsonl) · [181 个导入位置](../../tools/phaser43/imports.csv)

### 迁移动作矩阵

文件数以固定版本 GitHub 搜索和逐文件读取为据。行数是按现有调用点估计的需改动行，含替换，不是实测工期。各行有交集，不能相加。源码路径相对 src/frontend/src。

| 范围 | 文件数 | 预估行 | 分级与行动 |
| --- | ---: | ---: | --- |
| 运行时 Phaser 默认导入 | 40 | 40–70 | 需改写但可行，中。game 30、features 8、render 1、vfx 1。按 ESM 消费方式换 namespace 并测试别名。 |
| 类型默认导入 | 141 | 141–280 | 需改写但可行，中。保留 import type，优先 type namespace，逐项检查已移除类型，避免增加运行时依赖。 |
| 入口与分块 | 4 | 90–190 | 阻断风险，高。前端 package、锁、vite.config.js、phaser-source-build.mjs。复核 dev 预打包和 production。 |
| 生存光照 | 1 | 40–100 | 单场景实测通过。render/lighting/LightingAndAtmosphereSystem.ts 第 29–37、119、142 行。正式迁移还需灯池、休眠、上传与上下文恢复。 |
| 英雄、地面、雪层 | 5 | 130–280 | 需改写但可行，高。game/textures 下 heroLighting、registerTextures、terrainTextures，scenes/BootScene，world/ElementSurfaceView。镜像法线翻红通道、Tilemap 图层与法线纹理重建均未验证。 |
| 粒子、VBO 与批次统计 | 3 + 1 测试 | 170–340 | 阻断风险，高。vfx/particleQuadLayer.js 的 batchQuad 与 tintEffect=3，game/world/Scenery.ts 的 pipelinebeforeflush，源码补丁与 tests/phaserStreaming.test.js。需迁移发光混合、批次指标与恢复断言。 |
| 墨色后处理 | 6 | 380–740 | 阻断风险，高。features/ink/view/lighting 下 InkWorldPostFX、inkPixelTarget、inkPostFxInputs、inkPostFxLifecycle、inkShaderWarmup 及 game/dev/inkShaderHmr。三套着色器、额外纹理单元、帧缓冲、预热与热更需逐项迁移。 |
| 雾、Canvas FX、减弱动效 | 5 | 20–100 | 需改写但可行，中。game/atmosphere 下 weatherRenderer、blizzardEdgeFog，game/scenes/AtmosphereRig，render/lighting/SurvivalPostFX，survival/lightingPostFx.js。保留 Canvas 路径。 |
| Matter / Camera | 0 个业务 Matter 场景，1 个 follow 入口 + 1 测试 | 0 / 20–70 | Matter 非当前阻断。相机需验收取整与高刷。game/world/cameraRig.ts 第 130 行，tests/e2e/adventure-camera-follow-offset.smoke.spec.ts。 |

项目只找到 1 个自定义 PostFXPipeline 子类 InkWorldPostFX。heroLighting 是对内置 LightPipeline.getNormalMap 的改写，粒子直接提交普通 pipeline。三处 setPipeline 调用文件为 heroLighting、ElementSurfaceView、LightingAndAtmosphereSystem。未在业务代码检出直接 setMask、createGeometryMask、createBitmapMask、preFX 调用。NormalSurface、NormalMapBaker、SpritePaint、terrainNormalMath、terrainSprites、ShowcaseCatalog 等生产或传递法线数据，应保留数据契约并做照明对照。镜像精灵、雪面、粒子与墨色未作为第二个场景移植。

### 入口与预算阻断

[3.90 包](https://github.com/phaserjs/phaser/blob/v3.90.0/package.json) 的 require 入口指向 src/phaser.js。[4.3 包](https://github.com/phaserjs/phaser/blob/v4.3.0/package.json) 的 exports 使 require 命中 dist/phaser.js，import 命中 dist/phaser.esm.js。官方 4.3 ESM 仍有 default 导出。namespace 可行，不能只替换 import 就假定完成迁移。独立工具动态 import 返回模块命名空间，与静态 namespace 的使用形式一致，未验证整库 TypeScript。

现有 createRequire.resolve 别名会先选 require 入口。对插件实际分组表达式输入 POSIX 和反斜杠路径，两个 dist 入口都落入 vendor，绕开 /phaser/src/ 补丁。丢失的包括 Matter 剔除、VBO 流式批次与特殊发光 tint。源码标记失配保护也可能因未命中路径而完全不运行。当前发布归档有 phaser-render、phaser-objects、phaser-core 三块。直接换包预计失去这三个分组，原有 streaming 测试的相对 require 也失去依据。两个路径风格结果相同，未证实会放大 Windows/Linux 差异。更大的共同块可能放大变更引用范围，须同配置双平台完整构建验证。

| 同平台测量 | 3.90 总 gzip / 最大 JS，B | 4.3 总 gzip / 最大 JS，B | 差值，B |
| --- | ---: | ---: | ---: |
| Ubuntu Actions #107 正式 dist/assets | 1,535,324 / 162,370 | 未验证 | 不计算 |
| Windows Actions #107 正式构建 | 未输出此指标 | 未验证 | 不计算 |
| Debian 13 x86_64，Node 24.24.0，单场景独立资产 | 319,491 / 316,915 | 413,299 / 410,723 | +93,808 / +93,808 |

复用 scripts/check-bundle-budget.mjs 的 measureBundle，gzip 9。两侧各包含同一个 scene.js（2,576 B gzip）和一份官方最小化 ESM。没有 HTML、未经过游戏 Vite 分组。正式预算 1,540,000 / 190,000 B，#107 余量 4,676 / 27,630 B。直接携带单个 4.3 预构建文件会超过单 JS 上限。不可把实验增量加到主线总量，3.90 的官方单文件也超限。完全替换后的整包、分块归属及发布隔离均未验证。

### 画面、性能与物理

**实测通过，限独立场景。** Linux WebKitGTK MiniBrowser，WebGL，256×144，手工生成的漫反射与法线，移动点光源。v3 使用 Light2D，v4 使用 [SubmitterQuad](https://github.com/phaserjs/phaser/blob/v4.3.0/src/renderer/webgl/renderNodes/submitter/SubmitterQuad.js) 子类，显式提供法线并设置 Submitter 角色。六个进程按 344334 串行运行，每次预热 20 帧、采样 120 帧，每轮 v4 提交 149 次，GL 错误均为 0。输入为独立夹具，未在主游戏或 CI 执行 4.3。

| 指标 | 3.90 | 4.3 |
| --- | --- | --- |
| 三轮 P50，ms | 12 / 9 / 12 | 11 / 10 / 10 |
| 三轮 P95，ms | 25 / 30 / 25 | 30 / 22 / 41 |
| 左灯，左侧下区 8×8 平均红通道 | 72.55 | 108.17 |
| 灯移至右侧，右侧下区 | 72.55 | 108.17 |
| 左灯，左侧上区斜法线 | 54.02 | 75.19 |

同位置下区增加约 49.1%，不能宣称画面等价。优先校准环境光、法线强度和光照衰减，保留原版为对照。每轮 prerender 到 postrender，含纹理刷新和 gl.finish 同步，P95 的三轮中位数为 25 → 30 ms。噪声较大，未证明加速或全游戏回退，未覆盖触屏硬件和多灯负载。

4.3 内部 addMask 的右半区 25% alpha 将 108.17 降为 27.19，左下仍为 29.63。外部 addColorMatrix().colorMatrix.grayscale(1) 将左下 RGB 从 (30,26,19) 变为 (25,25,25)。关闭灯光脉冲后第 137、140 帧采样一致。原雾带使用 CanvasGradient 与进场插值，减弱动效另控制粒子数量。此实验只覆盖静态雾遮罩及后处理组合，未验证原雾带时序、InkWorldPostFX、多纹理和 reduced-motion 全路径。

**实测通过，物理对照。** [官方变更](https://phaser.io/download/release/v4.3.0/changelog) 与六次实际读取一致。阈值从 4、6 调至 2、√6。每轮 600 步，每步 1000/60 ms，相同小球恢复系数 0.9，观测反弹 2 → 4 次。三箱叠放最后 60 步最大速度都为 0（六位小数），顶箱 y 同为 80.6525。该样本不能证明所有碰撞等价。game/createGame.ts 第 90 行选择 Arcade，当前业务没有 Matter 回归对象。不要为此打开 Matter。

**实测通过，跟随数值。** 调用真实 Camera.update 和 preRender，目标瞬移 100 px，lerp=0.2，表内为 100 / 500 ms 后的 scrollX。

| 设定 | 3.90 60 Hz | 3.90 120 Hz | 4.3 60 Hz | 4.3 120 Hz |
| --- | --- | --- | --- | --- |
| 不取整 | 73.7856 / 99.8762 | 93.1281 / 99.9998 | 73.7856 / 99.8762 | 73.7856 / 99.8762 |
| 项目传入 roundPixels=true | 72 / 96 | 91 / 96 | 73.7856 / 99.8762 | 73.7856 / 99.8762 |

4.3 使用 1−(1−lerp)^(delta/(1000/60))。项目参数下 120 Hz 在 100 ms 少跟进约 17.21 px。60 Hz 也有 scrollX 取整差异，不能把未取整数学结果等同于最终屏幕像素或主观手感。建议先保留 0.2，再验收偏移、边界、缩放及冲刺。

### 决策与回退

- **No-Go** 直接替换依赖或合入主线。当前项目仍锁定 Phaser 3.90。没有 4.3 成品归档，也未运行升级后的全量 CI。
- **条件 Go** 下一步先在隔离实验明确源码入口和 Render Node 分组，验证两平台同版本构建、分块命中、禁用模块图、原始发布包以及两条现有预算。随后验证英雄镜像、墨色 Filter、粒子叠加、上下文恢复、Canvas 回退及相机，最后用实机验收画面和操作手感。
- **备选路径** 继续使用 3.90 和当前补丁，按需独立评估 delta 归一化。实验回退只需不引入 tools/phaser43。无存档、事件、默认开关、工作流或预算迁移。
