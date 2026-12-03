# Survival 物品操作存档重试交接

## 1. 工具与文件

Codex，PR 基线 `59ad45f`。从工作区第 9 批提取存档重试改动。括号内为当前行数，⚠ 标记达到 240 行的文件。

- `farmCareAndFood.js`（204）、`iceFishingActivity.js`（237）、`InventoryCraftUX.js`（236）、`campPackUi.js`（202）。
- `survival-action-save-retry.smoke.spec.ts`（139）、`AI_HANDOFF.md`（1159⚠）、`HANDOFF.md`（25）。 [详细交接](AI_HANDOFF.md)

## 2. 已验证

- 隔离版本通过 495 项单测、8 项模拟测试，以及类型、格式、依赖、数据、代码卫生、生产构建、Knip 和包体检查。
- 生产 Chrome 通过 9/9，覆盖四类物品操作、旧检查点保留和手动重试后的读回，以及既有存档恢复用例。

## 3. 待验证与风险

- 写入失败通过一次性浏览器存档模拟。系统级存储配额、实体设备和屏幕阅读器待验证。

## 4. 接口与约束

- 复用 `saveWarning.js` 的恢复提示，只有 `writeSave() === false` 才追加提示。保留原有物品结算、焦点规则和存档格式。

## 5. 下一步

- 实机复核存储空间恢复后的手动保存，以及背包状态提示的可访问性。
