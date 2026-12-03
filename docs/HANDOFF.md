# Standard 手动输入与 Ridge 三级订单补验收

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，基线 `0f53a2d`。

- Survival　`survival.html` 188，`inputKeyboard.js` 141，`folkloreInteractions.js` 76，`folkloreRuntime.js` 158，`snowVisitorHint.js` 63，`mythEncounters.ts` 169，`raidsAndEncounters.js` 175，`timeAndWeather.js` 219，`survivalEntryTick.js` 234。
- 测试　`myth-weather.smoke.spec.ts` 57，`survival-camp-rhythm.smoke.spec.ts` 109，`survival-sleep-and-hearth.smoke.spec.ts` 118。
- 文档　`HANDOFF.md` 29，`ARCHITECTURE_REVIEW.md` 226，`AI_HANDOFF.md` 1660 与 `MVP_CHECKLIST.md` 315（后两份 ≥ 240 行）。

## 2. 已验证

Standard 种子 73 从新档到第 12 天。手动击退第 3 天西侧 4 只和第 9 天南侧 7 只，黎明分别得 3 和 5 灰烬。第 6 天东侧预警到场，击倒 3/5 只后低血撤退，黎明无灰烬。第 12 天北侧标记贴近浇水扣 1 水，重载保留薄冰。

Ridge 第 6 天三级，第 8、9、11、12 天分别交旧表、息壤、雪女髓、旧铃，重载累计 9 单。两路线的当日交付均锁定。来源、库存、补给和复现见 [AI 交接](AI_HANDOFF.md)。

代码门禁、529 项单测、8 项模拟和最终构建的 19 项 Chrome 冒烟均通过。完整记录见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

第 12 天只验到白天布防。自然档通过浏览器实际键鼠输入，但使用工具推进时钟和辅助赶路。实体触控、真人实时反应、设备音频和 GPU 仍待实测。

## 4. 接口约束

移动输入在 play 阶段将按钮焦点交还画布，Space 可直接操作尚未离焦的按钮。雪女提示共用原始种子判定及每日领取记录。袭击黎明回执使用现有结算与通知，未改变奖励或存档结构。

## 5. 下一步

使用实体设备实时体验后期袭击，比较提示、武器进阶与续航。第 12 天的北侧围防可作为下一次重点。
