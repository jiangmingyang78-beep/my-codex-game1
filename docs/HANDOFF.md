# Survival Light2D 合并交接

## 1. 工具与文件

Codex，本地基线 `9fbde94`，展示包基线 `7d360ab`。移植 F9 检视与 Phaser 光照，现有场景、设施及存档规则沿用本地版本。

- 照明　`LightingAndAtmosphereSystem.ts`（146）、`SurvivalLightingBridge.ts`（116）、`NormalSurface.ts`（137）、`SurvivalPostFX.ts`（61）、`AtmosphereColorCurve.ts`（28）。
- 检视　`TextureShowcaseOverlay.ts`（261⚠）、`ShowcaseShortcut.ts`（37）、`ShowcaseCatalog.ts`（101）。
- 贴图库　`Art.ts`（51）、`AutotileBakery.ts`（109）、`ElementOverlaySprites.ts`（68）、`FacilitySprites.ts`（76）、`ItemIconBakery.ts`（110）、`MonsterSprites.ts`（111）、`NormalMapBaker.ts`（54）、`PaletteSystem.ts`（9）、`PixelDrawPrimitives.ts`（52）、`PlayerSprites.ts`（37）、`SpritePaint.ts`（118）、`WorldPropSprites.ts`（77）。
- 接线　`GameSceneView.ts`（175）、`survival/main.js`（65）、`lighting.js`（200）、`rendererFrame.js`（124）、`rendererTerrain.js`（244⚠）、`staticTerrainCache.js`（139）、`survivalEntryWorld.js`（155）。
- 门禁与验收　`.dependency-cruiser.cjs`（84）、`survival-light2d-showcase.smoke.spec.ts`（96）、`ARCHITECTURE_REVIEW.md`（200）、`MVP_CHECKLIST.md`（279⚠）、`AI_HANDOFF.md`（1025⚠）、`HANDOFF.md`（30）。 [AI_HANDOFF.md](AI_HANDOFF.md)

## 2. 已验证

- 类型、Biome、Dependency Cruiser、数据、卫生、489/489 单测、生产构建、Knip 与包体门禁通过。
- 检视目录的 859 组图像首帧符合尺寸、可见像素和透明度条件。
- 试玩包解压后通过 Chrome 19/19 与 WebKit 3/3 项适用用例。Playable-40 的 Survival 测试存档保留世界种子和玩家位置。 [试玩包](../output/Emberwood-2026-12-02-Survival-Light2D-Merged.zip)

## 3. 待验证与风险

- WebGL 使用径向高光，Canvas 的逐格遮光轮廓可有差异。硬件长时间运行和移动真机帧率待验证。

## 4. 接口与约束

- `beginWorld(ctx)` 开始采集，`currentPass(ctx)?.light(...)` 结束该帧并返回是否已合成。按上下文的弱引用保存渲染资源。Canvas 回退继续由原 LightGrid 绘制。
- 地形缓存的漫反射层和法线层共享窗口与失效条件。模拟内核保持引擎无关，现有存档和 VFX 接口可继续使用。

## 5. 下一步

- 在硬件 WebGL 与移动真机分别观察营火、矿物高光和长时间跨区帧率。
