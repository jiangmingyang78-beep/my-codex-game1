# Codex C0 任务 08 · 水渠线索与东岸观察 · 2026-12-17

[联合验收与复现](archive/AI_HANDOFF_2026-12.md#c0--水渠线索与东岸观察--2026-12-17) · [此前里程碑](handoffs/archive/2026-12.md)

## 改动文件与行数

- A（#69）改动 pastAnchorText.ts 21、campPanel.ts 130、campText.ts 63、past-anchor.smoke.spec.ts 69 行。
- B（#70）改动 futureAdapter.ts 79、session.ts **298（≥240）**、DeerView.tsx 85、deerText.ts 56 行。
- B 的测试改动为 forestFutureDeer.test.ts 125、first-cycle 238、future-deer 52、present-camp 91 行，后三项均为 .smoke.spec.ts。

## 已验证

- A、B 独立提交，基于 022be246 的本地联合版本通过七项工程检查、1268 个单测和 26 个浏览器用例（入口 6、生产专项 7、存档与时间线 13）。
- 用 main 新建的 v6 存档续玩，远处观察返营无水渠事件，重载后回执不重复。

## 未验证风险

- 该轮本地验证未覆盖两个独立 PR 的远端 CI、实机体验和无引导试玩。

## 锁定接口

- 仅在东岸附近主动观察才能记录水渠状态。沿用旅行 ID 去重，保留已有观察事件。
- 保持生态投影、v6 存档、旅行回执与本地时钟的语义。

## 下一步

- 对照两个 PR 的提交核实托管 CI 结果。
- 在实机上无引导走完取图、修渠和鹿形态东岸观察。
