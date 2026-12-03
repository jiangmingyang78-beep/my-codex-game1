# 中印日神话 04 交接

## 1. 工具与改动文件

Codex，功能分支 `codex/emberwood-trimyth`，03 基线 `898badd`。⚠ 表示达到 240 行。

- 核心规则　`mythClaims.ts` 12、`folkloreWeather.ts` 106、`mythEncounters.ts` 157、`encounterPlan.ts` 296⚠、`survivalBiomes.ts` 264⚠、`survivalCouplingSystem.ts` 236。
- 校验与数据　`feedback.ts` 127、`playtestSaveScope.ts` 11、`schemas/encounterPieces.ts` 153、`schemas/myth.ts` 230、`schemas/mythReferences.ts` 100、`encounters.json` 1135⚠、`mythEvents.json` 218、`survivalRecipes.json` 177、`survivalSfx.json` 197。
- 生存入口　`encounters.js` 181、`folkloreRuntime.js` 131、`folkloreInteractions.js` 71、`farmActionDispatch.js` 175、`iceFishingActivity.js` 240⚠、`itemSprites.js` 81、`lighting.js` 227、`survivalEntryTick.js` 225、`survivalLookupIndex.js` 151、`survivalPressure.js` 207。
- 测试　`encounterPieces.test.ts` 243⚠、`survivalBatch2.test.js` 159、`mythWeatherEncounters.test.ts` 76、`myth-weather.smoke.spec.ts` 26。另有 12 份原 Chrome 夹具切到第 6 代，长度 63–179 行。

## 2. 已验证

类型、格式、依赖、数据、卫生、516 项单测、生产构建、包体、Knip 和 3 项 Chrome 冒烟通过。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

新异象自然出场节奏、实机操作及长期远征尚待验证。

## 4. 接口约束

第 6 代的新遗址作为第二轮规划，沿用原遗址的间距与可通行检查。民俗天气接在基础天气之后，排程灾害优先。存档中的地图遗址实例 ID 和每日一次账本需要稳定。

## 5. 下一步

执行 03–04 的 99 号复审，再进入步骤 05。
