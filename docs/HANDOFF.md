# 中印日神话 03–04 精简交接

## 1. 工具与改动文件

Codex，99 模板基线 `e1890b2`。

- 世界　`encounterPlan.ts` 140、`encounterPlacement.ts` 168、`survivalBiomes.ts` 118、`survivalBiomeCatalog.ts` 148。
- 生存　`CoverageDataLayer.js` 239、`coverageInfluence.js` 96、`farmHandActions.js` 147、`survivalRest.js` 107、`folkloreRuntime.js` 137、`iceFishingActivity.js` 216、`fishingExchange.js` 31、`survivalEntryImports.js` 188、`survivalEntryPlayer.js` 183、`survivalTravel.js` 64。

## 2. 已验证

详细门禁与浏览器结果见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

民俗天气低概率出场、地图长档与触屏待复验。

## 4. 接口约束

原遗址实例和存档结构保持。遗址规划、群系、休息和移动继续从既有游戏入口触发。

## 5. 下一步

按步骤 05 实现九件装备及主动器物，再完成对应门禁与独立提交。
