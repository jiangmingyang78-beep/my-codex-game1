# 阶段 D · 首页切换与首轮闭环

## 基线和合入方式

远端 main 为 `9ede8542af5664acdb53cf3583e112cf21fe0139`（#51，包 3a）。四个前置包没有合入该提交。本次从它建立独立 worktree 与 `arch/pack-d-cutover`，再快进到它的直接子提交 `fc435eabb329e2401aa30b7f2b61417a3d57b1fb`（远端 `stage-d/first-cycle-9ede854`）。该提交包含 5a、6a、3b、4 的实现、测试与四份交接。保留两级历史，合入时须包含前置提交。没有修改 main、使用 stash 或发布到远端。

## 入口

- 首页与从局内返回的主菜单共用一列 New Game / Continue / Eternal Mode。简中由页面 lang 映射为「新游戏 / 继续游戏 / 永恒模式」。无可校验的最近世界时禁用 Continue，保留 Recover saves。
- Heroes & saves 通过 #adventure 进入既有选角、旧冒险存档导入导出和永恒成绩。旧冒险档不会启用世界续玩。Worlds 保留原来的世界管理文案。
- 原首页键位表已移除。冒险或永恒局内暂停后展开 Controls。独立生存和林缘仍从各自 HTML 启动。
- 修复观察时缺口处的鹿迹被树桩遮盖。先画地形与角色，再画观察轨迹，最后叠加夜色。没有变更路径规则或修复价格。

## 15 分钟内首轮验收

生产构建，Node 22.24.0、pnpm 10.26.1、Chromium 147 无头模式，1024×640。使用浏览器正常点击、键盘与鼠标长按，仅读取已发布存档和画布进行断言。无调试加速、注档或跳转到目标时代。15 分钟为完成上限。自动化耗时包含导航、渲染和断言，不代表新玩家阅读或摸索时间。

| 里程碑 | 分段 ms | 累计 ms |
| --- | ---: | ---: |
| 新世界在篝火旁出生，坐标 (88,264) | 3344 | 3344 |
| 免费读到营地浆果 (5,15)，库存不变 | 674 | 4018 |
| 降临台扣 1 木 | 751 | 4769 |
| 无图纸修渠被拒，进入过去 | 4374 | 9143 |
| 按方向移动并用 E 调查图纸 | 3101 | 12244 |
| 回营得到闸门碎片，刷新仍为同一张回执 | 5235 | 17479 |
| 修渠恰扣 1 木、1 石 | 758 | 18237 |
| 长按砍倒 (3,13) 的树 | 3582 | 21819 |
| 化鹿跑到东岸 (31,10) | 3105 | 24924 |
| 观察水面、芦苇与穿越缺口的金色鹿迹 | 449 | 25373 |
| 回营，碎片转化为河玻璃 | 2723 | 28096 |
| 禁用缓存刷新、回首页再刷新、Continue | 6227 | 34323 |

两次不同旅程共两张回执，第一次结算只有一张。对比世界、活动分片、形态、坐标、生命、背包格、库存、事件序列、信物和回执。未改造对照组沿西侧草甸，东岸干涸、无芦苇。两组均检查实际画布。修渠影响水流，伐木影响林带和鹿群路径。

独立单测在两个采伐事件后验证营地日 2 缺口仍在、日 3 树木与鹿群路线完全恢复、渠水保留、日 4 重放稳定。另有林缘本地连续八次黎明的隔离测试。没有在浏览器里加速跨日。

## 复跑

```sh
pnpm build
pnpm exec playwright test first-cycle future-deer world-transitions
node tests/run-unit-tests.mjs tests/forestFutureDeer.test.ts
pnpm test:gate
```

使用 Playwright JSON 或 HTML 报告可提取 first-cycle-ms、flowing-east-trail 和 dry-west-trail 附件。构建新版本时使用独立 outDir，避免清空活动预览的资源。

## 本地门禁与回归

- 通过 pnpm typecheck、typecheck:native、check、check:swc、depcruise、depcruise:budget、validate:data、check:hygiene、knip、check:tapes、test、test:simulation、build、check:production、check:bundle 和 check:runtime-perf --check。单测 1170/1170。未放宽阈值、更新截图或改动测试配置。
- pnpm test:gate 通过 6/6，覆盖 /、/survival.html、/forest-edge.html 的桌面及横屏触摸。冒险从首页的选角与存档链接进入，仍需出现实际游戏 HUD。
- 首轮与干涸对照 4/4。加入简中、局内按需键位与跨标签永恒成绩后复跑 6/6，闭环 46.401 秒。开发存档隔离 1/1。截图原基线 2/2，使用包 3a 记载的 Debian RGB 字体配置和 --update-snapshots=none。
- 首次画布断言发现缺口缺少鹿迹，已修正图层并用原断言复验。同轮旧预览在重建 dist 时刷新遇到 404，完整构建后重新通过。后续子路径预览使用独立构建目录。
- pnpm test:smoke 通过 8/8，test:smoke:mobile 通过 1/1（390×844、DPR 3、4 倍 CPU 节流）。本地以 /my-codex-game1/ 子路径构建预览，首轮、鹿形对照和转场 13/13，闭环 47.818 秒。该轮的逐段时间、干湿东岸截图附在交付包的 evidence 目录。
- 受影响的生产回归 38/38，包括旧入口、首次加载、选角头像、过去锚点、免费占验、营地结算、未来鹿、转场故障、存档导入导出、崩溃恢复与双标签竞争。日志见 logs/regress.log。
- 范围为仓库规定的本地合入门禁与上述专项回归。未执行全部生产 E2E 分片、远端 CI、线上 Pages 发布或实体手机手测。
