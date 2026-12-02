# 辅助 JSON 构建门禁交接（P3）

1. **工具与文件**　Codex，基线 `7d360ab` 加原有未提交改动。`scripts/validate-data.mjs`（96 行）；`scripts/data-validation/` 下的 `art.ts`（179）、`auxiliary.ts`（78）、`checks.ts`（84）、`feedback.ts`（124）、`gameplay.ts`（263，≥240）、`particles.ts`（132）、`survival-art.ts`（250，≥240）、`world.ts`（47）；`tests/auxiliaryData.test.js`（163）、`tools/map-viewer/types.ts`（100）；两份交接文档。
2. **已验证**　21 张辅助表语义检查通过。CLI 拒绝 11 个坏样例，原 JSON 逐字节恢复。专项 21/21、全量 423/423，类型、静态、依赖、数据、hygiene、构建、生产入口与包体预算均通过。
3. **待验证**　本轮未另跑浏览器套件。新增字段和表按读取方式扩展校验。
4. **接口约束**　校验留在构建门禁，沿用生产 JSON、v8 存档和 VFX 接口。新增错误应带文件名和字段路径。
5. **下一步**　随辅助表内容变化补相应规则和失败样例。详见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Emberwood 第 6 批：生存 HUD 性能

- 2026-12-02（UTC−05:00）已验收 24/40；未提交或推送。
- `minimapTerrain.js` 178 行、`survivalStatusHud.js` 135 行、`survival-hud-work.smoke.spec.ts` 146 行。
- 不再重写静止坐标或稳定状态；每 24 帧的大 HUD JSON 签名 24→0；只改库存数字时保留原行。
- 423 项单测、4 项新 Chrome 验收和 14 项邻近回归通过。存档、界面文案、Phaser 与 VFX 约定不变；真机和长时间游玩尚未测试。
- 后续从实际游戏入口挑可复现的问题，详情见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Emberwood 第 5 批：游戏菜单、存档与触屏

- 截至 2026-12-02（UTC−05:00）已验收 20/40；本批未提交或推送。
- `PauseMenu.tsx` 88 行、`PlayControls.tsx` 77 行、`PortableSaveControls.tsx` 212 行、`RecipeCard.tsx` 93 行。菜单回归 77 行，配方回归文件 167 行。
- 暂停隔离底层键盘焦点；导入可直接取消；永恒触屏布局可调且保存；查看新配方后留在该配方。
- 402 项单测、4 项新 Chrome 验收和 16 项相邻回归通过。保留 Phaser、VFX 与存档兼容；真机、其他浏览器和屏幕阅读器未测。
- 下轮继续通过生产游戏入口复现再修改，别重复计入本批。详见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Survival 启动类型契约交接

1. **工具与文件**　Codex，基线 `7d360ab` 加原有未提交改动。Survival 下的 `main.js`（60 行）、`survivalEntryStages.d.ts`（15 行）、`survivalEntryState.js`（136 行）、`survivalEntryWorld.js`（154 行）、`survivalEntryCombat.js`（132 行）、`survivalEntryFarming.js`（206 行）、`farmingAndActions.js`（193 行）、`farmCoordinates.js`（105 行）、`inputBindings.js`（101 行）。另更新两份交接文档。

2. **已验证**　提前启动被类型检查拒绝。开发版 Chrome 验证主 canvas 和营地查询在绑定前就绪、缺 canvas 明确报错、两次热重载各调用当前的清路回调。生产版添柴和世界切换回归通过。全部门禁通过，单测 402/402。

3. **待验证**　其他浏览器和真机。既有流场计时用例首次波动，隔离重跑通过。

4. **接口约束**　必须先装配 canvas、营地坐标和距离查询再绑定输入。所有阶段扩充同一个运行对象。热重载须在调用时读取 `clearRaidPaths`。保留 P1 的 `CampReach`、添柴规则、v8 存档及 VFX 接口。

5. **下一步**　P3 已完成，见本文件顶部。P1 的添柴实现与验收记录见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Emberwood 第 4 批：建造与背包交接

- 2026-12-02（UTC−05:00）已验收 16/40。基线 `7d360ab` + 原有 Batch 03 未提交改动。本轮未提交、未推送。
- `src/frontend/src/survival/`：`inputQuickSlots.js` 153 行、`hudQuickbar.js` 212 行、`inputKeyboard.js` 136 行、`campCrafting.js` 223 行、`farmCareAndFood.js` 192 行、`survival.css` 仅新增焦点样式。
- `tests/e2e/survival-keyboard-feedback.smoke.spec.ts` 121 行。蓝图增加键盘路径，切换时保留全部选项节点；制作完成不抢焦点，使用补给后留在可用条目。
- Windows 全部门禁通过。402/402 单测、4/4 新 Chrome 验收和 11/11 邻近回归通过。保留存档、配方与 Phaser/VFX 接口。
- 尚待真机触屏、Firefox/WebKit、屏幕阅读器验证。下一批先复现正常游戏操作中的问题再改；不要计入已做过的背包/蓝图路径。

---

更早的肖像、Survival 归档验收见 AI_HANDOFF.md。四份 context 文件仅保留本地。
