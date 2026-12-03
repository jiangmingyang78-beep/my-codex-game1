# 中印日神话 02 交接

## 1. 工具与改动文件

Codex，基线 `a89d003`。⚠ 表示达到 240 行。

- 纯规则　`sacredTrees.ts` 209、`sacredTreeSites.ts` 57、`mythState.ts` 152、`mythLookup.ts` 37、`plantRegistry.ts` 106、`plantSystem.ts` 281⚠、`raidSpawn.ts` 290⚠、`survivalCouplingSystem.ts` 258⚠、`schemas/myth.ts` 194。
- 数据　`catalogDefinitions.json` 190、`mythTrees.json` 128、`plants.json` 256⚠、`survivalRecipes.json` 176。
- 生存接线　`mythTreeRuntime.js` 77、`ecologyContent.js` 116、`ecologyPlantSeeding.js` 226、`farmActionDispatch.js` 156、`farmCultivatedTools.js` 179、`farmPlotClock.js` 33、`farmPointer.js` 225、`farmTerrainTools.js` 255⚠。
- 覆盖、画面与运行　`CoverageDataLayer.js` 292⚠、`itemSprites.js` 74、`lighting.js` 218、`combatEnemyAi.js` 192、`raidsAndEncounters.js` 175、`survivalEntryCombat.js` 144、`survivalEntryFarmTick.js` 118、`survivalEntryPlayer.js` 232、`survivalEntryTick.js` 244⚠、`survivalEntryWorld.js` 156、`survivalLookupIndex.js` 147、`survivalPressure.js` 189。
- 测试与交接　`mythSacredTrees.test.ts` 86、`myth-trees.smoke.spec.ts` 36、`AI_HANDOFF.md` 约 1,250⚠、`HANDOFF.md` 29。

## 2. 已验证

类型、格式、依赖、数据、卫生、510 项单测、生产构建、包体和 Knip 通过。无头 Chrome 通过新档回读和注连木跨重载。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

神树原生路线、怪物避障手感、长期流送和最终美术留待第 6 代与最终验收。

## 4. 接口约束

神树主体写到既有植物登记。采集日、供奉日和木灵雾时限写入 `survival.myth.treesByTile`。原生图块由种子与第 6 代门控。

## 5. 下一步

按 99 模板审查 01–02，再进入 03 的横手雪洞、太平缸和息壤。
