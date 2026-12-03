# 中印日神话 08 交接

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，08 基线 `6cc1f80`。⚠ 表示达到 240 行。

- 像素与法线　`PaletteSystem.ts` 12、`MythFacilitySprites.ts` 87、`MythItemSprites.ts` 176、`MythTreeSprites.ts` 149、`MythWeatherSprites.ts` 77、`mythSpriteBakery.ts` 89。
- F9 与光照　`LightingAndAtmosphereSystem.ts` 163、`ShowcaseAudit.ts` 53、`ShowcaseCatalog.ts` 118、`ShowcaseFrames.ts` 70、`ShowcaseMythAssets.ts` 55、`ShowcaseShortcut.ts` 39、`TextureShowcaseOverlay.ts` 218。
- Survival　`ecologyContent.js` 107、`folkloreRuntime.js` 155、`itemSprites.js` 80、`main.js` 78、`mythPixels.js` 94、`rendererFrame.js` 126、`rendererScreen.js` 94、`rendererStructures.js` 133、`rendererWildlife.js` 93。删除 `ritualFacilityArt.js`。
- 配置与测试　`survivalSprites.json` 303⚠、`myth-legacy-compat.smoke.spec.ts` 49、`myth-survival-loop.smoke.spec.ts` 150。

## 2. 已验证

完整门禁、528 项单测、8 项模拟与 39 项 Chrome 冒烟通过。Chrome 的雷击场景以同一种子运行有缸和无缸对照，并重跑定向用例。F9 审计通过全部 48 项神话资产。整包 gzip 2,007,146 B，最大 JS 315,223 B。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

真机触控和 GPU、Firefox/WebKit、完整自然长档中三境素材的可读性待验收。

## 4. 接口约束

世界画帧和 F9 样品共用 `mythSpriteBakery.ts` 生成的漫反射和 `_n`。保留 `NormalSurface.associate`、VFX 和发布版存档迁移。F9 动画关闭时保持静态画帧，对未改动的双贴图跳过上传。

## 5. 下一步

完成第 99 号复审，优先核对 07–08 的存档幂等和渲染分配。
