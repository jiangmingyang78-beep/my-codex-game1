# 阶段 D · 包 6a · 旧地窖的水渠图纸

基于 #51 合入后的 main 9ede854 重建工作树，分支 `stage-d/past`。依赖阶段 D 共享的 LiveWorld、时间线与事务存储改动。

## 游玩路径

在新世界营地修复降临台，选择已解锁的英雄并前往过去。首幕 Fireside Woods 的第一个故事遗迹是旧地窖 `lin_old_cellar`。从出生点向上走 8 格，再向左走 3 格。底栏跟随英雄显示剩余方向和格数，地窖上有羊皮纸标记。靠近后使用已有调查操作（E 或触屏），完成时显示勾号和归营提示。重返后可继续阅读地窖故事。

## 数据边界

- `adapters/pastAnchor.ts` 校验原生调查事件、英雄活动状态与交互距离。仅世界模式下的过去挂载 `PastAnchorView`，独立冒险和永恒模式沿用原交互。
- `past.lin_old_cellar.sluice` 是世界内固定 commandId。英雄快照与 `past.knowledge_discovered` 同批写入 v6。知识 ID 为 `sluice`，唯一外观增量为 `{canal:"damaged"}`，表示过去发现的破损水闸。修复由现在处理。
- 发布中的操作防重入，发布成功后按当前世界事件显示拾取状态。图纸不进普通背包、拾取表或设备解锁。首件残片由共享转场在归营提交时处理，地窖不会自行发放。
- 英文、中文文案位于 `game/world/pastAnchorText.ts`。移植到自定义地图时需保留该故事节点及其调查通知。

## 验证

- `node tests/run-unit-tests.mjs tests/pastAnchor.test.ts` 检查越距、其他故事节点、重复提交、事件恢复、背包和设备解锁隔离。
- `tests/e2e/past-anchor.smoke.spec.ts` 在生产构建中用真实键盘移动、调查、刷新、返回并重访，核对清单、背包和信物。共享移动步骤在 `tests/e2e/past-anchor.ts`。
