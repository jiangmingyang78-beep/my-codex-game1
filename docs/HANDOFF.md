# 中印日神话 01–02 精简交接

## 1. 工具与改动文件

Codex，99 模板基线 `023048b`。⚠ 表示达到 240 行。

- 校验与角色状态　`dataValidator.ts` 229、`adventureWorldReferences.ts` 143、`survivalCouplingSystem.ts` 231、`survivalConditionEffects.ts` 44。
- 植物与夜袭　`sacredTrees.ts` 213、`plantSystem.ts` 205、`plantPersistence.ts` 77、`raidSpawn.ts` 214、`raidApproach.ts` 79。
- 生存入口　`CoverageDataLayer.js` 236、`coverageInfluence.js` 72、`farmTerrainTools.js` 176、`farmWatering.js` 80、`saveCodec.js` 205、`newSurvivalWorld.js` 77、`survivalEntryTick.js` 212、`localPlantGrowth.js` 48。
- 交接　`AI_HANDOFF.md` 1276⚠、`HANDOFF.md` 27。

## 2. 已验证

类型、格式、依赖、数据、卫生、510 项单测、生产构建、包体、Knip 和 3 项 Chrome 冒烟通过。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

第 6 代原生位置和触屏未实测。

## 4. 接口约束

公开的存档、植物和夜袭接口继续由原路径导出。植物存档数组和神话节点 v1 沿用原契约。

## 5. 下一步

实施 03 横手雪洞、太平缸和息壤地基，跑完对应门禁并独立提交。
