# 辅助 JSON 构建门禁交接（P3）

1. **工具与文件**　Codex，基线 `7d360ab` 加原有未提交改动。`scripts/validate-data.mjs`（96 行）；`scripts/data-validation/` 下的 `art.ts`（179）、`auxiliary.ts`（78）、`checks.ts`（84）、`feedback.ts`（124）、`gameplay.ts`（263，≥240）、`particles.ts`（132）、`survival-art.ts`（250，≥240）、`world.ts`（47）；`tests/auxiliaryData.test.js`（163）、`tools/map-viewer/types.ts`（100）；两份交接文档。
2. **已验证**　21 张辅助表语义检查通过。CLI 拒绝 11 个坏样例，原 JSON 逐字节恢复。专项 21/21、全量 423/423，类型、静态、依赖、数据、hygiene、构建、生产入口与包体预算均通过。
3. **待验证**　本轮未另跑浏览器套件。新增字段和表按读取方式扩展校验。
4. **接口约束**　校验留在构建门禁，沿用生产 JSON、v8 存档和 VFX 接口。新增错误应带文件名和字段路径。
5. **下一步**　随辅助表内容变化补相应规则和失败样例。详见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Survival 启动类型契约交接

1. **工具与文件**　Codex，基线 `7d360ab` 加原有未提交改动。Survival 下的 `main.js`（60 行）、`survivalEntryStages.d.ts`（15 行）、`survivalEntryState.js`（136 行）、`survivalEntryWorld.js`（154 行）、`survivalEntryCombat.js`（132 行）、`survivalEntryFarming.js`（206 行）、`farmingAndActions.js`（193 行）、`farmCoordinates.js`（105 行）、`inputBindings.js`（101 行）。另更新两份交接文档。

2. **已验证**　提前启动被类型检查拒绝。开发版 Chrome 验证主 canvas 和营地查询在绑定前就绪、缺 canvas 明确报错、两次热重载各调用当前的清路回调。生产版添柴和世界切换回归通过。全部门禁通过，单测 402/402。

3. **待验证**　其他浏览器和真机。既有流场计时用例首次波动，隔离重跑通过。

4. **接口约束**　必须先装配 canvas、营地坐标和距离查询再绑定输入。所有阶段扩充同一个运行对象。热重载须在调用时读取 `clearRaidPaths`。保留 P1 的 `CampReach`、添柴规则、v8 存档及 VFX 接口。

5. **下一步**　P3 已完成，见本文件顶部。P1 的添柴实现与验收记录见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# Survival 与头像 WebP 本地交接

## 1. Tool & Changed Files
Codex，基线 41facbb。Survival、头像和交接文档分开提交。
- src/frontend/src/survival/campPackUi.js（168 行）
- src/frontend/src/survival/iceFishingActivity.js（235 行）
- src/frontend/src/survival/inputWorldDialogs.js（118 行）
- src/frontend/src/survival/nightVisitors.js（160 行）
- src/frontend/src/survival/survivalEntryModeChange.js（172 行）
- src/frontend/src/survival/survivalStatusHud.js（82 行）
- tests/e2e/optimization-quickbar.smoke.spec.ts（149 行）
- tests/e2e/survival-sleep-and-hearth.smoke.spec.ts（95 行）
- tests/e2e/survival-context-prompts.smoke.spec.ts（37 行）
- tests/e2e/survival-world-save-failure.smoke.spec.ts（80 行）
- tests/e2e/title-lossless-portraits.smoke.spec.ts（23 行）
- src/frontend/src/game/ui/HeroPortrait.tsx（40 行）
- tools/process-hero-portraits.mjs（62 行）
- public/assets/portraits：alvin_scribe、corvus_hunt、gale_smith、lin_tinder、suheng_herb 的 5 份 PNG 替换为 5 份无损 WebP。
- docs/AI_HANDOFF.md（152 行）及本文件。

## 2. Verified Items
组合工作树完整门禁通过，402/402 单测，常规 2/2、移动端 1/1、生产专项 39/39。gzip 总计 1,899,515 B，最大 JS 315,223 B。

## 3. Unverified & Known Risks
移动端仅用 Chrome 模拟。真机、Firefox/WebKit 和长时间游玩尚待验证。

## 4. Locked Interfaces & Constraints
切换世界前确认存档成功；保持 v8 存档格式、角色 ID、肖像尺寸与 VFX 接口。

## 5. Next Turn Tasks
后续发布以这三个本地提交为范围；四份 context 文件继续仅供本地使用。
