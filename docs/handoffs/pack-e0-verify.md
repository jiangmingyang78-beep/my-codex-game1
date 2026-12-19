# E0｜主线部署与 fc435eab 核验

**存在 C，建议补齐两项测试。所有者签字前不合并。**

- 取证基线为 origin/main `d0f25ab3d955b534f165bde355f9761cef4e1cdc`。
- #53 以 `97d11cb5` squash 合入，与分支末端 `2ca90c1` 同树。两个原提交均非 main 祖先。
- `fc435eab → 97d11cb5` 复现 27 项，25 改、2 增。前置提交涉及 65 个文件，主线全部在，46 个 blob 未变。
- #52 的 `a6d6e66c` 重合并差异为空。8 个冲突文件在上游 `3209292f` 解决。
- 逐段分类、四版 blob、CI 链接及 Android 空白记录见 [E0_FC435EAB_DIFF.md](../audits/E0_FC435EAB_DIFF.md)。

## 需补齐的回归保护

1. 恢复首轮免费占验正文可见性检查。现有文本和库存检查不能排除正文隐藏。
2. 补回修渠但未伐木时有水、林带完整提示可见的对照，保留伐木后鹿群穿越缺口的检查。

两项均来自 `tests/e2e/first-cycle.smoke.spec.ts` 原第 41、67 行。未发现玩法文件丢失。

## 验收与发布

- 主线本地专项单测 17/17，生产 E2E 16/16（Chromium 147，单 worker，零重试）。主线 CI 单测 1251/1251。
- [主线 Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209) 失败，[deploy](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153545377975) 跳过。分片 2 多标签超时、分片 8 水流只见 3/4 状态，两项本地单跑均通过。
- [正式站](https://play.eyg99.hidns.cc/) 仍为 `a6d6e66c`。首页三按钮纵排，生存和林缘可见，三入口及 48 个资源返回 200，未见站点加载错误。
- Android 真机待所有者用 `chrome://inspect` 回填。建议补齐并签字后再评估 v5.1.0，CHANGELOG 分列玩法、入口、无障碍与回归。
- 本次仅新增两份文档，未修改代码、测试、工作流或 AI_HANDOFF，未重跑 Actions、打标签或部署。
