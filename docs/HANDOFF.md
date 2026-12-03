# 中印日神话 05–06 复审交接

## 1. 工具与改动文件

Codex，`codex/emberwood-trimyth`。05 `cb66418`，06 `48b264b`，复审从 06 提交接续。

- 核心　`schemas/myth.ts` 189、`schemas/mythFacilities.ts` 70、`survivalCouplingSystem.ts` 214、`survivalThermalItems.ts` 49。
- 生存　`CoverageDataLayer.js` 226、`coverageInfluence.js` 169、`facilityHeat.js` 30、`farmActionDispatch.js` 180、`mythGearRuntime.js` 198、`survivalPressure.js` 220。
- 测试　`myth-equipment.smoke.spec.ts` 49。05–06 与复审涉及的 JS/TS 均少于 240 行。
- 文档　`AI_HANDOFF.md`、`HANDOFF.md`、`ARCHITECTURE_REVIEW.md`、`MVP_CHECKLIST.md`。

## 2. 已验证

完整门禁、523 项单测、8 项确定性模拟和 Chrome 16/16 通过。生产双入口和包体预算通过，整包 gzip 1,997,921 B，最大 JS 315,223 B。验收与测试日志见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

真机长档、触屏操作手感、祭坛与结界的视觉可读性及 Firefox/WebKit 尚待验收。

## 4. 接口约束

祭坛通过 `process` 使用既有增量泛洪。`FacilityState.offeringIndex` 写入处理中使用的备选材料索引。鸟居到期日在 `survival.myth.facilitiesByTile`，0 代表未供奉。建造、拆除、供奉或到期后更新对应几何缓存。正式版存档迁移和现行开发存档世代沿用。

## 5. 下一步

继续 07 的跨文化占辞、收集包和商队订单。完成后按原顺序接 08 贴图与 F9 审计。
