# 中印日神话 07 交接

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，07 基线 `22d3a2e`。⚠ 表示达到 240 行。

- 数据与校验　`omenReadings.json` 642⚠、`omenRules.json` 108、`bundles.json` 164、`survivalCampProjects.json` 237、`data-validation/omens.ts` 55、`auxiliary.ts` 101。
- 核心与规则　`bundleMilestoneSystem.ts` 201、`schemas/bundles.ts` 119、`machineGroupScheduler.ts` 64、`machineProcessing.ts` 187、`almanac.js` 238、`traditions.js` 77、`bundleBlueprints.ts` 19、`campProjects.ts` 201、`facilities.ts` 221。
- 游戏层　`omenPanel.js` 204、`omenTraditionView.js` 112、`bundlePanel.js` 118、`campProjectsPanel.js` 172、`farmPlacement.js` 143、`hudQuickbar.js` 215、`survivalAutomation.js` 68、`survivalLookupIndex.js` 160。
- 黎明与移动　`survivalEntryEnvironment.js` 146、`timeAndWeather.js` 215、`survivalTravel.js` 75。
- 测试　`mythProgression.test.ts` 161、`myth-progression.smoke.spec.ts` 120。

## 2. 已验证

门禁、528 项单测、8 项模拟、13 项 Chrome 冒烟通过。原 32 条逐条比对一致。整包 gzip 2,002,873 B，最大 JS 315,223 B。详见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

自然长档的收录节奏、商队经济、真机与 Firefox/WebKit 交互待验收。

## 4. 接口约束

`omens.records` 按占辞 ID 保存。缺少 `tradition` 取 `cn`，域精通仍按原八条统计。新蓝图以 `BundleProgress.completed` 的子包 ID 解锁。祭坛免料次数及进行中的免料标记保存在设施状态。商队每游戏日共用一次交付。

## 5. 下一步

实施 08 的程序化像素、Light2D 法线、F9 检视和全链路冒烟。完成后执行 07–08 的第 99 号复审。
