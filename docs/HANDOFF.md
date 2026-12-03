# 中印日神话 06 交接

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，06 基线为 05 提交 `cb66418`。⚠ 表示达到 240 行。

- 核心与校验　`automation.ts` 56、`machineProcessing.ts` 175、`schemas/myth.ts` 243⚠、`mythReferences.ts` 85、`schemas/survival.ts` 237、`survivalCouplingSystem.ts` 263⚠、`survivalDataValidator.ts` 226。
- 数据　`mythFacilities.json` 68、`plants.json` 264⚠、`survivalConfig.json` 272⚠、`survivalFacilities.json` 71、`survivalRecipes.json` 207、`survivalSprites.json` 304⚠。
- 系统　`mythAutomation.ts` 236、`mythState.ts` 167、`facilities.ts` 183、`plantSystem.ts` 221。
- 建造与背包　`campCrafting.js` 211、`campPackUi.js` 203、`farmActionDispatch.js` 179、`farmBuildingTools.js` 139、`farmCultivatedTools.js` 185、`farmHandActions.js` 169、`farmPlacement.js` 149、`farmWatering.js` 95、`hudQuickbar.js` 220、`packTransfer.js` 93、`survivalLookupIndex.js` 153。
- 回合与渲染　`combat.js` 156、`combatEnemyAi.js` 204、`combatStrikes.js` 234、`CoverageDataLayer.js` 255⚠、`coverageInfluence.js` 136、`folkloreRuntime.js` 148、`raidsAndEncounters.js` 177、`rendererStructures.js` 162、`ritualFacilityArt.js` 38、`ritualFacilityRuntime.js` 108、`survivalEntryCombat.js` 166、`survivalEntryFarmTick.js` 136、`survivalPressure.js` 250⚠、`survivalRunContext.d.ts` 157。
- 测试　`mythAutomationP2.test.ts` 150、`myth-automation.smoke.spec.ts` 98、`optimization-quickbar.smoke.spec.ts` 157。

## 2. 已验证

完整门禁、523 项单测、Chrome 9/9 通过。整包 gzip 1,997,794 B，最大 JS 315,223 B。复现路径见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

真机的祭坛光环、结界战斗节奏和跨季长档仍待试玩。

## 4. 接口约束

`FacilityState.offeringIndex` 在制作间对应备选配方顺序，保留该索引的含义。新设施的地图状态在 `survival.myth.facilitiesByTile`，未充能鸟居到期日为 0。几何缓存按 `MythState` 对象持有，供奉、建造和拆除后失效。

## 5. 下一步

先完成 05–06 的 99 号复审，再继续 07 占辞、收集包和商队订单。
