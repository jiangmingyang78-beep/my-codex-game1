# 四象古仪合并交接

## 1. 工具与改动文件

Codex，在 `main` 的 `627b94e` 上合入来自 `27ea936` 工作树的四象古仪补丁。交接文档保留上游已验收的 F9 和存档修复记录。⚠ 表示达到 240 行。

- 根目录与文档　`README.md` 95、`AI_HANDOFF.md` 1203⚠、`HANDOFF.md` 31、`FOUR_INSTRUMENTS_ZH.md` 94、`art/four-instruments-camp.png`。
- 前端入口　`survival.html` 188、`main.js` 78、`survivalEntryMovement.js` 107、`survivalEntryTick.js` 231。
- 生存渲染与操作　`farmPlacement.js` 123、`farmTerrainTools.js` 240⚠、`omenEnvironment.js` 61、`omenPanel.js` 231、`omenPixels.js` 181、`omenRuntime.js` 291⚠。
- 古仪规则　`almanac.js` 231、`field.js` 151、`investigation.js` 120、`observations.js` 133。
- 数据　`omenReadings.json` 418⚠、`omenRules.json` 103、`omenSeasons.json` 18。
- 单测与夹具　`omenExpedition.test.js` 160、`omenSurvey.test.js` 150、`fixtures/omenSurvey.js` 20。
- Chrome 冒烟　`omen-climate` 85、`omen-expedition` 141、`omen-fieldbook` 33、`omen-instruments` 63。文件名以 `.smoke.spec.ts` 结尾。

## 2. 已验证

- Chrome 23/23。覆盖古仪画面、断碑步行远征、保存重载、燥风收益与旧档、F9、存档失败重试，以及冒险手册与生存键盘交互。
- 503 项单测、8 项模拟通过。类型、格式、依赖、数据、代码卫生、Knip、生产构建、入口与包体预算均通过。[完整验证记录](AI_HANDOFF.md)

## 3. 待验证与风险

- 实体触屏、屏幕阅读器和长时间远征的帧率及手感。

## 4. 接口约束

- `survival.omens` 随原生存快照保存。调查 ID、一次性奖励账本和罗盘判断由现有规则实现共同使用。
- F9 保留当前的筛选、焦点、完整审计和 WebGL/Canvas 行为。写档失败后的普通 Save 可继续提交待保存改动。

## 5. 下一步

- 用移动真机复核罗盘标签、夜间倒影辨识度和手册导航，再按实际调查时长调整祭品成本。
