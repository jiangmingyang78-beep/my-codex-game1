# 中印日神话 01 交接

## 1. 工具与改动文件

Codex，功能分支 `codex/emberwood-trimyth`，四象古仪基线 `9d553f3`。⚠ 表示达到 240 行。

- 校验与入口　`dataSchemas.ts` 24、`dataValidator.ts` 297⚠、`gameData.ts` 116、`schemas/myth.ts` 183、`schemas/mythReferences.ts` 93。
- 规则与生存接线　`mythState.ts` 146、`mythLookup.ts` 35、`saveCodec.js` 257⚠、`survivalLookupIndex.js` 145。
- 数据　`mythEquipment.json` 98、`mythEvents.json` 161、`mythFacilities.json` 69、`mythTrees.json` 114、`catalogDefinitions.json` 184、`items.json` 610⚠、`survivalCatalog.json` 265⚠。
- 测试与交接　`mythDataFoundation.test.ts` 86、`survivalBatch2.test.js` 159、`myth-foundation.smoke.spec.ts` 32、`AI_HANDOFF.md` 1225⚠、`HANDOFF.md` 29。

## 2. 已验证

类型、格式、依赖、数据、卫生、506 项单测、生产构建、包体和 Knip 均通过。Chrome 通过种子 52 新档回读和原四象远征。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

新内容的实际获取、UI、美术和第 6 代选点由对应切片验收。

## 4. 接口约束

`survival.myth.version = 1`。植物和设施主体继续由 `plants`、`builds` 与 `facilityStates` 持有。神话地块键为 `x,y`。R/U 现用运行时登记和既有配方入口。

## 5. 下一步

完成 02 神树生态与注连绳。检查 01–02 的 99 号精简项，再进入 03。
