# 中印日神话 07–08 第 99 号复审交接

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，07 `6cc1f80`，08 `cf54e85`。08 基线 `6cc1f80`，复审基线 `cf54e85`。⚠ 表示达到 240 行。

- 复审　`campTechPanel.js` 156、`lighting.js` 235、`rendererSurvivalActors.js` 171、`rendererWildlife.js` 101、`ritualFacilityRuntime.js` 114、`myth-progression.smoke.spec.ts` 139、`myth-survival-loop.smoke.spec.ts` 167、`survivalActorReuse.test.js` 127。
- 像素与法线　`PaletteSystem.ts` 12、`MythFacilitySprites.ts` 87、`MythItemSprites.ts` 176、`MythTreeSprites.ts` 149、`MythWeatherSprites.ts` 77、`mythSpriteBakery.ts` 89。
- F9 与光照　`LightingAndAtmosphereSystem.ts` 163、`ShowcaseAudit.ts` 53、`ShowcaseCatalog.ts` 118、`ShowcaseFrames.ts` 70、`ShowcaseMythAssets.ts` 55、`ShowcaseShortcut.ts` 39、`TextureShowcaseOverlay.ts` 218。
- Survival　`ecologyContent.js` 107、`folkloreRuntime.js` 155、`itemSprites.js` 80、`main.js` 78、`mythPixels.js` 94、`rendererFrame.js` 126、`rendererScreen.js` 94、`rendererStructures.js` 133。删除 `ritualFacilityArt.js`。
- 配置与兼容测试　`survivalSprites.json` 303⚠、`myth-legacy-compat.smoke.spec.ts` 49。07–08 及复审 53 个 JS/TS 的完整行数见 [AI 交接](AI_HANDOFF.md)。

## 2. 已验证

完整门禁、529 项单测、8 项模拟及 39 项 Chrome 生产冒烟通过。F9 共审计 48 项神话资产。整包 gzip 2,007,270 B，最大 JS 315,223 B。浏览器命令与日志见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

真机触控和 GPU、Firefox/WebKit、长时间内存表现、完整自然长档中三境素材的可读性及长线收集节奏待验收。

## 4. 接口约束

世界画帧和 F9 样品共用 `mythSpriteBakery.ts` 生成的漫反射和 `_n`。保留 `NormalSurface.associate`、VFX 和发布版存档迁移。F9 动画关闭时保持静态画帧，对未改动的双贴图跳过上传。
植物排序条目以注册表中的植物对象为 `WeakMap` 键，位置固定，绘制读取当前成长状态。神树与雪洞的光描述分别由树木对象和设施状态持有。收集包写档失败保留本次状态并在 `bundleStatus` 显示 `withSaveWarning`。

## 5. 下一步

用真机补一次 Reduced motion、触屏操作和日夜光照体验。跑一份自然长档核对占辞、收集包、商队与神树的推进节奏。
