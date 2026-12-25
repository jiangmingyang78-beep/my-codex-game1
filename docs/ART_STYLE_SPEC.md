# 《余烬林：最后一炬》像素与色板规范（v1.0）

本规范适用于现行像素素材及其加载流程。沿用该素材集时继续检查网格、色板、贴图和读取路径。新表现方案按[设计简报](../DESIGN.md#scope)及生效条款核定适用范围。这里的尺寸、文件名和渲染步骤不统一指定其他模式的引擎或画风。

## 像素网格

| 资产 | 原始画布 | 对齐要求 |
| --- | --- | --- |
| 基础地表瓦片 | 16×16 px | 按地表网格拼接 |
| 英雄 | 32×32 px | 站立高度 18–22 px，底部预留 2 px 阴影区 |
| 中小型敌人 | 24×24 或 32×32 px | 同一敌人的各帧共用画布尺寸与脚底基准 |
| 精英、首领与营地建筑 | 48×48 或 64×64 px | 同一资产的各帧共用画布尺寸与落地基准 |

渲染采用最近邻采样和严格整数倍缩放，各像素图层对齐同一网格。禁止 Mixels，即同一画面混用不同大小的逻辑像素。

## 极简剪影

- 头身比为 1:2.5 至 1:3。
- 暗部外轮廓统一使用深冷靛蓝 `#141824`，禁止纯黑 `#000000` 描边。
- 漫反射贴图（Diffuse）只保留 2–3 阶固有色块。受光方向与立体感在后续用法线贴图（Normal）动态计算。

## 五位英雄的剪影锚点

| 英雄 ID | 道具与剪影 | 服饰 |
| --- | --- | --- |
| `lin_tinder` | 长柄火炬或灯笼 | 暖橙披风 |
| `gale_smith` | 厚重战锤或大盾、宽肩 | 暗红围裙 |
| `corvus_hunt` | 长弓或宽檐帽 | 鸦羽深青斗篷 |
| `alvin_scribe` | 悬浮典籍或法杖 | 羊皮纸金白长袍 |
| `suheng_herb` | 采药背篓或镰刀 | 苍翠草药披肩 |

## 分层色板（28 色基准）

v1.0 共 28 个独立静态色值。积雪复用环境色 `#A8B9D1` 和 `#DCE7F5`。`#FFFFFF` 仅用于运行时弹反瞬闪叠加，不计入静态 28 色。

### A–D. 环境、火把、地表与警示

| 用途 | 色值 | 光照归属 | 工程常量 |
| --- | --- | --- | --- |
| 雪夜与环境，由暗至亮 | `#0B0E17` / `#141824` / `#232B3E` / `#3B4963` / `#6B7E9E` / `#A8B9D1` / `#DCE7F5` | 受光固有色 | `ENVIRONMENT_PALETTE` |
| 火把暖光，由外焰至焰心 | `#4A1A14` / `#8F2D1E` / `#D95B26` / `#F59E3D` / `#FFF0B3` | 自发光 | `TORCH_PALETTE` |
| 积雪 | `#A8B9D1` / `#DCE7F5` | 受光固有色 | `TERRAIN_PALETTE.snow` |
| 融水 | `#1D3E5E` / `#3B7A9E` | 受光固有色 | `TERRAIN_PALETTE.meltwater` |
| 薄冰 | `#5CA4C4` / `#B8F2FF` | 受光固有色 | `TERRAIN_PALETTE.thinIce` |
| 焦土与余烬 | `#1C1718` / `#FF5522` | 焦土受光，余烬自发光 | `TERRAIN_PALETTE.scorchedEmber` |
| 攻击预警 | `#FF2A4B` | 警示色，不受夜间压暗 | `SIGNAL_PALETTE.attackWarning` |
| 弹反闪光 | `#FFE84D` | 警示色，不受夜间压暗 | `SIGNAL_PALETTE.parryFlash` |
| 毒／生态 | `#4CE062` | 警示色，不受夜间压暗 | `SIGNAL_PALETTE.poisonEcology` |
| 交互描边 | `#7CE8FF` | 警示色，不受夜间压暗 | `SIGNAL_PALETTE.interactionOutline` |

### E. 角色与材质补充色（受光层，6 色）

| `MATERIAL_PALETTE` 字段 | 色值 | 用途 |
| --- | --- | --- |
| `parchment` | `#C8A882` | 羊皮纸、皮毛与肤色基底（`alvin_scribe`） |
| `woodLeather` | `#7A543E` | 木柄、皮革与营地木构 |
| `crowTeal` | `#2D5B62` | 鸦羽深青（`corvus_hunt`） |
| `herbGreen` | `#3A6E52` | 苍翠草药绿（`suheng_herb`） |
| `clothCrimson` | `#A63838` | 织物暗红（`gale_smith`） |
| `coldIron` | `#9AA6B8` | 寒铁灰，用于武器与铁器 |

## 贴图与渲染分层

| 渲染层 | 内容 | 贴图与处理 |
| --- | --- | --- |
| 受光层 | 地表、建筑、角色及火把柄等实体部分 | 提供同尺寸、同像素位置的 Diffuse 与 Normal 贴图，由动态光照计算明暗 |
| 自发光／无受光层 | 焰心、火星、粒子、攻击预警（`TelegraphLayer`）、UI | 单独绘制，保持效果和警示色在暗夜中的可读性 |

## 四态地表与双网格

- 逻辑格 `(gx, gy)` 的左上角位于 `(16gx, 16gy)`。渲染网格向右下偏移半格，渲染格 `(vx, vy)` 的索引表示逻辑格之间的交点。该格中心为 `(16vx, 16vy)`，左上角为 `(16vx−8, 16vy−8)`。因此第一个完整的内侧渲染格 `(1,1)` 从世界像素 `(8,8)` 开始，索引为 0 的行列用于收边。
- 四角按 NW、NE、SW、SE 取 `(vx−1,vy−1)`、`(vx,vy−1)`、`(vx−1,vy)`、`(vx,vy)`，位权分别为 8、4、2、1。越界角按空处理。逻辑格 `(gx,gy)` 改变时，刷新它右下方包含自身的四个渲染索引 `(gx,gy)`、`(gx+1,gy)`、`(gx,gy+1)`、`(gx+1,gy+1)`。
- 积雪铺底，焦土、融水、薄冰从低到高叠加。上层的角同时参与下层遮罩，使不同材质的接缝保持连续。三个覆盖层共用 16 张二值 Alpha 遮罩，分别使用 `#141824` 焦痕、`#1D3E5E` 水岸和 `#B8F2FF` 冰霜作 1 px 轮廓。余烬的 `#FF5522` 火星单独绘制于夜色蒙版上方。
- WebGL 将积雪铺成可视区域裁剪的单独瓦片层。焦土、融水、薄冰沿用现有的三层双网格瓦片。四层共用场景的 Light2D 火把光，漫反射和法线对齐到同一网格。Canvas 与 `?light2d=0` 保留原有世界漫反射绘制路径。
- 三个过渡材料的法线图集和漫反射图集同为 256×48 px，各有 48 帧。帧号沿用 `overlayIndex * 16 + mask`。共享遮罩的透明格保留 Alpha 0，实体格沿用基础材质法线。1 px 轮廓向透明邻域计算斜面，图集帧界外的邻居不参与计算，以免整块瓦片凭空出现边框。

## 英雄精灵分层

五组工程常量位于 [`tools/hero-sheets/palette.mjs`](../tools/hero-sheets/palette.mjs)，颜色采用 `[R, G, B, A]` 字节数组，默认 `A = 255`。新资产的标准轮廓取自 `ENVIRONMENT_PALETTE.outline`。

五位英雄各有漫反射图 `<id>.png`、法线图 `<id>_n.png` 和自发光图 `<id>_emissive.png`。每张图均为 128×128 px、4×4 帧，原点为 `(0.5, 0.875)`。脚底对齐第 27 行，动画沿用 idle、walk、attack、dash、hurt、dead 的现有帧索引。

暖橙披风、暗红围裙、苍翠草药披肩、深青斗篷和羊皮纸长袍均绘于受光层。身体与武器以冷靛蓝 `#141824` 描边。锤击火星、镰刀闪光、刀弧、冲刺残迹和药剂光点进入独立自发光表，绘制在夜色蒙版和暗角上方。只有标为 `emissiveTorch` 的 Lin 焰心随燃料熄灭，并为其点光提供动画锚点。

WebGL 上的 `HeroLight2D` 沿用 Phaser 的 Light2D 着色器。朝左时 Phaser 镜像 UV，英雄管线同时采样 X 反号的法线。两种朝向共用帧和动画。Canvas 和 `?light2d=0` 加载漫反射和自发光图，通过世界夜色蒙版呈现环境明暗。

## 法线生成与扩展

`pnpm assets:normals` 默认处理 Lin 的 32×32 px 帧。指定图片或目录时，输出到每张源图旁。目录命令处理该目录中的 PNG，跳过 `_n`、旧式 `_normal` 和 `_emissive`。指定 `--frame-size WxH` 可检查帧网格并隔离 Sobel 的帧内采样。

```powershell
$env:LAIGTER_BIN = 'C:\Tools\Laigter\laigter.exe'
pnpm assets:normals --frame-size 32x32 src/frontend/public/assets/sprites/heroes/lin_tinder.png
```

如果 Laigter 已在 `PATH` 中，可省略 `LAIGTER_BIN`。脚本兼容 `--no-gui -i <image.png> -n` 和官方版的 `--no-gui -d <image.png> -n`。CLI 无法运行、未产生可读 PNG 或尺寸不一致时，自动使用纯 JavaScript Sobel 生成器。两条路径均保留漫反射图的 Alpha，透明区域的 RGB 写为 `(128,128,255)`。Laigter 仅用于离线生成资产。 [Laigter 官方 CLI 文档](https://github.com/azagaya/laigter#using-laigter-with-command-line)

### 批量重建英雄图集

1. 运行 `node tools/generate-hero-sheets.mjs`。绘制器的 `layer` 导出身体图，`fx` 导出自发光表。生成器检查身体脚底、帧重心、首帧身高和漫反射色数。可加 `--preview <目录>` 生成最近邻合成预览。
2. 运行 `pnpm assets:normals --frame-size 32x32 src/frontend/public/assets/sprites/heroes`，一次更新五张 `_n.png`。
3. `heroSprites.json` 的 `normalFile` 和 `emissiveFile` 指向各表。用 `?light2d=0` 对比夜间颜色，并在 Canvas 检查同帧的身体与自发光层。

### 四态地表

运行时和离线生成器共用 [材质预设](../src/frontend/src/game/textures/terrainNormalMath.mjs)。强度、平滑、斜向权重和斜率上限作用于基础法线。斜面坡度作用于过渡瓦片的 1 px 边缘，正值向外，负值向内。

| 材质 | X / Y 强度 | 平滑权重 | 斜向权重 | XY 斜率上限 | 斜面坡度 | 受光特征 |
| --- | --- | --- | --- | --- | --- | --- |
| `snow` | 0.72 / 0.72 | 0.62 | 0 | 0.54 | 0 | 柔和雪粒 |
| `scorched` | 2.10 / 2.10 | 0 | 0 | 1.60 | +0.36 | 突出的粗糙焦裂 |
| `water` | 0 / 0.16 | 0.55 | 0 | 0.10 | −0.20 | 微弱 Y 轴水平波纹、内凹水岸 |
| `ice` | 1.45 / 1.45 | 0 | 0.60 | 1.10 | +0.78 | 平滑冰面、锐利斜纹和冰缘 |

1. 将漫反射图保存为 `snow.png`、`scorched.png`、`water.png`、`ice.png`，放入 `src/frontend/public/assets/tiles/`。所有底图为完全不透明、可重复平铺的 16×16 px PNG，沿用对应色板。Pixelorama 可在 **File → Export** 导出原始尺寸。在 Material Maker 可从材质导出漫反射，并用 **Convert Normal Map** 节点将手工法线转成 OpenGL 格式，保持 X 向右、Y 向上、平面 RGB 为 `128,128,255`。 [Pixelorama 导出](https://pixelorama.org/user_manual/save_and_export/) · [Material Maker 法线转换](https://rodzill4.github.io/material-maker/doc/node_filter_normal_convert.html)
2. 将手工法线保存为对应的 `_n.png`。也可在生成时用 `pnpm assets:normals --frame-size 16x16 src/frontend/public/assets/tiles` 一次处理四张标准命名的漫反射图。使用其他文件名时，可运行 `pnpm assets:normals --preset water path/to/slush.png` 指定材质。Laigter 对三乘三平铺的临时输入取中央瓦片，Sobel 直接循环采样，两条路径都应用上表预设。生成命令会覆盖同名的 `_n.png`。
3. 在 [`BootScene.ts`](../src/frontend/src/game/scenes/BootScene.ts) 的 `TERRAIN_FILES` 填入要替换的材质。可分批替换，省略的材质沿用程序化底图。省略或加载不到法线时，WebGL 根据该材质的漫反射图生成法线。Canvas 仅加载漫反射。

   ```ts
   snow: { diffuse: "snow.png", normal: "snow_n.png" },
   scorched: { diffuse: "scorched.png", normal: "scorched_n.png" },
   water: { diffuse: "water.png", normal: "water_n.png" },
   ice: { diffuse: "ice.png", normal: "ice_n.png" },
   ```

4. 靠近冰纹和岸线移动火把，检查高光方向、平铺接缝和离开火光后的自发光余烬。用 `?light2d=0` 或 Canvas 核对相同地表轮廓与材质叠放顺序。
