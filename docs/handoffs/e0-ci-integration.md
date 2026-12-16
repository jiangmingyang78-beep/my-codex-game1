# E0 · 主线 CI 集成候选

2026-12-16 16:40–16:45 UTC 核查。独立本地分支 e0-ci，初始工作目录为空，从 origin/main 建立，无已有未提交差异。未推送、关闭、合并或部署。以下 GitHub 证据全部属于旧版本。

## Git 与工作流

sourceMainSha 与 baseSha 均为 d0f25ab3d955b534f165bde355f9761cef4e1cdc。前三次提交为 d0f25ab、f28a2fe、a6d6e66。三个 PR 均指向该 main，所有 Game Health Check 成功。下表 testedSha 取自作业 checkout 日志。

|来源|headSha|testedSha|失败运行|
|---|---|---|---|
|main|d0f25ab3d955b534f165bde355f9761cef4e1cdc|d0f25ab3d955b534f165bde355f9761cef4e1cdc|[49827158209](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209)|
|#55 草稿|6ee38f41c2f5841bd68ff50cd33ca0bf5a3c4178|e7c568c866b1fe58152ebf524c262842671e585f|[49833408307](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49833408307)|
|#56 草稿|7c30ae343897e30f8341004baed441197e9b8aa0|e84e1a7466c68eebc732dedddec404817608df39|[49835181574](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49835181574)|
|#57 开放|e016a182948d5f59405e17808a5cd4396698aab7|da2389bfba17f06524af84601189755469fd7ee4|[49836189011](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49836189011)|

## 失败证据及取舍

