# Standard、Ridge Caravan 与三境圣所补验收

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，基线 `c88bc5e`。此次改动文件均少于 240 行。

- Survival　`farmHandActions.js` 171。测试　`survival-sleep-and-hearth.smoke.spec.ts` 108。
- 文档　`AI_HANDOFF.md`、`ARCHITECTURE_REVIEW.md`、`MVP_CHECKLIST.md`。

## 2. 已验证

种子 52 Standard 从新档走到第 18 天黎明并成功重载。守住第 3、6、9、12、15 天袭击，领到 26 Ember Dust。Ridge Caravan 第 4 天二级、第 7 天三级，共交 8 单，第 12 天获木灵杉树苗。三境圣所第 7、12、16 天依次完成印、日、中子包。逐夜补给、复现路线和日志见 [AI 交接](AI_HANDOFF.md)。

全部门禁、529 项单测、8 项模拟及 26 项 Chrome 生产冒烟通过。寒潮回温用例通过隔离复跑。整包 gzip 2,007,346 B，最大 JS 315,223 B。

## 3. 待验证与风险

真机触控与 GPU、其他种子和三级订单分支、玩家手动战斗的反应与可读性。第 18 天袭击仅核对重载排程。

## 4. 接口约束

营火已点燃且生命不超过一半时，饱食至少 42 可优先治疗，扣 12 点饱食并保留小麦。普通营火烘烤、轻伤处理、袭击排程、商队共同每日限制及存档接口沿用原路径。

## 5. 下一步

换种子、用实体设备手动走一次 Standard 袭击与收集路线。核对三级商队对雪女髓、旧铃、旧表和息壤的分流。
