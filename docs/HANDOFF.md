# 中印日神话 03 交接

## 1. 工具与改动文件

Codex，基线 `e431db6`。⚠ 表示达到 240 行。

- 规则与数据　`ritualFacilities.ts` 164、`mythState.ts` 155、`mythFacilities.json` 75、`survivalConfig.json` 269⚠、`schemas/myth.ts` 206、`schemas/mythReferences.ts` 97。
- 设施与交互　`ritualFacilityRuntime.js` 81、`ritualFacilityArt.js` 16、`farmActionDispatch.js` 173、`farmBuildingTools.js` 135、`farmHandActions.js` 245⚠、`farmPlacement.js` 141、`farmPointer.js` 225、`farmWatering.js` 91、`farmPlotClock.js` 50。
- 画面与时钟　`CoverageDataLayer.js` 240⚠、`coverageInfluence.js` 93、`itemSprites.js` 75、`lighting.js` 220、`rendererStructures.js` 143、`survivalEntryElements.js` 109、`survivalEntryFarmTick.js` 123、`survivalEntryPlayer.js` 244⚠、`survivalEntryTick.js` 221、`survivalPressure.js` 199。
- 测试　`mythFacilitiesP0.test.ts` 83、`myth-p0.smoke.spec.ts` 41、`survivalFarmCheckpoint.test.js` 72。

## 2. 已验证

类型、格式、依赖、数据、卫生、513 项单测、生产构建、包体、Knip 通过。Chrome 结果见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

息壤在 04 开放获取。雪洞真机手感和最终美术待后续验证。

## 4. 接口约束

建筑身份继续写入 `survival.builds`，雪洞暖炭及太平缸水量写入 `survival.myth.facilitiesByTile`，息壤地块写入 `survival.myth.xirangTiles`。

## 5. 下一步

完成 04 民俗天象和神话奇遇，原生选点通过后启用第 6 代。
