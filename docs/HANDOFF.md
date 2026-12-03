# 中印日神话 05 交接

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，基线 `7e1eea7`。05 改动留在工作区待独立提交。⚠ 表示达到 240 行。

- 规则与表　`mythEquipment.ts` 133、`mythState.ts` 162、`schemas/myth.ts` 242⚠、`advanceCycleWeather.ts` 29、`survivalCouplingSystem.ts` 245⚠、`mythEquipment.json` 107、`survivalRecipes.json` 198、`survivalConfig.json` 269⚠。
- 输入与状态　`mythGearRuntime.js` 196、`farmActionDispatch.js` 179、`farmPointer.js` 228、`farmTerrainTools.js` 179、`farmingAndActions.js` 196、`survivalEntryFarming.js` 223、`survivalEntryTick.js` 232、`survivalRest.js` 115。
- 游戏效果　`combatStrikes.js` 234、`encounters.js` 181、`folkloreInteractions.js` 76、`itemSprites.js` 90、`lighting.js` 229、`survivalEntryElements.js` 121、`survivalPressure.js` 227、`survivalTravel.js` 67。
- 测试　`mythEquipment.test.ts` 82、`myth-equipment.smoke.spec.ts` 34、`optimization-quickbar.smoke.spec.ts` 156。

## 2. 已验证

类型、格式、依赖、数据、卫生、520 项单测、生产构建、包体和 Knip 通过。Chrome 定向冒烟 7/7。整包 gzip 1,995,072 B，最大脚本 315,223 B。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

动作数值和视觉辨识度需要真机长档实测。

## 4. 接口约束

油灯、雷能、狐火和主动工具冷却写入神话存档节点。晴天娃娃的下一日权重沿用 `weatherBias.pending`。

## 5. 下一步

先核对并独立提交 05。再实施 06 自动火祭、阶梯冷泉井和鸟居连线，接着执行 05–06 的 99 号复审。