以下均在 tests/e2e，文件后缀为 .smoke.spec.ts。失败报告位于相应 artifact 的 playwright-report/index.html，现场位于 test-results/*/trace.zip 和 error-context.md。表中数字为通过数/总数。五份报告均仅有一个 unexpected。

|文件与具体用例|失败 Job 及报告 ID|现场|#56|#57|集成及断言|
|---|---|---|---|---|---|
|adventure-feedback-multi-tab · Retry merges only local changes into preferences last saved by another tab|[main 2](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366200) 100/101 · 17017380621|30 秒超时，第二页 New Game 与 Pause 分别占 10712、13050 ms。约 29.33 秒的末次读取已正确，未定位到清理中的具体阻塞点|限定冒险按钮，仅并发启动，7.6 s|首屏禁 WebGL，串行，21.1 s|两种启动策略择一，取 #56，保留默认渲染与有序故障、焦点和合并检查。两次耗时不能证明 GPU 争用|
|forest-ochrepore-sponge · high-water caves show the attached sponge and current without writing saves|[main 8](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153528366141) 102/103 · 17015602222|第 87 行仅 3/4 状态，画布每 125 ms 更新，水流每 250 ms 换位|中立页冻结，38 × 125 ms|相同，仅注释不同|只取 #56 一份，仍观察 4750 ms，要求四态、静止与存档不变|
|forest-silt-toe-water-bat · the Silt-Toe Water Bat trawls at dusk without changing the expedition|[#56 4](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49835181574/job/153556244993) 202/203 · 17020925852|第 98 行未捕获 x>564、y<160 且尾迹≥4 的同帧组合|未改|冻结后 32 × 80 ms，覆盖 18 × 125 ms|取 #57，保留逐帧眼部、尾迹、边界与原存档检查|
|survival-worn-kiln · A worn kiln shows its real dawn repair|[#56 6](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49835181574/job/153556245067) 201/202 · 17019843337|耐久 8 已通过，83 行仍读 Worn out，期望 Waiting · Need Wood ×2。Journey log 提示 Nothing to use here，两次窑炉点击 y 相差 21.39 CSS px|未改|未改|新增相对画布定位与稳定性等待，再要求面板可见。防止旧隐藏文本误通过，保留锁定分支与库存|
|adventure-context-shortcuts · The controls explain why R looks up an item instead of inverting|[#57 1](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49836189011/job/153560136350) 204/205 · 17022855832|17 次 C 后 HUD 已是第四阶，Z 按压仅约 2 ms，37 行找不到 Cinnabar Seal|未改|未改|复用现有 holdKey 与 HUD ready，逐阶确认，检查印章从无到有，保留 R/U、昼夜和控制说明|
|first-cycle · Home to a restored east bank and back within 15 minutes|#55 审计 C1|文本可存在而隐藏|正文可见|未改|取 #56，检查真实免费正文、建议与库存。保留伐木事件及 herd crosses the gap|
|present-camp · One paid repair per landmark, one token and a replayable receipt per return|#55 审计 C2|缺修渠且无伐木对照|新增无伐木及未来两条可见断言|未改|取 #56。实际走过去取图、回执、付费修渠与重载，排除 present.fell，鹿视角看水流与完整林带|
|docs/HANDOFF.md|无测试|同一文件头|8 行|4 行，另改 AI_HANDOFF|两份旧结果均不合入，未达到里程碑。AI_HANDOFF 只加入口，本页隔离细节|

[PR #55 安装失败](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49833408307/job/153547263653)为 packages.microsoft.com 的 Ubuntu noble InRelease HTTP 403，apt 退出 100，未执行浏览器用例。其余失败的汇总与 Accept verified build 均为上游门禁传递，完整 failedJobUrls 见交付包 remote.json。未改工作流。

两个森林测试原来只安装时钟，真实耗时仍叠加到 runFor，采样步长等于目标相位，具备漏采条件。Trace 未逐帧保存像素值。窑炉点空与快捷键输入过短均有现场支持，具体布局变化和丢键时点无法从日志证明。海绵在分片首例即失败，快捷键及窑炉在两份 PR 相同序号也有相反结果。无证据表明跨用例共享时钟、固定顺序、Chromium 缺陷或新玩法回归。未做 GPU 对照实验。

## 本地复验

本地测试提交 0685b620ca7342451c8b0e716f8ebef4aeef7a7f。Debian 13 x64、Node 22.24.0、pnpm 10.26.1、Playwright 1.58.2。官方浏览器 CDN 返回 403，使用 @sparticuz/chromium 147.0.7727.0，经 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium 指定。沿用 ANGLE/SwiftShader 参数，单 worker，CI 未设，重试 0。

基线先 pnpm build，再执行下列第一条，将 --repeat-each=3 换为 --trace on，6/6 通过，五项均未在本地单轮复现。候选依次通过 pnpm typecheck、pnpm check、pnpm depcruise、pnpm validate:data、pnpm check:hygiene、pnpm test（1251/1251）、pnpm build。依赖检查按原配置忽略 37 项已知违规。

```bash
pnpm exec playwright test adventure-context-shortcuts adventure-feedback-multi-tab forest-ochrepore-sponge forest-silt-toe-water-bat survival-worn-kiln --repeat-each=3 --workers=1 --retries=0
pnpm exec playwright test first-cycle present-camp future-deer --workers=1 --retries=0
pnpm exec playwright test -c playwright.gate.config.ts
```

重复组 18/18，五项历史失败与一个未解锁窑炉对照分别 3/3，失败 0。首轮、营地、鹿组 6/6，入口 6/6，均失败 0。完整生产矩阵仅发现 588 文件、1221 项，未全跑。未更新快照。七个测试共 +42/−28 行，无游戏、配置或工作流改动。日志和可复用提交见 Emberwood-E0-CI-evidence.zip 内的 commands.txt、acceptance.json、各项 .log 及增量 Git bundle。headSha 包括本次文档，测试提交是其父提交。

## 发布边界

候选 workflowRunUrl、deployedSha、artifactId 均为 null，failedJobUrls 为空，androidManualStatus 为 not-run，ownerApprovalStatus 为 pending。最近核到的[历史部署](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49757648538/job/153375399750)成功发布 a6d6e66c31346970a10d2fc9ef6a361741aa1509，artifact 16992449225。d0f25ab 的 [deploy](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49827158209/job/153545377975) 跳过。没有验证当前线上资源。

具备准备单一候选 PR 的本地条件。需另获授权方可推送。待 GitHub 完整门禁、合入后 Pages 部署与线上冒烟、Android 真机和所有者签字。当前不可合并、发布或确认 E0。保留 #55、#56、#57 原状态。
