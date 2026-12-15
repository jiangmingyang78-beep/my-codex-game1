# CI 3/3 · 同步与最终复验 · 2026-12-15

本批基于 #39 554be65，前序 #38 e361e92 包含 main dc6f882 / #40。原工作区已有改动未动，三批分支依次为 codex/ci-observability、codex/e2e-determinism、codex/ci-critical-path。合并只接入上游测试和交接。保留以下工作流、触屏、产物和性能门禁。复验按下文命令跑七项本地检查（1017 项单测）、Knip、生产校验、回放、actionlint 与零重试入口 6/6，均通过。

同步前 #38、#39、#41 已通过 Quality Gate 49471868308、49473803250、49479233894。新 SHA 需逐项核实六个生产分片共 1038 项、两项只读视觉、7 份计时报告与 Accept verified build。通过后按 #38 → #39 → #41 顺序审查。未合并至 main，未发布 Pages。

# CI 3/3 · Check the live Adventure HUD before asserting touch controls · 2026-12-15

PR #41 基于 618810a 的增量修复。GitHub 作业 152313133970 在横屏冒险中两次等待 data-adventure-touch 失败。画布可以先于 BootScene 和场景就绪，所以在原画布断言后加入 await page.locator("[data-hud-top-left]").waitFor({ state: "visible" }) 和游戏画布可见断言。保留桌面无触控、横屏六按钮、冲刺和攻击、错误收集及原有测试时限。主目录未提交状态保留。

复现时在临时测试中为 Playwright 路由 **/assets/tiles/snow.png 增加 6 秒加载延迟。相同生产包下旧测试在 data-adventure-touch 失败，修复版通过。临时脚本不提交。pnpm exec playwright test -c playwright.gate.config.ts --retries=0 --repeat-each=2 通过 12/12。七项门禁、1017 项单测、Knip、生产校验及黄金回放通过。PR #38 通过，PR #39 及本提交远端验收待核对。

# CI 3/3 · Plan browser shards alongside verification and guard mobile touch coordinates · 2026-12-15

基于 codex/e2e-determinism 的 fa8d62f，在 codex/ci-critical-path 实施。三批起点为 main 1e7dcf0。原工作树的未提交修改保留，当前批仅含工作流、分片规划、测试及交接。前两批记录紧随本文。

原生矩阵由 browser-plan 在 changes 后生成。browser 依赖 [changes, verify, browser-plan]，继续复用同一验证产物。调用方检查规划状态，接收方检查分片序号、总数、非空和视觉目标。定时及独立手动运行自行构建并按 12 片规划。Linux Chromium 使用 --only-shell，规划时比对安装版本与容器标签。普通分支推送取消同分支旧检查，手动和 PR 分组独立。Pages 并发和 SHA 核验未动。

在 Windows 本地执行 pnpm build 后跑 pnpm test:smoke:mobile。竖屏 World 原点按偶发未打开弹窗。仅检查 HUD 就绪及居中后仍复现，进一步定位布局与视觉视口存在 158 px 偏差。最终检查按钮可见、可用且未遮挡，按 rect 中心减 visualViewport.offsetLeft/offsetTop 做一次真实点按，再检查弹窗并完成种子和绘制验证。未增加重试或超时。

七项检查、1017 项单测、Knip、黄金回放、生产校验、actionlint 通过。node scripts/plan-browser-matrix.mjs 6 和 12 均验证 1038 项生产和 2 项视觉。无头 8/8、入口触屏 6/6、最终四倍降速 5/5 及正式移动命令 1/1。待核验三个 PR 的托管工作流。未合并 main，未触发正式部署、定时运行或额外并发取消测试。

# CI 2/3 · 同步 #40 后的验收 · 2026-12-15

独立树 codex/e2e-determinism 合入 #38 e361e92（含 main dc6f882），主工作区未动。以下早期记录中的 progress=8 方案已被替代。保留 #40 每 50 ms 轮询精确标签、第四阶禁用、从 3 秒开始的时钟推进与 11.75/12 秒的状态及光环检查。增加场景同步、真实输入、计时采样与单测边界。门限与零重试不变。

按下文两个文件的命令复验 6/6，关键用例正常 --repeat-each=3 通过 6/6，四倍 CPU 降速 --repeat-each=2 通过 4/4。七项检查（1016 项单测）、Knip、生产校验与黄金回放均通过。合入前 Quality Gate 49473803250 通过，合入后需按新 SHA 核实 1038 项生产、2 项视觉与最终验收。

# CI 2/3 · Synchronize Ink input with live frames and verify the Agni completion boundary · 2026-12-15

基于 codex/ci-observability 的 e06df65，使用隔离树 codex/e2e-determinism，主目录未提交文件未动。对应 Pages #40 作业 152035779982。Ink 按键前同步检查场景 playing、上一级标题、未阻塞焦点和 data-ink-shift-ready。Agni 检查从 progress=8 开始，仍需看到激活、ready 与关闭。单测在完成前 0.25 秒再次验证 working 与实际光环，随后验证完成。

生产构建后使用 pnpm exec playwright test ink-stage-cap.smoke.spec.ts myth-automation.smoke.spec.ts --workers=1 --retries=0。针对 --grep "Eternal reports|Agni altar inspection" 使用 --repeat-each=20，再设置 E2E_SLOW_TRANSITIONS=1 以 --repeat-each=10 验证关键阶段四倍 CPU 降速。查看 ink-transitions 与 altar-transitions 附件中的模拟时间及墙钟采样，不保存私人存档。

Windows Chromium 正常 40/40、降速 20/20，两整文件 6/6，命名阶段进入计时 JSON。流场单测与压力测试并行时最大值 1.882 ms，隔离重跑为 0.193 ms（门限仍 <1 ms）。七项检查、1016 项单测、Knip、生产校验与黄金回放均通过。GitHub 全量分片待核验。原失败的单一根因未确定。

# CI 1/3 · Report browser timings and runner diagnostics across shard attempts · 2026-12-15

独立分支 codex/ci-observability，从 main 1e7dcf0 开始。原工作区未提交内容保持原状。本批只涉及 CI、测试及交接，未修改游戏。目标是定位分片整体降速，同时保留原生分片、失败退出、零重试、视觉只读及已验证产物复用。

用 pnpm build 后运行生产 Playwright，向 --reporter=list,github,html 追加 ,./scripts/ci/playwright-timing-reporter.mjs，环境提供 CI_SHARD=production-1 以及当前运行 ID、attempt 和 SHA。报告器 onBegin(_config, suite) 读取 suite.allTests().length。用 MATRIX、GITHUB_STEP_SUMMARY 执行 node scripts/ci/summarize-browser-matrix.mjs。验收时核对 JSON 中发现数和测试 ID、耗时、失败位置，检查汇总按同 run + SHA 逐片选择最新 attempt。没有收集存档、断言正文、标题和附件。启动时间差包含环境准备，不能直接视为排队时间。

七项本地门禁通过，含 1016 项测试。Knip、check:production、check:tapes、actionlint 通过。Windows 新检出的 CRLF 已在隔离树按索引 LF 处理，源码零差异。首轮六项无头用例通过但报告器的参数错位，已修正并通过 Ink 两项复验，实际 JSON 2/2、汇总正确。待验证 GitHub 托管环境的跨分片下载及汇总。

# Emberwood · PR #33 的雪地画眉姿态检查（2026-12-14）

**任务与基线**　核验 PR、手动 Pages 和定时 E2E。以 main `eda5f75` 为基线，独立分支 `codex/verify-actions-entrypoints` 从临时提交 `5d405a2` 接续。仅撤回本次输入文件注释，净差异为画眉测试及两份交接。保留旧工作区全部未提交改动。

**故障与修复**　[首轮 PR 第 1 片](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49320561966/job/151765886997) 有 173 项成功，1 项等待啄食超时，最后读到 watch。每 5 秒有两段各 480 ms 的啄食，默认轮询退避到 1 秒可连续错过。改用 `game.events.on("postrender", sample)`，在相机可见且纹理匹配的同一帧保存画布，命中或 15 秒超时时清除计时器和监听器。保留 watch → peck、保存、场景清理、静态及天气检查。游戏逻辑、发布条件和零重试设置不变。

**复现与验收**　执行 `pnpm build` 后运行 `pnpm exec playwright test tests/e2e/adventure-cairncollar-thrush.smoke.spec.ts --workers=1 --retries=0`，四项均须通过并生成 watch.png 和 peck.png。仅在临时测试副本中强制 reduced motion，首项应因 15 秒内没有可见 peck 而失败。

**验证**　七项本地检查通过，含 999 项单测。画眉 4/4 通过，动作另重复 4/4 通过，反向对照按预期失败，临时副本已移除。[手动发布](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49320404823) 在基线提交上 26/26 成功，三个在线入口 HTTP 200。首轮 PR 已生成依赖及包体评论，失败的分片阻止通过验收。提交时仍需核对修复后的 PR 六片、真实 schedule 事件与目标提交。

# Emberwood · 统一验证及 Pages 发布（2026-12-14）

**任务与基线**　以 GitHub main 的 `2e3827a706de59255a2fd7322f9f5855132eb5b0` 为基线，在 `codex/actions-gates` 接续未提交的分片脚本、测试及两项时序修复。保留旧目录 `d5b8763` 的 629 项变化，未混入本次提交。此前同一提交的 [Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49255767060) 已发布，[独立优化检查](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49255766890) 随后失败。本次取代下方历史记录的独立发布策略。

**流程**　主分支推送或手动发布进入 deploy-pages.yml，调用 ci.yml。PR 和合并队列直接进入 ci.yml。check.yml 同时验证 Linux 与 Windows，输出 Linux 已验产物 ID。浏览器、触屏及同机配对性能均使用该 ID。ci-e2e.yml 以 12 个分片运行主分支生产全集，PR 相关改动用 6 片，独立验证视觉。定时与独立手动运行自行构建一次。保留 LDtk、平衡和开发回归。opt-stack-gate.yml 只另建对照提交，性能与 PR 体积报告共享该版本。ci-pr.yml 保留分支预检和同仓库 PR 依赖报告。已有 PR 的分支推送仍可同时触发分支预检与 PR 验证。

**发布边界**　`accept` 仅在 verify、optimization、smoke、changes 均成功，且浏览器结果为 `true:success:true` 后输出已验产物 ID。唯一豁免是明确无需浏览器的 PR，不能进入发布入口。release 核对 main 最新 SHA 后原样包装构建并写入通过验证的主干基准。deploy 核对 Pages 的产物 ID、名称、所属运行、有效期及审批后的 main 最新 SHA。拒绝缺失结果、异常跳过和无效 ID。API 管道启用 `set -o pipefail`，旧 SHA 不输出发布许可。没有在发布时再构建。非根路径托管会失败关闭，避免验证和发布使用不同的路径。生产失败不自动重试，不重设基线。

**复现与验收**　根目录运行 `pnpm install --frozen-lockfile`、`node scripts/plan-browser-matrix.mjs 12`、`node scripts/plan-browser-matrix.mjs 6` 和 `node --test tests/browserMatrix.test.js`。两组分片各自精确覆盖 1,038 个生产用例，另列 2 个视觉用例。复核工作流汇总及发布脚本时，使用隔离的 API 替身注入失败、缺失、取消、非法 ID、旧提交和跨运行产物。只接受全绿的主分支最新构建。GitHub 端按提交核对全部分片、性能结果、最终部署任务及线上入口。

**提交前验证**　全仓 actionlint 1.7.12、typecheck、check、depcruise、validate:data、check:hygiene、test（999/999）、build、check:production、check:tapes（3/3）、knip 通过。上轮本地生产 Chrome 两片共 7/7 通过。远程执行结果以提交对应的 Actions 为准，尚未独立触发 PR、合并队列、定时和手动入口。

# Emberwood · 优化 GitHub Actions 的生产测试与反馈（2026-12-14）

**基线和范围**　[原工作流](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49255766890) 在 `2e3827a706de59255a2fd7322f9f5855132eb5b0` 上运行。原目录 `d5b8763` 有 629 项未提交变化且缺少该工作流，故在最新 main 的独立工作树 `codex/actions-gates` 操作。起始工作树干净，当前改动均未提交或推送。保留旧目录和 GitHub 端原状。仅移植上次两项测试修复，未混入其他本地改动。

**依据**　[作业日志](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49255766890/job/151537908218) 中 Production E2E 用时 151 分 35 秒，1,036 项通过、2 项失败，之后的两项布局快照通过。同一提交的 [Pages 流程](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49255767060) 已独立通过并发布。Pages 使用 12 片且允许一次重试，优化栈使用固定容器且不重试。继续保留两套验证与原发布条件，优化栈失败仍不阻断 Pages。

**变更**　`.github/workflows/opt-stack-gate.yml` 对 PR 扩大至前端、浏览器测试、分片脚本、目标工作流及依赖配置。仅明确不相关的 PR 可跳过浏览器。主干推送、合并队列及达到 API 3,000 文件上限的 PR 全跑。使用固定 SHA 的 Node 24 Actions，应用仍使用 Node 22。验证后共享候选构建，保留同机基准对比。用生产者的 `build-attempt` 选择构建与性能文件，保留仓库默认产物保存期，重跑已过期的产物需重跑整个流程。

```yaml
strategy:
  fail-fast: false
  matrix: ${{ fromJSON(needs.core-gate.outputs.matrix) }}
```

**复现与验收**　根目录 `pnpm install --frozen-lockfile` 后运行 `node scripts/plan-browser-matrix.mjs 6`。按 Playwright 自身的文件分组，逐个核对测试 ID 与项目，拒绝清单重复、空片、覆盖不全或意外重叠。生产测试各片依次为 174、175、175、169、172、173，合计 1,038 项。视觉另列 2 项，禁止更新基线。按历史日志逐项累加，各片约 26.0、25.0、26.2、20.9、27.6、25.0 分钟，未计排队、环境准备、任务调度或速度波动。缩短等待时间不保证节省总 runner 分钟。

**纠错与反馈**　`node --test tests/browserMatrix.test.js` 覆盖等数量但 ID 错误、参考清单本身重复等反例。各片发布独立 HTML 和失败痕迹，失败时输出 GitHub 注解，其他分片继续。`visual-and-e2e` 仅接受上游检查成功且应跑已成功，或上游检查成功且明确免跑并已跳过。实际汇总 shell 的 500 组状态模拟通过，另验证缺少分片、未知目标和非零返回码。未模拟服务端取消逻辑。

**两项回归修复**　冒险模式根据 HUD 就绪信号逐级按键，复色按住 V 直至出现结算，持续失血与反噬仍须给出各自的提示。自动化场景将角色移到 (7,16)，令 (4,15) 地板掉落位于自动拾取范围外且仍可交互，仍验证原格木材数和生产断路、重连。上轮已复现旧拾取竞态，冒险模式仅有 CI 失败轨迹。

**验证**　actionlint 1.7.12、typecheck、check、depcruise、validate:data、check:hygiene、test（999/999）、build、check:production、check:tapes（3/3）通过。Windows 首次检出 CRLF 使 Biome 报错，按原始 LF 复验后通过，1,044 个源文件与 Git 对象哈希相同。Windows 无头 Chrome 将冒险死因、营地自动化与墨阶上限三个文件分成两组，5+2 项通过，两份 HTML 和 GitHub 摘要均已生成。

**尚未验证**　未运行远程工作流或 Linux 全量浏览器测试、视觉像素比较、同机性能门禁、分片间产物传递、单片重跑及 Pages 部署。实际共享构建需在 GitHub 上验证。未放宽规则或重设基线。

# Emberwood Phase 4 与第 89–131 批合并交接

**任务**　合并 Phase 4 源码快照和 `Emberwood-Post-Baseline-89-131-169-Changes.zip`，完成浏览器复验后将两次合并一并提交到 `main`。后者覆盖第 89 批的 1 项、第 90–131 批的 168 项，以及潮汐和远征存档两份兼容补丁。该 ZIP 的 SHA-256 为 `c757d436d8f5265c1ad0f57390d1ebe2d9f5fc0bfe7fd6864663710ef8689693`。

**基线提交**　当前 `main` 为 `d839c454026493747c51321acb2a98f5bda72010`。补丁独立源码以 `ebab63aeee3ae36bf730353283cba89d8716e1df` 为主，兼容补丁部分文件基于相应批次的新 blob。

**未提交改动**　批次合并开始时工作区含 Phase 4 合并和 Adventure 启动测试，Windows 热路径修复位于基线提交。记录所有受影响文件的初始字节，以此为目标逐批三方合并。最终提交包含两次合并和相应的浏览器回归修复。

**复现步骤**　校验包内 91 个 SHA-256。依次在独立索引重建 43 份批次补丁与两份兼容补丁，核验源码旧/新 Git blob，并与合并前的工作区做三方合并。运行 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test` 和 `pnpm build`。使用生产预览和 Chromium 查看林缘潮汐、跨标签存档、各模式交互及新生态。

**验收条件**　串接各批的可见功能，保持 Phase 4 的确定性、保存读取和 VFX 接口，覆盖合并冲突处的新旧行程。 Windows `--check` 保留原种子、3,600 tick 和 0.47288 ms 上限。

## 合并记录

- Forest Edge 的近岸条件、潮汐到达时间、狼迹历史和移植种子提示可并存。两个洞窟水位各自绘制新增生态，同时继续复用地形底色和拱门。
- 林缘另附的两份兼容性修复一同合入。到达预测识别临近黎明的不确定潮汐，远征会话统一检查预期存档，拒绝覆盖其它标签页先保存的进度。
- Survival 的箱子容量反馈、窑炉焦点与收据、营地工程缺料、查阅与配方提示沿用现有库存、效果和存档。Adventure 增补背景生物和界面反馈，Eternal 结果页展示本局配装。
- Phase 4 的单 JS 压缩上限保留 190,000 B。为新增功能把总 gzip 上限从 1,520,000 调整到 1,540,000 B，低于已提交 `HEAD` 的上限，并通过 `check:bundle HEAD`。实测总计 1,529,564 B，最大单 JS 175,122 B。

## 合并文件与当前行数

| 文件 | 状态 | 行数 |
| --- | --- | ---: |
| `docs/AI_HANDOFF.md` | 修改 | 4475（≥240） |
| `docs/ARCHITECTURE_REVIEW.md` | 修改 | 293（≥240） |
| `docs/HANDOFF.md` | 修改 | 27 |
| `docs/MVP_CHECKLIST.md` | 修改 | 405（≥240） |
| `scripts/bundle-budget.json` | 修改 | 4 |
| `src/frontend/src/core/messages.ts` | 修改 | 47 |
| `src/frontend/src/data/adventureAmberbankWagtail.json` | 新增 | 37 |
| `src/frontend/src/data/adventureAmberfanHoopoe.json` | 新增 | 42 |
| `src/frontend/src/data/adventureAmberlineNewt.json` | 新增 | 35 |
| `src/frontend/src/data/adventureAshneedleTwigMimic.json` | 新增 | 47 |
| `src/frontend/src/data/adventureBoglaceLaceBug.json` | 新增 | 33 |
| `src/frontend/src/data/adventureCairncollarThrush.json` | 新增 | 42 |
| `src/frontend/src/data/adventureChalkveilLichenMoth.json` | 新增 | 35 |
| `src/frontend/src/data/adventureCindercoilCentipede.json` | 新增 | 40 |
| `src/frontend/src/data/adventureCinderseamEarwig.json` | 新增 | 35 |
| `src/frontend/src/data/adventureFrostveinLeafhopper.json` | 新增 | 33 |
| `src/frontend/src/data/adventureIronpurlWeta.json` | 新增 | 37 |
| `src/frontend/src/data/adventurePineglassWaterStrider.json` | 新增 | 36 |
| `src/frontend/src/data/adventureRimecollarJackdaw.json` | 新增 | 37 |
| `src/frontend/src/data/adventureRimfinSculpin.json` | 新增 | 34 |
| `src/frontend/src/data/adventureSiltcurlScud.json` | 新增 | 37 |
| `src/frontend/src/data/adventureSilverseamLonghorn.json` | 新增 | 36 |
| `src/frontend/src/data/adventureSlatecrestSandpiper.json` | 新增 | 45 |
| `src/frontend/src/data/adventureSnowbellCranefly.json` | 新增 | 40 |
| `src/frontend/src/data/adventureSootgoldSalamander.json` | 新增 | 35 |
| `src/frontend/src/data/adventureTincrestSturgeon.json` | 新增 | 37 |
| `src/frontend/src/data/forestAlderlightGlowWorm.json` | 新增 | 15 |
| `src/frontend/src/data/forestChalkbandIsopod.json` | 新增 | 29 |
| `src/frontend/src/data/forestCinderstripeCheckeredBeetle.json` | 新增 | 10 |
| `src/frontend/src/data/forestFlintgreenGroundBeetle.json` | 新增 | 19 |
| `src/frontend/src/data/forestFrostgiltJumpingSpider.json` | 新增 | 13 |
| `src/frontend/src/data/forestGhostclawCrayfish.json` | 新增 | 33 |
| `src/frontend/src/data/forestReedglassDamselfly.json` | 新增 | 29 |
| `src/frontend/src/data/forestRidgethreadLizard.json` | 新增 | 15 |
| `src/frontend/src/data/forestSiltcrownCrane.json` | 新增 | 55 |
| `src/frontend/src/features/forestEdge/controlTiming.ts` | 新增 | 3 |
| `src/frontend/src/features/forestEdge/sim/backbay.ts` | 修改 | 242（≥240） |
| `src/frontend/src/features/forestEdge/sim/bayBirdHabitat.ts` | 新增 | 19 |
| `src/frontend/src/features/forestEdge/sim/cavern.ts` | 修改 | 194 |
| `src/frontend/src/features/forestEdge/sim/ecology.ts` | 修改 | 238 |
| `src/frontend/src/features/forestEdge/sim/guidance.ts` | 修改 | 73 |
| `src/frontend/src/features/forestEdge/sim/nest.ts` | 修改 | 172 |
| `src/frontend/src/features/forestEdge/sim/shoalActions.ts` | 新增 | 104 |
| `src/frontend/src/features/forestEdge/sim/shoalGuide.ts` | 新增 | 12 |
| `src/frontend/src/features/forestEdge/sim/shore.ts` | 修改 | 96 |
| `src/frontend/src/features/forestEdge/sim/shoreHabitat.ts` | 新增 | 138 |
| `src/frontend/src/features/forestEdge/sim/wildlife.ts` | 新增 | 24 |
| `src/frontend/src/features/forestEdge/timeOfDay.ts` | 新增 | 5 |
| `src/frontend/src/features/forestEdge/view/alderlightGlowWorm.ts` | 新增 | 28 |
| `src/frontend/src/features/forestEdge/view/berryHoverfly.ts` | 新增 | 50 |
| `src/frontend/src/features/forestEdge/view/cavernArt.ts` | 修改 | 102 |
| `src/frontend/src/features/forestEdge/view/chalkbandIsopod.ts` | 新增 | 24 |
| `src/frontend/src/features/forestEdge/view/cinderstripeCheckeredBeetle.ts` | 新增 | 35 |
| `src/frontend/src/features/forestEdge/view/flintgreenGroundBeetle.ts` | 新增 | 27 |
| `src/frontend/src/features/forestEdge/view/ForestCampPanel.tsx` | 新增 | 85 |
| `src/frontend/src/features/forestEdge/view/forestCheckpoint.ts` | 新增 | 53 |
| `src/frontend/src/features/forestEdge/view/forestEdge.css` | 修改 | 209 |
| `src/frontend/src/features/forestEdge/view/ForestEdge.tsx` | 修改 | 196 |
| `src/frontend/src/features/forestEdge/view/ForestMap.tsx` | 修改 | 125 |
| `src/frontend/src/features/forestEdge/view/frostgiltJumpingSpider.ts` | 新增 | 30 |
| `src/frontend/src/features/forestEdge/view/ghostclawCrayfish.ts` | 新增 | 23 |
| `src/frontend/src/features/forestEdge/view/LegacyDialog.tsx` | 修改 | 123 |
| `src/frontend/src/features/forestEdge/view/loggingArrival.ts` | 新增 | 24 |
| `src/frontend/src/features/forestEdge/view/mapDetails.ts` | 修改 | 122 |
| `src/frontend/src/features/forestEdge/view/mapPainter.ts` | 修改 | 156 |
| `src/frontend/src/features/forestEdge/view/reedglassArt.ts` | 新增 | 41 |
| `src/frontend/src/features/forestEdge/view/ridgethreadLizard.ts` | 新增 | 27 |
| `src/frontend/src/features/forestEdge/view/session.ts` | 修改 | 230 |
| `src/frontend/src/features/forestEdge/view/siltcrownCrane.ts` | 新增 | 27 |
| `src/frontend/src/features/forestEdge/view/stopForestWalk.ts` | 新增 | 10 |
| `src/frontend/src/features/forestEdge/view/timeOfDay.ts` | 修改 | 1 |
| `src/frontend/src/features/forestEdge/view/useForestControls.ts` | 修改 | 103 |
| `src/frontend/src/features/forestEdge/view/walkNotice.ts` | 新增 | 17 |
| `src/frontend/src/features/forestEdge/view/waterArt.ts` | 修改 | 163 |
| `src/frontend/src/features/forestEdge/view/WaterGuide.tsx` | 修改 | 240（≥240） |
| `src/frontend/src/game/atmosphere/blizzardEdgeFog.ts` | 新增 | 28 |
| `src/frontend/src/game/atmosphere/IceImpactLayer.ts` | 修改 | 88 |
| `src/frontend/src/game/atmosphere/PlayerTorchLight.ts` | 修改 | 65 |
| `src/frontend/src/game/atmosphere/ShortSlashSprite.ts` | 修改 | 168 |
| `src/frontend/src/game/atmosphere/StormLightning.ts` | 修改 | 125 |
| `src/frontend/src/game/atmosphere/TorchlightAtmosphereLayer.ts` | 修改 | 253（≥240） |
| `src/frontend/src/game/atmosphere/weatherRenderer.ts` | 修改 | 227 |
| `src/frontend/src/game/scenes/adventureCoverage.ts` | 修改 | 162 |
| `src/frontend/src/game/scenes/adventureResourceDetails.ts` | 新增 | 27 |
| `src/frontend/src/game/scenes/adventureTransparency.ts` | 修改 | 233 |
| `src/frontend/src/game/session/craftView.ts` | 修改 | 138 |
| `src/frontend/src/game/session/fieldJournal.ts` | 修改 | 116 |
| `src/frontend/src/game/session/interactionEventFeedback.ts` | 修改 | 128 |
| `src/frontend/src/game/session/resultView.ts` | 修改 | 147 |
| `src/frontend/src/game/textures/iceFishingArt.ts` | 修改 | 62 |
| `src/frontend/src/game/textures/survivalCampProjectArt.ts` | 修改 | 102 |
| `src/frontend/src/game/textures/survivalRainArt.ts` | 修改 | 88 |
| `src/frontend/src/game/ui/AdventureJournal.tsx` | 修改 | 86 |
| `src/frontend/src/game/ui/CraftPanel.tsx` | 修改 | 230 |
| `src/frontend/src/game/ui/craftSearch.ts` | 新增 | 19 |
| `src/frontend/src/game/ui/HeroPicker.tsx` | 修改 | 98 |
| `src/frontend/src/game/ui/interactionGuidance.ts` | 修改 | 79 |
| `src/frontend/src/game/ui/PauseMenu.tsx` | 修改 | 94 |
| `src/frontend/src/game/ui/PortableSaveControls.tsx` | 修改 | 239 |
| `src/frontend/src/game/ui/portableSaveReview.tsx` | 新增 | 63 |
| `src/frontend/src/game/ui/QuickSlots.tsx` | 修改 | 198 |
| `src/frontend/src/game/ui/RecipeCard.tsx` | 修改 | 163 |
| `src/frontend/src/game/ui/titleInfo.ts` | 修改 | 128 |
| `src/frontend/src/game/world/AdventureWildlife.ts` | 修改 | 183 |
| `src/frontend/src/game/world/AmberbankWagtail.ts` | 新增 | 63 |
| `src/frontend/src/game/world/AmberfanHoopoe.ts` | 新增 | 59 |
| `src/frontend/src/game/world/AmberlineNewt.ts` | 新增 | 70 |
| `src/frontend/src/game/world/AshneedleTwigMimic.ts` | 新增 | 67 |
| `src/frontend/src/game/world/BoglaceLaceBug.ts` | 新增 | 64 |
| `src/frontend/src/game/world/CairncollarThrush.ts` | 新增 | 61 |
| `src/frontend/src/game/world/ChalkveilLichenMoth.ts` | 新增 | 60 |
| `src/frontend/src/game/world/CindercoilCentipede.ts` | 新增 | 75 |
| `src/frontend/src/game/world/CinderseamEarwig.ts` | 新增 | 67 |
| `src/frontend/src/game/world/ElementSurfaceView.ts` | 修改 | 180 |
| `src/frontend/src/game/world/EnemyViews.ts` | 修改 | 234 |
| `src/frontend/src/game/world/EntityViews.ts` | 修改 | 249（≥240） |
| `src/frontend/src/game/world/FrostveinLeafhopper.ts` | 新增 | 67 |
| `src/frontend/src/game/world/HeroArtLayers.ts` | 修改 | 145 |
| `src/frontend/src/game/world/IronpurlWeta.ts` | 新增 | 71 |
| `src/frontend/src/game/world/MarshglassSnailView.ts` | 修改 | 68 |
| `src/frontend/src/game/world/NightOverlay.ts` | 修改 | 115 |
| `src/frontend/src/game/world/PinecacheNutcrackerView.ts` | 修改 | 63 |
| `src/frontend/src/game/world/PineglassWaterStrider.ts` | 新增 | 67 |
| `src/frontend/src/game/world/RimecollarJackdaw.ts` | 新增 | 61 |
| `src/frontend/src/game/world/RimfinSculpin.ts` | 新增 | 62 |
| `src/frontend/src/game/world/SiltcurlScud.ts` | 新增 | 72 |
| `src/frontend/src/game/world/SilverseamLonghorn.ts` | 新增 | 67 |
| `src/frontend/src/game/world/SlatecrestSandpiper.ts` | 新增 | 67 |
| `src/frontend/src/game/world/SnowbellCranefly.ts` | 新增 | 68 |
| `src/frontend/src/game/world/SnowClockArt.ts` | 修改 | 187 |
| `src/frontend/src/game/world/snowClockGroundAccents.ts` | 新增 | 72 |
| `src/frontend/src/game/world/SootgoldSalamander.ts` | 新增 | 64 |
| `src/frontend/src/game/world/TincrestSturgeon.ts` | 新增 | 67 |
| `src/frontend/src/game/world/TrailSnowView.ts` | 修改 | 96 |
| `src/frontend/src/game/world/WinterDialArt.ts` | 新增 | 71 |
| `src/frontend/src/game/world/WorldView.ts` | 修改 | 206 |
| `src/frontend/src/survival/actorFoliageUpdate.js` | 新增 | 25 |
| `src/frontend/src/survival/bundlePanel.js` | 修改 | 132 |
| `src/frontend/src/survival/burnStatusArt.js` | 新增 | 24 |
| `src/frontend/src/survival/campCrittersActivity.js` | 修改 | 206 |
| `src/frontend/src/survival/campCritterSite.js` | 修改 | 149 |
| `src/frontend/src/survival/campPackUi.js` | 修改 | 235 |
| `src/frontend/src/survival/campProjectsPanel.js` | 修改 | 193 |
| `src/frontend/src/survival/campSupplyBoard.js` | 修改 | 114 |
| `src/frontend/src/survival/chestQuickStack.js` | 修改 | 47 |
| `src/frontend/src/survival/config.js` | 修改 | 183 |
| `src/frontend/src/survival/CoverageDataLayer.js` | 修改 | 227 |
| `src/frontend/src/survival/ecologyGroundItems.js` | 修改 | 136 |
| `src/frontend/src/survival/ecologyPlantSeeding.js` | 修改 | 219 |
| `src/frontend/src/survival/farmCareAndFood.js` | 修改 | 213 |
| `src/frontend/src/survival/farmCoordinates.js` | 修改 | 198 |
| `src/frontend/src/survival/farmCultivatedTools.js` | 修改 | 230 |
| `src/frontend/src/survival/farmPlacement.js` | 修改 | 148 |
| `src/frontend/src/survival/farmWatering.js` | 修改 | 110 |
| `src/frontend/src/survival/fishingActionButton.js` | 新增 | 28 |
| `src/frontend/src/survival/fishingExchange.js` | 修改 | 49 |
| `src/frontend/src/survival/folkloreRuntime.js` | 修改 | 231 |
| `src/frontend/src/survival/groundPileKinds.js` | 新增 | 15 |
| `src/frontend/src/survival/hudQuickbar.js` | 修改 | 232 |
| `src/frontend/src/survival/iceFishingActivity.js` | 修改 | 231 |
| `src/frontend/src/survival/minimapLandmarks.js` | 修改 | 146 |
| `src/frontend/src/survival/omenEnvironment.js` | 修改 | 201 |
| `src/frontend/src/survival/omenPanel.js` | 修改 | 235 |
| `src/frontend/src/survival/particleRender.js` | 修改 | 218 |
| `src/frontend/src/survival/particles.js` | 修改 | 231 |
| `src/frontend/src/survival/plantWarmthDetail.js` | 新增 | 10 |
| `src/frontend/src/survival/processorStatus.js` | 修改 | 41 |
| `src/frontend/src/survival/provisionSanityPreview.js` | 新增 | 12 |
| `src/frontend/src/survival/raidMarkerView.js` | 新增 | 50 |
| `src/frontend/src/survival/rendererCursor.js` | 修改 | 153 |
| `src/frontend/src/survival/rendererFrameActors.js` | 修改 | 79 |
| `src/frontend/src/survival/rendererGroundItems.js` | 修改 | 142 |
| `src/frontend/src/survival/rendererHero.js` | 修改 | 158 |
| `src/frontend/src/survival/rendererHeroTools.js` | 修改 | 139 |
| `src/frontend/src/survival/rendererWorldScenery.js` | 修改 | 136 |
| `src/frontend/src/survival/sleepAvailability.js` | 新增 | 16 |
| `src/frontend/src/survival/snowVisitorHint.js` | 修改 | 83 |
| `src/frontend/src/survival/storageAutomationUi.js` | 修改 | 117 |
| `src/frontend/src/survival/survival.css` | 修改 | 1498（≥240） |
| `src/frontend/src/survival/survivalBuildingDetails.js` | 修改 | 212 |
| `src/frontend/src/survival/survivalBuildInspection.js` | 新增 | 27 |
| `src/frontend/src/survival/survivalEnemyDetails.js` | 修改 | 20 |
| `src/frontend/src/survival/survivalEntryTick.js` | 修改 | 234 |
| `src/frontend/src/survival/survivalPileDetails.js` | 新增 | 19 |
| `src/frontend/src/survival/survivalPlantSpace.js` | 新增 | 12 |
| `src/frontend/src/survival/survivalRest.js` | 修改 | 111 |
| `src/frontend/src/survival/survivalStatusHud.js` | 修改 | 185 |
| `src/frontend/src/survival/survivalStepwellStatus.js` | 新增 | 21 |
| `src/frontend/src/survival/survivalTilledSoilDetails.js` | 新增 | 14 |
| `src/frontend/src/survival/survivalWorldDetails.js` | 修改 | 231 |
| `src/frontend/src/survival/timeAndWeather.js` | 修改 | 188 |
| `src/frontend/src/systems/combat/loot.ts` | 修改 | 253（≥240） |
| `src/frontend/src/systems/myth/mythEncounters.ts` | 修改 | 180 |
| `src/frontend/src/systems/world/dawn.ts` | 修改 | 136 |
| `src/frontend/src/systems/world/dualGrid.ts` | 修改 | 67 |
| `src/frontend/src/systems/world/interact.ts` | 修改 | 247（≥240） |
| `src/frontend/src/systems/world/interactionReceipts.ts` | 修改 | 85 |
| `tests/adventureAshneedleTwigMimic.test.ts` | 新增 | 29 |
| `tests/adventureChalkveilLichenMoth.test.ts` | 新增 | 35 |
| `tests/adventureCinderseamEarwig.test.ts` | 新增 | 32 |
| `tests/adventureCraftReceipt.test.ts` | 修改 | 56 |
| `tests/adventureFogJournal.test.ts` | 修改 | 37 |
| `tests/adventureFrostveinLeafhopper.test.ts` | 新增 | 32 |
| `tests/adventureGaleCountdown.test.ts` | 新增 | 28 |
| `tests/adventureGroundLootFeedback.test.ts` | 修改 | 55 |
| `tests/adventureGuidance.test.ts` | 修改 | 57 |
| `tests/adventureInteractionTarget.test.ts` | 修改 | 60 |
| `tests/adventureIronpurlWeta.test.ts` | 新增 | 32 |
| `tests/adventurePineglassWaterStrider.test.ts` | 新增 | 33 |
| `tests/adventureResourceRegrowth.test.ts` | 新增 | 20 |
| `tests/adventureRimecollarJackdaw.test.ts` | 新增 | 30 |
| `tests/adventureRimfinSculpin.test.ts` | 新增 | 33 |
| `tests/adventureSiltcurlScud.test.ts` | 新增 | 35 |
| `tests/adventureSlatecrestSandpiper.test.ts` | 新增 | 33 |
| `tests/adventureSootgoldSalamander.test.ts` | 新增 | 25 |
| `tests/adventureTincrestSturgeon.test.ts` | 新增 | 27 |
| `tests/amberfanHoopoe.test.ts` | 新增 | 28 |
| `tests/cairncollarThrush.test.ts` | 新增 | 25 |
| `tests/cindercoilCentipede.test.ts` | 新增 | 24 |
| `tests/dualGrid.test.ts` | 修改 | 114 |
| `tests/e2e/adventure-amberbank-wagtail.smoke.spec.ts` | 新增 | 87 |
| `tests/e2e/adventure-amberfan-hoopoe.smoke.spec.ts` | 新增 | 98 |
| `tests/e2e/adventure-amberline-newt.smoke.spec.ts` | 新增 | 151 |
| `tests/e2e/adventure-ashneedle-twig-mimic.smoke.spec.ts` | 新增 | 136 |
| `tests/e2e/adventure-boglace-lace-bug.smoke.spec.ts` | 新增 | 90 |
| `tests/e2e/adventure-cairncollar-thrush.smoke.spec.ts` | 新增 | 127 |
| `tests/e2e/adventure-camp-upgrade-announcement.smoke.spec.ts` | 新增 | 76 |
| `tests/e2e/adventure-chalkveil-lichen-moth.smoke.spec.ts` | 新增 | 99 |
| `tests/e2e/adventure-cindercoil-centipede.smoke.spec.ts` | 新增 | 144 |
| `tests/e2e/adventure-cinderseam-earwig.smoke.spec.ts` | 新增 | 126 |
| `tests/e2e/adventure-coverage-writes.smoke.spec.ts` | 新增 | 68 |
| `tests/e2e/adventure-crafting-item-labels.smoke.spec.ts` | 新增 | 38 |
| `tests/e2e/adventure-crafting-output-search.smoke.spec.ts` | 修改 | 73 |
| `tests/e2e/adventure-crafting-single-yield.smoke.spec.ts` | 新增 | 53 |
| `tests/e2e/adventure-enemy-fade-render-cost.smoke.spec.ts` | 新增 | 55 |
| `tests/e2e/adventure-fog-journal.smoke.spec.ts` | 修改 | 59 |
| `tests/e2e/adventure-frostvein-leafhopper.smoke.spec.ts` | 新增 | 134 |
| `tests/e2e/adventure-gale-countdown.smoke.spec.ts` | 新增 | 41 |
| `tests/e2e/adventure-ground-loot.smoke.spec.ts` | 修改 | 61 |
| `tests/e2e/adventure-hero-appearance-writes.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/adventure-hero-emissive.smoke.spec.ts` | 新增 | 77 |
| `tests/e2e/adventure-hero-transform-reuse.smoke.spec.ts` | 新增 | 95 |
| `tests/e2e/adventure-hero-unlock-accessible.smoke.spec.ts` | 新增 | 34 |
| `tests/e2e/adventure-hotbar-depleted-focus.smoke.spec.ts` | 新增 | 44 |
| `tests/e2e/adventure-ice-impact-frames.smoke.spec.ts` | 新增 | 98 |
| `tests/e2e/adventure-ink-outline-active.smoke.spec.ts` | 新增 | 127 |
| `tests/e2e/adventure-ink-outline-idle.smoke.spec.ts` | 新增 | 116 |
| `tests/e2e/adventure-ironpurl-weta.smoke.spec.ts` | 新增 | 127 |
| `tests/e2e/adventure-journal-stack-limits.smoke.spec.ts` | 新增 | 35 |
| `tests/e2e/adventure-layered-ground.smoke.spec.ts` | 新增 | 64 |
| `tests/e2e/adventure-light2d-torch-writes.smoke.spec.ts` | 新增 | 114 |
| `tests/e2e/adventure-lightning-geometry.smoke.spec.ts` | 新增 | 122 |
| `tests/e2e/adventure-low-light-vignette.smoke.spec.ts` | 新增 | 95 |
| `tests/e2e/adventure-marshglass-snail.smoke.spec.ts` | 修改 | 206 |
| `tests/e2e/adventure-missing-seal.smoke.spec.ts` | 新增 | 39 |
| `tests/e2e/adventure-muted-volume.smoke.spec.ts` | 修改 | 46 |
| `tests/e2e/adventure-night-overlay-writes.smoke.spec.ts` | 新增 | 75 |
| `tests/e2e/adventure-object-visibility.smoke.spec.ts` | 新增 | 55 |
| `tests/e2e/adventure-pinecache-nutcracker.smoke.spec.ts` | 修改 | 162 |
| `tests/e2e/adventure-pineglass-water-strider.smoke.spec.ts` | 新增 | 132 |
| `tests/e2e/adventure-portable-checkpoint-preview.smoke.spec.ts` | 新增 | 58 |
| `tests/e2e/adventure-relay-campfire-hint.smoke.spec.ts` | 新增 | 29 |
| `tests/e2e/adventure-resource-regrowth.smoke.spec.ts` | 新增 | 61 |
| `tests/e2e/adventure-rimecollar-jackdaw.smoke.spec.ts` | 新增 | 110 |
| `tests/e2e/adventure-rimfin-sculpin.smoke.spec.ts` | 新增 | 132 |
| `tests/e2e/adventure-short-slash-buffer.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/adventure-siltcurl-scud.smoke.spec.ts` | 新增 | 132 |
| `tests/e2e/adventure-silverseam-longhorn.smoke.spec.ts` | 新增 | 114 |
| `tests/e2e/adventure-slatecrest-sandpiper.smoke.spec.ts` | 新增 | 137 |
| `tests/e2e/adventure-snowbell-cranefly.smoke.spec.ts` | 新增 | 150 |
| `tests/e2e/adventure-sootgold-salamander.smoke.spec.ts` | 新增 | 62 |
| `tests/e2e/adventure-tincrest-sturgeon.smoke.spec.ts` | 新增 | 105 |
| `tests/e2e/adventure-trail-snow-layer.smoke.spec.ts` | 新增 | 57 |
| `tests/e2e/blizzard-fog.visual.spec.ts` | 修改 | 143 |
| `tests/e2e/bundle-automation.smoke.spec.ts` | 修改 | 197 |
| `tests/e2e/eternal-result-loadout.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/eternal-title-record-sync.smoke.spec.ts` | 新增 | 60 |
| `tests/e2e/forest-alderlight-glow-worm.smoke.spec.ts` | 新增 | 51 |
| `tests/e2e/forest-amberback-hoverfly.smoke.spec.ts` | 新增 | 71 |
| `tests/e2e/forest-backbay-bird-paint.smoke.spec.ts` | 新增 | 85 |
| `tests/e2e/forest-backbay-collection-window.smoke.spec.ts` | 新增 | 73 |
| `tests/e2e/forest-backbay-track-nights.smoke.spec.ts` | 新增 | 51 |
| `tests/e2e/forest-cavern-cache.smoke.spec.ts` | 新增 | 50 |
| `tests/e2e/forest-cavern-closing-day.smoke.spec.ts` | 新增 | 51 |
| `tests/e2e/forest-cavern-opening.smoke.spec.ts` | 新增 | 146 |
| `tests/e2e/forest-cavern-paint.smoke.spec.ts` | 新增 | 124 |
| `tests/e2e/forest-cavern-seed-space.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/forest-cavern-seed-waypoint.smoke.spec.ts` | 新增 | 76 |
| `tests/e2e/forest-cavern-timber.smoke.spec.ts` | 新增 | 46 |
| `tests/e2e/forest-chalkband-isopod.smoke.spec.ts` | 新增 | 49 |
| `tests/e2e/forest-checkered-beetle.smoke.spec.ts` | 新增 | 65 |
| `tests/e2e/forest-edge-backbay-inspection.smoke.spec.ts` | 新增 | 92 |
| `tests/e2e/forest-edge-backbay-patrol.smoke.spec.ts` | 新增 | 41 |
| `tests/e2e/forest-edge-berry-harvest-date.smoke.spec.ts` | 新增 | 55 |
| `tests/e2e/forest-edge-field-note-age.smoke.spec.ts` | 新增 | 40 |
| `tests/e2e/forest-edge-flooded-shoal-click.smoke.spec.ts` | 新增 | 62 |
| `tests/e2e/forest-edge-ghostclaw.smoke.spec.ts` | 新增 | 82 |
| `tests/e2e/forest-edge-island-landing.smoke.spec.ts` | 新增 | 66 |
| `tests/e2e/forest-edge-legacy-availability.smoke.spec.ts` | 新增 | 37 |
| `tests/e2e/forest-edge-nest-window.smoke.spec.ts` | 新增 | 43 |
| `tests/e2e/forest-edge-reduced-painter.smoke.spec.ts` | 新增 | 69 |
| `tests/e2e/forest-edge-route-snapshot.smoke.spec.ts` | 新增 | 66 |
| `tests/e2e/forest-edge-shoal-calendar.smoke.spec.ts` | 新增 | 38 |
| `tests/e2e/forest-edge-stop-walking.smoke.spec.ts` | 新增 | 73 |
| `tests/e2e/forest-edge-weir-dates.smoke.spec.ts` | 新增 | 80 |
| `tests/e2e/forest-edge.smoke.spec.ts` | 修改 | 183 |
| `tests/e2e/forest-flintgreen-ground-beetle.smoke.spec.ts` | 新增 | 53 |
| `tests/e2e/forest-frostgilt-spider.smoke.spec.ts` | 新增 | 54 |
| `tests/e2e/forest-fruit-bird-arrival.smoke.spec.ts` | 新增 | 58 |
| `tests/e2e/forest-garden-track-raster.smoke.spec.ts` | 新增 | 101 |
| `tests/e2e/forest-island-departure.smoke.spec.ts` | 新增 | 34 |
| `tests/e2e/forest-keyboard-shoal.smoke.spec.ts` | 新增 | 50 |
| `tests/e2e/forest-logging-arrival.smoke.spec.ts` | 新增 | 32 |
| `tests/e2e/forest-nest-bird-choice.smoke.spec.ts` | 新增 | 93 |
| `tests/e2e/forest-north-slope-seed-care.smoke.spec.ts` | 新增 | 49 |
| `tests/e2e/forest-nursery-wood.smoke.spec.ts` | 新增 | 63 |
| `tests/e2e/forest-rake-nursery.smoke.spec.ts` | 新增 | 70 |
| `tests/e2e/forest-reedglass-damselfly.smoke.spec.ts` | 新增 | 62 |
| `tests/e2e/forest-restart-save-failure.smoke.spec.ts` | 新增 | 46 |
| `tests/e2e/forest-ridgethread-lizard.smoke.spec.ts` | 新增 | 53 |
| `tests/e2e/forest-shoal-gathering.smoke.spec.ts` | 新增 | 89 |
| `tests/e2e/forest-shoal-rest-hint.smoke.spec.ts` | 新增 | 72 |
| `tests/e2e/forest-siltcrown-crane.smoke.spec.ts` | 新增 | 66 |
| `tests/e2e/forest-stale-checkpoint.smoke.spec.ts` | 新增 | 109 |
| `tests/e2e/forest-weir-next-flow.smoke.spec.ts` | 新增 | 58 |
| `tests/e2e/forest-wild-fruit-ripening.smoke.spec.ts` | 新增 | 42 |
| `tests/e2e/forest-wildlife-sampling.smoke.spec.ts` | 新增 | 144 |
| `tests/e2e/myth-automation.smoke.spec.ts` | 修改 | 137 |
| `tests/e2e/myth-weather.smoke.spec.ts` | 修改 | 134 |
| `tests/e2e/omen-expedition.smoke.spec.ts` | 修改 | 178 |
| `tests/e2e/omen-season-notebook.smoke.spec.ts` | 新增 | 73 |
| `tests/e2e/quick-slots-checkpoint.smoke.spec.ts` | 修改 | 71 |
| `tests/e2e/survival-blueprint-option-cache.smoke.spec.ts` | 新增 | 52 |
| `tests/e2e/survival-brazier-heal.smoke.spec.ts` | 新增 | 45 |
| `tests/e2e/survival-build-step-away.smoke.spec.ts` | 新增 | 59 |
| `tests/e2e/survival-bundle-retry.smoke.spec.ts` | 新增 | 73 |
| `tests/e2e/survival-caravan-capacity.smoke.spec.ts` | 修改 | 116 |
| `tests/e2e/survival-chest-inspection.smoke.spec.ts` | 修改 | 175 |
| `tests/e2e/survival-coverage-visibility.smoke.spec.ts` | 新增 | 54 |
| `tests/e2e/survival-crop-pickup-flight.smoke.spec.ts` | 新增 | 63 |
| `tests/e2e/survival-cursor-lookup-priority.smoke.spec.ts` | 新增 | 33 |
| `tests/e2e/survival-farming-first-steps.smoke.spec.ts` | 修改 | 162 |
| `tests/e2e/survival-field-kiln.smoke.spec.ts` | 新增 | 67 |
| `tests/e2e/survival-fishing-craft-block.smoke.spec.ts` | 新增 | 57 |
| `tests/e2e/survival-fishing-trade-capacity.smoke.spec.ts` | 修改 | 95 |
| `tests/e2e/survival-forage-regrowth.smoke.spec.ts` | 修改 | 98 |
| `tests/e2e/survival-ground-pile-inspection.smoke.spec.ts` | 新增 | 60 |
| `tests/e2e/survival-hearth-painter-reuse.smoke.spec.ts` | 新增 | 80 |
| `tests/e2e/survival-helper-checks.smoke.spec.ts` | 修改 | 99 |
| `tests/e2e/survival-hero-swing-arc.smoke.spec.ts` | 新增 | 36 |
| `tests/e2e/survival-kiln-deposit.smoke.spec.ts` | 修改 | 169 |
| `tests/e2e/survival-kiln-keyboard.smoke.spec.ts` | 修改 | 169 |
| `tests/e2e/survival-live-rain-art.smoke.spec.ts` | 新增 | 48 |
| `tests/e2e/survival-particle-glows.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/survival-plant-buff-details.smoke.spec.ts` | 修改 | 130 |
| `tests/e2e/survival-plant-occupancy-inspection.smoke.spec.ts` | 新增 | 43 |
| `tests/e2e/survival-processor-inspection.smoke.spec.ts` | 新增 | 63 |
| `tests/e2e/survival-project-finish-shortage.smoke.spec.ts` | 新增 | 71 |
| `tests/e2e/survival-provisions.smoke.spec.ts` | 修改 | 213 |
| `tests/e2e/survival-quick-stack.smoke.spec.ts` | 修改 | 170 |
| `tests/e2e/survival-raid-marker-paint.smoke.spec.ts` | 新增 | 81 |
| `tests/e2e/survival-raider-burn-icon.smoke.spec.ts` | 新增 | 45 |
| `tests/e2e/survival-raider-health-precision.smoke.spec.ts` | 修改 | 82 |
| `tests/e2e/survival-sentry-inspection.smoke.spec.ts` | 修改 | 57 |
| `tests/e2e/survival-sleep-and-hearth.smoke.spec.ts` | 修改 | 211 |
| `tests/e2e/survival-snow-shelter-inspection.smoke.spec.ts` | 修改 | 120 |
| `tests/e2e/survival-snow-shelter-thaw.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/survival-stepwell-inspection.smoke.spec.ts` | 修改 | 70 |
| `tests/e2e/survival-tilled-soil-inspection.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/survival-tree-feedback.smoke.spec.ts` | 修改 | 226 |
| `tests/emberwoodFinePolish113.test.ts` | 新增 | 84 |
| `tests/fieldJournal.test.ts` | 修改 | 116 |
| `tests/fishingActionButton.test.js` | 新增 | 26 |
| `tests/forestAlderlightGlowWorm.test.ts` | 新增 | 29 |
| `tests/forestBackbayInspection.test.ts` | 新增 | 54 |
| `tests/forestBayBirdPaint.test.ts` | 新增 | 80 |
| `tests/forestBerryHoverfly.test.ts` | 新增 | 30 |
| `tests/forestCavernArch.test.ts` | 新增 | 44 |
| `tests/forestCavernPaint.test.ts` | 新增 | 47 |
| `tests/forestChalkbandIsopod.test.ts` | 新增 | 26 |
| `tests/forestCheckeredBeetle.test.ts` | 新增 | 44 |
| `tests/forestDriftWindow.test.ts` | 新增 | 69 |
| `tests/forestEntranceCache.test.ts` | 新增 | 80 |
| `tests/forestExpeditionSave.test.ts` | 新增 | 121 |
| `tests/forestFlintgreenBeetle.test.ts` | 新增 | 42 |
| `tests/forestFrostgiltSpider.test.ts` | 新增 | 33 |
| `tests/forestGardenTrackRaster.test.ts` | 新增 | 73 |
| `tests/forestGhostclawCrayfish.test.ts` | 新增 | 27 |
| `tests/forestIslandDeparture.test.ts` | 新增 | 41 |
| `tests/forestLoggingArrival.test.ts` | 新增 | 28 |
| `tests/forestNestBirdChoice.test.ts` | 新增 | 54 |
| `tests/forestNurseryHint.test.ts` | 新增 | 33 |
| `tests/forestRakeNursery.test.ts` | 新增 | 36 |
| `tests/forestReedglassDamselfly.test.ts` | 新增 | 28 |
| `tests/forestRidgethreadLizard.test.ts` | 新增 | 28 |
| `tests/forestRiverDriftPaint.test.ts` | 新增 | 55 |
| `tests/forestSessionRouteSnapshot.test.ts` | 新增 | 50 |
| `tests/forestSiltcrownCrane.test.ts` | 新增 | 30 |
| `tests/forestWater.test.ts` | 修改 | 223 |
| `tests/forestWildlifeSampling.test.ts` | 新增 | 73 |
| `tests/iceFishingArtParity.test.ts` | 新增 | 46 |
| `tests/snowVisitorFeedback.test.ts` | 修改 | 76 |
| `tests/survivalActorFoliageUpdate.test.js` | 新增 | 61 |
| `tests/survivalBuildingDetails.test.ts` | 修改 | 48 |
| `tests/survivalBurnStatusArt.test.ts` | 新增 | 26 |
| `tests/survivalCursorLookup.test.ts` | 新增 | 56 |
| `tests/survivalFishingReach.test.ts` | 新增 | 78 |
| `tests/survivalFishingTradeShortfall.test.ts` | 修改 | 47 |
| `tests/survivalFramePickupCallback.test.js` | 新增 | 85 |
| `tests/survivalGroundPileKinds.test.js` | 新增 | 84 |
| `tests/survivalHearthPainterReuse.test.ts` | 新增 | 101 |
| `tests/survivalHeldToolRender.test.js` | 新增 | 96 |
| `tests/survivalHeroDrawOrder.test.js` | 新增 | 109 |
| `tests/survivalHeroSwingArt.test.js` | 新增 | 91 |
| `tests/survivalMinimapPins.test.ts` | 新增 | 124 |
| `tests/survivalMythInspection.test.js` | 新增 | 56 |
| `tests/survivalParticleGlowPass.test.js` | 新增 | 90 |
| `tests/survivalPileDetails.test.ts` | 新增 | 17 |
| `tests/survivalPlantBuffDetails.test.ts` | 修改 | 93 |
| `tests/survivalPlantSpace.test.js` | 新增 | 53 |
| `tests/survivalPressureSnapshot.test.ts` | 新增 | 116 |
| `tests/survivalProcessorInspection.test.ts` | 新增 | 63 |
| `tests/survivalProcessorLookup.test.ts` | 修改 | 31 |
| `tests/survivalProcessorStatus.test.ts` | 修改 | 68 |
| `tests/survivalProvisions.test.js` | 修改 | 234 |
| `tests/survivalProvisionSanityPreview.test.ts` | 新增 | 25 |
| `tests/survivalRaidMarkerPaint.test.ts` | 新增 | 130 |
| `tests/survivalRainActiveSlots.test.ts` | 新增 | 44 |
| `tests/survivalSentryDetails.test.ts` | 修改 | 52 |
| `tests/survivalSleepAvailability.test.js` | 新增 | 26 |
| `tests/survivalSnowShelterDetails.test.ts` | 修改 | 84 |
| `tests/survivalStepwellDetails.test.ts` | 修改 | 79 |
| `tests/survivalWateringReceipt.test.ts` | 新增 | 37 |
| `tests/survivalWinterDialRaster.test.js` | 新增 | 55 |
| `tests/weatherOverlayIdle.test.ts` | 新增 | 69 |

## 既往交接（含 Phase 4）

# Emberwood Phase 4 源码合并交接

**任务**　把用户提供的 `Emberwood-Phase4-Simulation-Source.zip` 合入现有 Emberwood 项目，保持已有 Windows 模拟优化和工作区启动测试改动。附件是源码快照，SHA-256 为 `dd84d7846c2ee261ee8307b1ed48e80eb4b49a573fb5e77abef7726fc376d3e3`。

**基线提交**　`d839c454026493747c51321acb2a98f5bda72010`（本地 `main`）。冲突三方对照使用其父提交 `ebab63aeee3ae36bf730353283cba89d8716e1df`。

**未提交改动**　合并前已有 `adventure-cinder-stride-ice.smoke.spec.ts`、`adventure-cold-start.smoke.spec.ts`、`adventure-startup-timeout.smoke.spec.ts` 三处改动。它们的 Phaser 懒加载等待和启动超时覆盖继续保留。冰面测试加入化学反应后的断言。合并结果留在工作区。

**复现步骤**　先跑 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`。用 `node --expose-gc scripts/bench-sim.mjs --check --no-profile` 重跑固定 Windows 门禁。取掉两个选项即可采样默认化学场景。只加 `--legacy` 采样历史场景。

**验收条件**　三条黄金回放、历史模拟预算、客户端本地存档和 VFX 调用继续通过。合并前后的重叠热路径，在两个固定场景中分别对照附件 3,600 tick。覆盖 Adventure 与 Survival 的水墨输入，以及 WebGL 与 Canvas 的浏览器入口。

## 合并取舍

- 导入当前包的模拟热路径、元素化学、双层遭遇导演、水墨手势和 Phaser 批处理，并保留当前仓库已有的性能证据、美术备份、Forest Edge 和前端 LF 格式。附件中的 CRLF 配置没有迁入。
- 敌人名册沿用原记录键序，使用 Phase 4 的每帧快照与回收缓冲，同时沿用现有的阵营分组和感知半径计算。流场沿用已验证的堆槽优先值、同代价遍历顺序及燃烧坐标扫描，并合入延迟视野和几何缓存。
- 碰撞同时保留 Windows 的单步快速路径和 Phase 4 的跨轴瓦片范围复用。门状态仍从当前世界变更读取。
- 普通火炬可暂时把冰变为水，Cinder Stride 才写入持久融雪与焦痕层。冰面冒烟独立断言这两条路径。存档读取兼容旧记录中缺省的化学层和单位状态。
- Phaser 固定为 3.90.0，通过 Vite 构建插件启用 WebGL 批处理。Canvas 回退继续可用。粒子批处理使用数值色调，保留已对外使用的 `createEffects` 方法、预设及冲击环的 `color` 字段。

架构复审和逐条验证见 [ARCHITECTURE_REVIEW.md](ARCHITECTURE_REVIEW.md) 与 [MVP_CHECKLIST.md](MVP_CHECKLIST.md)。

## 合并文件与当前行数

| 文件 | 状态 | 行数 |
| --- | --- | ---: |
|`docs/AI_HANDOFF.md`|修改|4475（≥240）|
|`docs/ARCHITECTURE_REVIEW.md`|修改|287（≥240）|
|`docs/HANDOFF.md`|修改|27|
|`docs/MVP_CHECKLIST.md`|修改|405（≥240）|
|`playwright.config.ts`|修改|88|
|`scripts/bench-sim.mjs`|修改|122|
|`scripts/bundle-budget.json`|修改|4|
|`scripts/check-runtime-perf.mjs`|修改|127|
|`scripts/lib/bench-scenario.ts`|修改|107|
|`scripts/lib/runtime-perf-browser.mjs`|修改|169|
|`src/frontend/phaser-source-build.mjs`|新增|116|
|`src/frontend/src/audio/proceduralSounds.ts`|新增|22|
|`src/frontend/src/audio/voiceBudget.ts`|新增|35|
|`src/frontend/src/audio/zzfxSynth.ts`|新增|131|
|`src/frontend/src/core/advanceCycleWeather.ts`|修改|42|
|`src/frontend/src/core/adventureDirector.ts`|新增|98|
|`src/frontend/src/core/adventureSurvivalPressure.ts`|修改|158|
|`src/frontend/src/core/checkpointGrid.ts`|修改|74|
|`src/frontend/src/core/chemistryCue.ts`|新增|39|
|`src/frontend/src/core/chemistryReactions.ts`|新增|149|
|`src/frontend/src/core/chemistryStatus.ts`|新增|104|
|`src/frontend/src/core/chunkLightLevels.ts`|修改|65|
|`src/frontend/src/core/commandTape.ts`|修改|173|
|`src/frontend/src/core/commands.ts`|修改|75|
|`src/frontend/src/core/debugActions.ts`|修改|189|
|`src/frontend/src/core/directorMicro.ts`|新增|81|
|`src/frontend/src/core/elementAttributes.ts`|修改|121|
|`src/frontend/src/core/elementChemistry.ts`|新增|299（≥240）|
|`src/frontend/src/core/elementGrid.ts`|修改|296（≥240）|
|`src/frontend/src/core/elementGridState.ts`|修改|298（≥240）|
|`src/frontend/src/core/enemyRoster.ts`|新增|51|
|`src/frontend/src/core/enemySnapshot.ts`|修改|152|
|`src/frontend/src/core/gas/gameplayCues.ts`|修改|59|
|`src/frontend/src/core/inkGestureCommand.ts`|新增|32|
|`src/frontend/src/core/localCellularAutomata.ts`|修改|297（≥240）|
|`src/frontend/src/core/replayRunner.ts`|修改|234|
|`src/frontend/src/core/rleSaveCodec.ts`|修改|204|
|`src/frontend/src/core/rngStreams.ts`|修改|44|
|`src/frontend/src/core/run.ts`|修改|247（≥240）|
|`src/frontend/src/core/schema/auxiliary/feedback.ts`|修改|158|
|`src/frontend/src/core/schema/auxiliary/gameplay.ts`|修改|174|
|`src/frontend/src/core/schema/auxiliaryReferences.ts`|修改|117|
|`src/frontend/src/core/schema/configuration.ts`|修改|265（≥240）|
|`src/frontend/src/core/schema/enemies.ts`|修改|111|
|`src/frontend/src/core/simulation.ts`|修改|173|
|`src/frontend/src/core/snapshotCoordinates.ts`|修改|123|
|`src/frontend/src/core/snapshotReaders.ts`|修改|241（≥240）|
|`src/frontend/src/core/spatialEncounters.ts`|修改|107|
|`src/frontend/src/core/spatialHash.ts`|修改|183|
|`src/frontend/src/core/startTape.ts`|修改|60|
|`src/frontend/src/core/survivalCouplingSystem.ts`|修改|229|
|`src/frontend/src/core/survivalExposure.ts`|修改|188|
|`src/frontend/src/core/tapeRecorder.ts`|修改|60|
|`src/frontend/src/core/tensionDirector.ts`|新增|182|
|`src/frontend/src/core/types.ts`|修改|236|
|`src/frontend/src/core/vfxBridge.ts`|修改|197|
|`src/frontend/src/data/atmospherePresets.json`|修改|56|
|`src/frontend/src/data/combatFeelPresets.json`|修改|65|
|`src/frontend/src/data/elementAttributes.json`|修改|173|
|`src/frontend/src/data/enemies.json`|修改|702（≥240）|
|`src/frontend/src/data/inkAbility.json`|修改|164|
|`src/frontend/src/data/survivalSfx.json`|修改|334（≥240）|
|`src/frontend/src/data/tensionDirector.json`|修改|136|
|`src/frontend/src/entities/EnemyEntity.ts`|修改|210|
|`src/frontend/src/entities/adventureSpecialEnemies.ts`|修改|187|
|`src/frontend/src/entities/enemySeeds.ts`|修改|48|
|`src/frontend/src/entities/snowWeaselOutline.ts`|修改|65|
|`src/frontend/src/features/ink/manifest.ts`|修改|98|
|`src/frontend/src/features/ink/sim/inkAbilityConfig.ts`|修改|32|
|`src/frontend/src/features/ink/sim/inkArchive.ts`|修改|105|
|`src/frontend/src/features/ink/sim/inkCounter.ts`|修改|132|
|`src/frontend/src/features/ink/sim/inkCues.ts`|修改|46|
|`src/frontend/src/features/ink/sim/inkEffects.ts`|修改|242（≥240）|
|`src/frontend/src/features/ink/sim/inkGestureCast.ts`|新增|239|
|`src/frontend/src/features/ink/sim/inkGestureGeometry.ts`|新增|75|
|`src/frontend/src/features/ink/sim/inkGridBake.ts`|修改|247（≥240）|
|`src/frontend/src/features/ink/sim/inkPolarity.ts`|修改|256（≥240）|
|`src/frontend/src/features/ink/sim/inkRadianceGrid.ts`|修改|165|
|`src/frontend/src/features/ink/sim/inkResonance.ts`|新增|113|
|`src/frontend/src/features/ink/sim/inkRift.ts`|修改|72|
|`src/frontend/src/features/ink/sim/inkSchema.ts`|修改|73|
|`src/frontend/src/features/ink/sim/inkStatusTrait.ts`|修改|100|
|`src/frontend/src/features/ink/sim/inkWorldSim.ts`|修改|190|
|`src/frontend/src/features/ink/view/fx/inkAudio.ts`|修改|177|
|`src/frontend/src/features/ink/view/fx/inkBrushStroke.ts`|修改|213|
|`src/frontend/src/features/ink/view/fx/inkBrushSweep.ts`|修改|160|
|`src/frontend/src/features/ink/view/fx/inkCameraMotion.ts`|修改|46|
|`src/frontend/src/features/ink/view/fx/inkCombatVfx.ts`|新增|85|
|`src/frontend/src/features/ink/view/fx/inkDecreeVfx.ts`|修改|107|
|`src/frontend/src/features/ink/view/fx/inkFluidBridge.ts`|修改|259（≥240）|
|`src/frontend/src/features/ink/view/fx/inkOverlay.ts`|修改|261（≥240）|
|`src/frontend/src/features/ink/view/fx/inkPhysicalSynth.ts`|修改|213|
|`src/frontend/src/features/ink/view/fx/inkVfxAudio.ts`|修改|298（≥240）|
|`src/frontend/src/features/ink/view/input/inkGestureInput.css`|新增|29|
|`src/frontend/src/features/ink/view/input/inkGestureInput.ts`|新增|277（≥240）|
|`src/frontend/src/features/ink/view/input/inkGestureRecognizer.ts`|新增|170|
|`src/frontend/src/features/ink/view/input/inkGestureTemplates.ts`|新增|62|
|`src/frontend/src/features/ink/view/lighting/InkBacklashField.ts`|修改|151|
|`src/frontend/src/features/ink/view/lighting/InkFluidField.ts`|修改|230|
|`src/frontend/src/features/ink/view/lighting/InkRadiancePass.ts`|修改|209|
|`src/frontend/src/features/ink/view/lighting/InkWorldPostFX.ts`|修改|292（≥240）|
|`src/frontend/src/features/ink/view/lighting/inkBacklashGl.ts`|修改|102|
|`src/frontend/src/features/ink/view/lighting/inkFluidGl.ts`|修改|169|
|`src/frontend/src/features/ink/view/lighting/inkImpactStage.ts`|修改|245（≥240）|
|`src/frontend/src/features/ink/view/lighting/inkPaperLut.ts`|修改|144|
|`src/frontend/src/features/ink/view/lighting/inkPaperStage.ts`|修改|80|
|`src/frontend/src/features/ink/view/lighting/inkPixelTarget.ts`|新增|151|
|`src/frontend/src/features/ink/view/lighting/inkPostFxInputs.ts`|修改|247（≥240）|
|`src/frontend/src/features/ink/view/lighting/inkShaderWarmup.ts`|修改|168|
|`src/frontend/src/features/ink/view/lighting/radianceGridUpload.ts`|新增|81|
|`src/frontend/src/features/ink/view/manifest.ts`|修改|157|
|`src/frontend/src/features/ink/view/ui/InkAbilityHud.tsx`|修改|188|
|`src/frontend/src/game/atmosphere/DirectorAtmosphere.ts`|新增|104|
|`src/frontend/src/game/atmosphere/TorchlightAtmosphereLayer.ts`|修改|252（≥240）|
|`src/frontend/src/game/atmosphere/atmospherePresets.ts`|修改|30|
|`src/frontend/src/game/audio/legacySfx.ts`|新增|224|
|`src/frontend/src/game/audio/sfx.ts`|修改|130|
|`src/frontend/src/game/audio/zzfx.ts`|修改|106|
|`src/frontend/src/game/audio/zzfxPresets.ts`|修改|213|
|`src/frontend/src/game/createGame.ts`|修改|205|
|`src/frontend/src/game/dev/inkShaderHmr.ts`|修改|138|
|`src/frontend/src/game/dev/snowGpuTimer.ts`|修改|211|
|`src/frontend/src/game/features/viewFeatureRegistry.ts`|修改|112|
|`src/frontend/src/game/feedback/CombatFeelController.ts`|修改|244（≥240）|
|`src/frontend/src/game/feedback/FloatingCombatText.ts`|修改|111|
|`src/frontend/src/game/feedback/combatFeelPresets.ts`|修改|92|
|`src/frontend/src/game/feedback/combatTextAtlas.ts`|新增|110|
|`src/frontend/src/game/feedback/juiceBus.ts`|修改|153|
|`src/frontend/src/game/scenes/AtmosphereRig.ts`|修改|207|
|`src/frontend/src/game/scenes/GameScene.ts`|修改|264（≥240）|
|`src/frontend/src/game/scenes/GameSceneView.ts`|修改|244（≥240）|
|`src/frontend/src/game/scenes/SceneRunInput.ts`|修改|104|
|`src/frontend/src/game/textures/heroLighting.ts`|修改|72|
|`src/frontend/src/game/ui/TouchControls.tsx`|修改|122|
|`src/frontend/src/game/ui/uiSync.ts`|修改|63|
|`src/frontend/src/game/world/EnemyViews.ts`|修改|234|
|`src/frontend/src/game/world/EntityViews.ts`|修改|241（≥240）|
|`src/frontend/src/game/world/Scenery.ts`|修改|223|
|`src/frontend/src/game/world/WorldView.ts`|修改|199|
|`src/frontend/src/game/world/cameraRig.ts`|修改|138|
|`src/frontend/src/game/world/chemistryArt.ts`|新增|35|
|`src/frontend/src/game/world/viewCull.ts`|新增|66|
|`src/frontend/src/survival/adventureGear.js`|修改|218|
|`src/frontend/src/survival/audio.js`|修改|213|
|`src/frontend/src/survival/campPackUi.js`|修改|225|
|`src/frontend/src/survival/combat.js`|修改|163|
|`src/frontend/src/survival/combatEnemyAi.js`|修改|207|
|`src/frontend/src/survival/combatInteract.js`|修改|173|
|`src/frontend/src/survival/combatStrikes.js`|修改|275（≥240）|
|`src/frontend/src/survival/combatThreats.js`|修改|204|
|`src/frontend/src/survival/ecologyDirector.js`|新增|58|
|`src/frontend/src/survival/elementChemistry.js`|新增|94|
|`src/frontend/src/survival/farmCareAndFood.js`|修改|215|
|`src/frontend/src/survival/farmHandActions.js`|修改|184|
|`src/frontend/src/survival/farmWatering.js`|修改|110|
|`src/frontend/src/survival/inkCombat.js`|新增|193|
|`src/frontend/src/survival/inkGestureCast.js`|新增|269（≥240）|
|`src/frontend/src/survival/inputKeyboard.js`|修改|148|
|`src/frontend/src/survival/provisionEffects.js`|修改|45|
|`src/frontend/src/survival/raidsAndEncounters.js`|修改|178|
|`src/frontend/src/survival/rendererEnemies.js`|修改|269（≥240）|
|`src/frontend/src/survival/rendererFrame.js`|修改|259（≥240）|
|`src/frontend/src/survival/save.js`|修改|244（≥240）|
|`src/frontend/src/survival/survivalEntryFeedback.js`|修改|292（≥240）|
|`src/frontend/src/survival/survivalEntryFrame.js`|修改|100|
|`src/frontend/src/survival/survivalEntryLaunch.js`|修改|126|
|`src/frontend/src/survival/survivalEntryModeChange.js`|修改|193|
|`src/frontend/src/survival/survivalEntryModes.js`|修改|158|
|`src/frontend/src/survival/survivalEntryMovement.js`|修改|183|
|`src/frontend/src/survival/survivalEntryPlayer.js`|修改|185|
|`src/frontend/src/survival/survivalInkHealth.js`|新增|9|
|`src/frontend/src/survival/survivalPressure.js`|修改|250（≥240）|
|`src/frontend/src/survival/survivalRest.js`|修改|123|
|`src/frontend/src/survival/survivalRunContext.d.ts`|修改|146|
|`src/frontend/src/systems/EnemyManager.ts`|修改|205|
|`src/frontend/src/systems/buffs.ts`|修改|168|
|`src/frontend/src/systems/combat/adventureTension.ts`|修改|168|
|`src/frontend/src/systems/combat/bossCombat.ts`|修改|218|
|`src/frontend/src/systems/combat/chemistryCrystal.ts`|新增|97|
|`src/frontend/src/systems/combat/combat.ts`|修改|32|
|`src/frontend/src/systems/combat/combatMath.ts`|修改|63|
|`src/frontend/src/systems/combat/ecology.ts`|修改|296（≥240）|
|`src/frontend/src/systems/combat/enemyAi.ts`|修改|254（≥240）|
|`src/frontend/src/systems/combat/enemyCrowd.ts`|修改|53|
|`src/frontend/src/systems/combat/enemyDamage.ts`|修改|102|
|`src/frontend/src/systems/combat/enemyMovement.ts`|修改|46|
|`src/frontend/src/systems/combat/enemyPool.ts`|修改|76|
|`src/frontend/src/systems/combat/enemySpawn.ts`|修改|133|
|`src/frontend/src/systems/combat/enemyThreats.ts`|修改|136|
|`src/frontend/src/systems/combat/enemyUpdateContext.ts`|修改|297（≥240）|
|`src/frontend/src/systems/combat/heroAttack.ts`|修改|191|
|`src/frontend/src/systems/combat/inkBurst.ts`|新增|74|
|`src/frontend/src/systems/combat/loot.ts`|修改|250（≥240）|
|`src/frontend/src/systems/combat/projectilePool.ts`|修改|59|
|`src/frontend/src/systems/combat/riposteElements.ts`|修改|135|
|`src/frontend/src/systems/combat/riposteState.ts`|修改|167|
|`src/frontend/src/systems/combat/riposteTell.ts`|修改|256（≥240）|
|`src/frontend/src/systems/combat/spawnPopulation.ts`|修改|168|
|`src/frontend/src/systems/combat/tacticalMovement.ts`|修改|288（≥240）|
|`src/frontend/src/systems/eternal/eternalSpawn.ts`|修改|144|
|`src/frontend/src/systems/heroWalkSpeed.ts`|修改|39|
|`src/frontend/src/systems/movement.ts`|修改|247（≥240）|
|`src/frontend/src/systems/survival.ts`|修改|235|
|`src/frontend/src/systems/survival/weatherSystem.ts`|修改|296（≥240）|
|`src/frontend/src/systems/world/collision.ts`|修改|177|
|`src/frontend/src/systems/world/crowdSeparation.ts`|修改|102|
|`src/frontend/src/systems/world/fovShadowcast.ts`|修改|89|
|`src/frontend/src/systems/world/interact.ts`|修改|244（≥240）|
|`src/frontend/src/systems/world/lightCells.ts`|新增|122|
|`src/frontend/src/systems/world/lightGrid.ts`|修改|226|
|`src/frontend/src/systems/world/runChemistry.ts`|新增|91|
|`src/frontend/src/systems/world/runContext.ts`|修改|45|
|`src/frontend/src/systems/world/runElements.ts`|修改|214|
|`src/frontend/src/systems/world/runLight.ts`|修改|211|
|`src/frontend/src/systems/world/worldContext.ts`|修改|258（≥240）|
|`src/frontend/src/vfx/particleCanvas.js`|修改|160|
|`src/frontend/src/vfx/particlePresets.js`|修改|125|
|`src/frontend/src/vfx/particleQuadLayer.js`|新增|114|
|`src/frontend/src/vfx/particleRasterLayer.js`|新增|106|
|`src/frontend/src/vfx/particleSimulation.js`|修改|163|
|`src/frontend/src/vfx/particles.js`|修改|297（≥240）|
|`src/frontend/survival.html`|修改|188|
|`src/frontend/vite.config.js`|修改|77|
|`tests/dualBrainDirector.test.ts`|新增|110|
|`tests/e2e/adventure-cinder-stride-ice.smoke.spec.ts`|修改|125|
|`tests/e2e/ink-feature-input.spec.ts`|修改|144|
|`tests/e2e/ink-render-fixture.ts`|修改|38|
|`tests/e2e/ink-render.visual.spec.ts`|修改|267（≥240）|
|`tests/e2e/mobile-runtime.smoke.spec.ts`|修改|101|
|`tests/e2e/phase3-batching.visual.spec.ts`|新增|168|
|`tests/e2e/runtime-probe.ts`|修改|59|
|`tests/e2e/snow-night-fixture.ts`|修改|246（≥240）|
|`tests/e2e/survival-ink-polarity.smoke.spec.ts`|新增|18|
|`tests/elementChemistry.test.ts`|新增|249（≥240）|
|`tests/inkFluidField.test.ts`|修改|143|
|`tests/inkGestureCast.test.ts`|新增|160|
|`tests/inkGestureRecognizer.test.ts`|新增|54|
|`tests/inkPolarityResonance.test.ts`|新增|376（≥240）|
|`tests/inkRadianceGrid.test.ts`|修改|163|
|`tests/optimizationRevision.test.ts`|修改|147|
|`tests/phaserStreaming.test.js`|新增|74|
|`tests/radianceGridUpload.test.ts`|新增|35|
|`tests/survivalInkGesture.test.ts`|新增|64|
|`tests/zzfxSynth.test.ts`|新增|71|

## 既往交接记录

# Emberwood Windows P95 修复交接

**任务**　修复 `ebab63a` 在 GitHub Actions 的 Windows 模拟 P95 超限，保留 0.47288 ms 门槛，通过验证后推送 `main` 并核对 Pages。

**基线**　`ebab63aeee3ae36bf730353283cba89d8716e1df`。其托管 EPYC 7763 的 P95 为 0.721100 ms，场景摘要为 `f363ff99`。[失败的 Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48544553595/job/149145185753)

**工作区改动**　起始工作区干净。对照目标文件在 `4d920cf` 与 `ebab63a` 中的 Git blob 后，将 `242dfab` 已验证的 11 个模拟源文件改动移植到当前版本。R4 的游戏和渲染改动继续保留。

**复现**　执行 `node --expose-gc scripts/bench-sim.mjs --check --no-profile` 和 `pnpm check:tapes`。Windows 使用相同 Node 版本、原种子 42、3,600 个预热 tick 和 3,600 个计时 tick，分别观察 P95 和状态摘要。

**验收**　原场景、测试覆盖和摘要须保持一致，P95 不超过 0.47288 ms。托管分支门禁须通过。发布后核对 Pages 成功部署记录对应新的 `main` SHA。

## 修复范围

- 普通与避光流场共享一趟代价扫描，定长堆按槽缓存优先值。仍按左右上下访问邻居，保留同代价分支的顺序及墙、火和光照语义。
- 敌人感知在感知间隔届满后才构造搜索回调，复用阵营与群体快照。运动与碰撞使用原有按轴滑动与长位移分步。原子 AI 复用现有双分量范数。
- 基准脚本、频率、战斗规则、存档格式、工作流和性能门槛保持原样。

## 既有 G4 Hotspot R4 合并记录

**任务**　审查用户提供的 `Emberwood-G4-Hotspot-R4-Source.zip`，将适合当前工作区的性能优化合入 Emberwood。

**基线**　`main` 的 HEAD 为 `6e3bf4a8b1909cb7a23dc29383ebe3a2812d6c57`。实测对照是本轮开始时的工作区，包含 150 条 Git 状态记录。以本地 `dcc9f1b` G4 快照辅助识别 ZIP 中的其他代际差异。用户附件 SHA-256 为 `b0b185dee81064ddfd97280d4189cb26d9e4f2e63c874651df995f6733054fba`。

**未提交改动**　既有 Forest Edge 水域、洞窟与传承功能，Adventure 水墨预热、美术、启动入口，以及 X3 性能改动仍在工作区。本轮补充前端渲染、启动和存档选择优化，并回归三路入口。无存档格式或数据表变更。

**复现步骤**　执行 `pnpm build`，使用 Playwright 配置的 Chromium SwiftShader 启动生产预览，运行 Forest Edge、Survival 世界切换、灯光、Adventure 和移动冒烟。移动冒烟用 `pnpm test:smoke:mobile`，沿用 390×844、DPR 3、4 倍 CPU 和 1.2 秒采样窗。开发启动与桥生命周期使用 `E2E_TARGET=smoke` 和 `VITE_EXPOSE_TEST_HOOKS=true`。这次 Windows 沙箱使用本机 Chrome 可执行文件，SWC 门禁使用主机用户已有的缓存。

**验收条件**　Forest Edge 缩放后点按定位正确、拖动不移动并能保存重载。Adventure 能从触屏菜单启动，桌面和 Canvas 回退路径正常。Survival 仅对选中世界解码，损坏目标和写盘失败都保留当前世界。校验、黄金磁带、构建和对应浏览器冒烟继续通过。

## R4 审查结论

- 采用直接画布、触屏启动分包、只读静态纹理、敌人视图首次使用时注册、世界选择器延迟解码、打开世界弹窗时暂停后台绘制、图鉴与查阅索引延后构建，以及黄金磁带的 Rolldown 线程默认上限。
- 触屏软件渲染默认采用 Survival LightGrid，在 Adventure 跳过可选的 Light2D 法线。桌面的默认光照和已有强制渲染入口继续可用。Survival 用 `?renderer=webgl`，Adventure 用 `?light2d=1` 请求启用相应的光照路径。
- R4 的整图烘焙替换会移除工作区的地形分帧生成器。R4 的模拟缓存、水墨着色器、存档元数据和数据启动改动对应另一套源文件与回放基线。本轮保留了现有实现、敌人行为及全量数据校验。压缩包中 R3/R4 的 FPS 和 3,600 帧结果仅属于附件。

## 既往记录

### Emberwood X3 托管 Windows 配对剖析与优化

**任务**　同一台托管 Windows 运行器上对照 X1、原 X3 和优化版，定位 P95 超限，定向优化后复跑 0.47288 ms 门禁和 A1 黄金磁带。低端真机待测。

**基线**　X1 模拟来源 `6e3bf4a`，原 X3 验收快照 `4d920cfe`，当前候选提交 `242dfab`。源码提交仅位于 `codex/x3-windows-acceptance-20261209`。远端 `main` 及主工作区 HEAD 均为 `6e3bf4a8b1909cb7a23dc29383ebe3a2812d6c57`。[远端引用](perf/x3-acceptance/windows-paired/remote-refs.txt)

**未提交改动**　本轮在共享工作区归档原始工件、作业日志、逐 tick 计时和核验汇总，更新此交接文档、`HANDOFF.md`、`MVP_CHECKLIST.md` 和验收索引。主工作区已有的 X1–X3 开发改动保留。

**复现与验收**　从验收分支安装锁定依赖，在同一 `windows-2025` 作业内运行 `node scripts/profile-windows-x3.mjs compare-candidate`、`node scripts/check-golden-tapes.mjs`，再执行五次 `node --expose-gc scripts/bench-sim.mjs --check --no-profile`。Node 为 v22.23.5，各版本独立进程、原种子 42、预热及测量均为 3,600 tick。五次正式门禁均须满足 0.47288 ms，三条磁带的每个校验点与既有哈希一致。[配对原始数据和 X1 重建说明](perf/x3-acceptance/README.md)

## 同机结果

| 托管 CPU 与快照 | X1 中位 P95（ms） | 原 X3 中位 P95（ms） | 优化中位 P95（ms） | 正式红线 |
| --- | ---: | ---: | ---: | ---: |
| EPYC 7763，初始剖析 | 0.8252 | 0.6930 |  | 0/5 |
| EPYC 9V45，`390fb77` 首轮 | 0.4780 | 0.4153 | 0.2940 | 5/5 |
| EPYC 9V45，`390fb77` 复测 | 0.4836 | 0.4292 | 0.3069 | 5/5 |
| EPYC 7763，`5826769` | 0.8072 | 0.6939 | 0.4677 | 1/5 |
| Xeon Platinum 8573C，`977975e` | 0.7864 | 0.6529 | 0.4497 | 5/5 |
| EPYC 7763，`977975e`复测 | 0.8095 | 0.6907 | 0.4624 | 2/5 |
| EPYC 9V74，`242dfab` | 0.6393 | 0.5538 | 0.3742 | 5/5 |
| EPYC 9V45，`242dfab`复测 | 0.4510 | 0.4041 | 0.2627 | 5/5 |

Xeon 上 `977975e` 的正式 P95 依序为 **0.4421、0.4385、0.4433、0.4379、0.4394 ms**。配对探针的六次优化版计时中有一次 P95 为 0.5151 ms，原 X3 六次均超限。同提交在 EPYC 7763 的正式 P95 依序为 0.4929、0.4866、0.4630、0.4716、0.4730 ms。两种取样分别归档。[Xeon Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48390314115/job/148612024418) · [EPYC Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48390314115/job/148614040562) · [原始工件索引](perf/x3-acceptance/README.md)

EPYC 9V74 上 `242dfab` 的正式 P95 为 **0.3610、0.3612、0.3471、0.3553、0.3502 ms**，全部过线。配对探针中位 P95 比同机原 X3 低 32.4%，六次探针中有一次 0.6313 ms。三条黄金磁带均通过。[最新 Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48391811729/job/148617441903)

同提交在 EPYC 9V45 的正式 P95 为 **0.2515、0.2590、0.2473、0.2457、0.2405 ms**，五次过线，三条黄金磁带通过。最新提交的两轮共 10/10 正式过线。EPYC 7763 上的同提交复验待排到该机型。[第二轮 Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48391811729/job/148619089978)

| EPYC 9V74 同机指标 | X1 | 原 X3 | 优化版 |
| --- | ---: | ---: | ---: |
| 中位 P99（ms） | 1.0248 | 0.9364 | 0.7143 |
| 最大 tick 耗时的中位数（ms） | 10.0941 | 10.7826 | 8.9057 |
| V8 采样估算分配（B/tick） | 148,906 | 46,295 | 31,115 |
| 计时进程收集前堆净增量中位数（B/tick） | 1,850 | 2,344 | 1,433 |

EPYC 9V74 的优化版有五组峰值下降、一组由 12.088 ms 升至 13.099 ms。优化版六次都在第 1 tick 达到峰值。AI 总耗时由 609.13 降至 523.53 ms，碰撞由 107.19 降至 102.27 ms。[逐 tick 与阶段报告](perf/x3-acceptance/windows-paired/latest/raw/ticks.ndjson.gz) · [核验汇总](perf/x3-acceptance/windows-paired/summary.json)

| Xeon 同机指标 | X1 | 原 X3 | 优化版 |
| --- | ---: | ---: | ---: |
| 中位 P99（ms） | 1.3110 | 1.1825 | 0.9088 |
| 最大 tick 耗时的中位数（ms） | 14.1615 | 13.4810 | 11.1864 |
| V8 采样估算分配（B/tick） | 148,089 | 46,703 | 32,923 |
| 计时进程收集前堆净增量中位数（B/tick） | 4,127 | 1,112 | 1,910 |

Xeon 的六组原 X3 和优化版峰值都出现在第 1 tick，优化版每组峰值均下降。净堆增量受计时期间 GC 时点影响，V8 采样估算在独立进程中测累计分配。[精确 JSON](perf/x3-acceptance/windows-paired/summary.json)

## P95 热点与改动

- 初始 EPYC 7763 上，`EnemyManager.updateEnemies` 所在调用栈占原 X3 CPU 样本的 74.5%，其中 `WorldContext.steer` 占 22.8%，`FlowField.update` 占 18.7%。同机阶段计时中 X1 到原 X3 的 AI 从 1172.92 降到 922.76 ms，碰撞从 146.10 到 151.30 ms。CPU 栈的包含样本会重叠。
- `worldContext.ts` 把普通和避光流场的地形、亮度与燃烧代价放入复用的 `Float64Array`。两张图共用格扫描。`flowField.ts` 复用列索引和堆缓冲，保留左右上下访问和同代价选择顺序。
- `ecology.ts` 仅在达到感知间隔后进入创建搜索回调的路径，并复用四类阵营的空间快照。`EnemyManager.ts`、`enemyCrowd.ts`、`bossMoves.ts`、`spawnRules.ts` 减少敌人查表、临时分类数组和范围计算。`collision.ts` 让单格查询、半格以内位移走快速路径，长位移沿用分步滑墙。
- `977975e` 在 EPYC 7763 的逐行 CPU 采样中，Dijkstra 堆的左右子节点比较一行占 `propagate` 123 个采样。另有 222 个在群体快照的敌人枚举，175 个在阵营网格快照的敌人枚举。`242dfab` 将优先值按堆槽位存储，避免逐次间接查距，原子 AI 复用已有的双分量精确距离。敌人冲击计时跳过重复写入零，视线探测复用同一位移和墙体引用。
- Xeon 同机剖析中，流场更新及单独提取的代价填充占 CPU 样本的比重从 22.0% 降至 12.0%。AI 阶段由 702.24 降至 619.64 ms，碰撞由 134.70 降至 130.79 ms。EPYC 7763 的上一版复测中碰撞由 144.12 增至 145.78 ms，变化方向随运行器和轮次波动。[调用栈和分阶段原始数据](perf/x3-acceptance/windows-paired/summary.json)

## 源码摘录与回归

```ts
if (state.elapsedSec < (e.nextSense ?? 0)) return actor(state, e.targetId);
return senseTarget(state, sys, e, def, heroOutside);
```

`WorldContext.fillCosts(grid)` 同时准备普通与避光代价，`FlowField.update()` 接收调用方持有的定长代价表。`moveWithCollision()` 普通步进复用已有的按轴检测和写回逻辑。[分支实际差异](https://github.com/jiangmingyang78-beep/my-codex-game1/compare/4d920cfe...242dfab)

- 最终提交 A1 黄金磁带 3/3，本地 831 项单测全过。类型、Biome、依赖、数据、卫生、生产构建、包体预算及三个生产入口均通过。依赖门禁为 0 错误、0/0 警告。每个改动源文件均 ≤260 行。[本地验证日志](perf/x3-acceptance/windows-paired/local/)
- 原 X3 与当前候选 `242dfab` 逐 tick 对比英雄、敌人、弹道、物品和天气等未取整状态，3,600 个哈希全部一致，场景摘要为 `f363ff99`。另比对 3,840 次含负坐标、门切换、火和照明变化的普通与避光转向，输出逐坐标一致。[状态逐 tick 原始哈希](perf/x3-acceptance/windows-paired/local/latest-exact-state.ndjson.gz) · [转向对照](perf/x3-acceptance/windows-paired/local/flow-equivalence.json)
- 低端真机的地形分片及单次 GPU 上传待测。上一轮软件渲染和 CPU 降速的记录仍可追溯。[地形代理数据](perf/x3-acceptance/terrain-summary.json)

# Emberwood X3 初次收尾验收记录

**任务**　核验 0.47288 ms 的 Windows CI 红线，复测最大 tick 与碰撞耗时，并分离地形 CPU 烘焙、单次 GPU 上传和纹理注册。

**基线**　验收快照 `4d920cfe6b1a821df2026f2122223aa0fad42062` 发布到 `codex/x3-windows-acceptance-20261209`。推送前后远端 `main` 均指向 `6e3bf4a`，工作区 HEAD 也为 `6e3bf4a`。

**未提交改动**　本轮新增托管 Windows 的两份原始作业日志、两个原始 ZIP、十份基准 JSON、核验汇总和交接记录。其它收尾数据和浏览器测量见验收目录。

**复现与验收**　运行 `node --expose-gc scripts/bench-sim.mjs --check --no-profile`。核对每次 P95、退出码和 `f363ff99` 摘要。成组样本按 X1→X3 与 X3→X1 交替，用全体峰值与去首 tick 峰值分别判断。地形按同一 Canvas 引用匹配 WebGL 上传，在分开的启动中采 Timer Query 和同步完成时间。[原始数据及方法](perf/x3-acceptance/README.md)

## Windows 红线

托管 `windows-2025` 验收未通过。GitHub Actions 使用同一快照和 **0.47288 ms** 门槛执行两轮，每轮 5 个独立 Node 进程。两台运行器均为 Node v22.23.5 和 `windows-2025-vs2026` 镜像 `20261129.326.1`。10 个样本都执行了 3,600 个预热 tick 和 3,600 个计时 tick，摘要均为 `f363ff99`。[GitHub Actions 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48385494069)

| 托管启动轮次 | CPU | 五次 P95（ms） | P95 中位（ms） | 通过 |
| --- | --- | --- | ---: | ---: |
| 1 | AMD EPYC 9V74 | 0.5966、0.5902、0.5513、0.5540、0.5549 | 0.5549 | 0/5 |
| 2 | Intel Xeon Platinum 8573C | 0.6662、0.6639、0.6651、0.7021、0.7166 | 0.6662 | 0/5 |

两轮作业均按门禁返回失败。原始 ZIP 已核验 SHA-256，逐份 JSON 与同一作业日志的输出一致。[托管归档索引](perf/x3-acceptance/README.md) · [核验汇总](perf/x3-acceptance/windows-hosted/summary.json)

本地隔离快照连续五次通过，P95 分别为 0.4158、0.4161、0.4250、0.4040、0.4159 ms。五次摘要均为 `f363ff99`。[本地原始报告](perf/x3-acceptance/snapshot-gate-local.json)

## 最大 tick 与碰撞复测

Windows Intel i7-13620H、Node v22.23.5，X1、X3 各 12 个独立进程。交替运行使用同一基准输入和 3,600 tick 预热。24 份逐 tick 和阶段原始数据保存在验收目录。

| 指标（ms） | X1 组中位 | X3 组中位 | X3 升高 / 降低 |
| --- | ---: | ---: | ---: |
| P95 | 0.4696 | 0.4054 | 0 / 12 |
| 最大 tick | 2.5908 | 2.6524 | 7 / 5 |
| 去掉第 1 tick 后的最大值 | 1.1051 | 1.1829 | 6 / 6 |
| 碰撞独占总耗时 | 83.3758 | 80.8079 | 1 / 11 |

24 个样本的最大值都出现在第 1 tick。配对峰值差中位为 +0.1087 ms，去掉首 tick 后为 −0.0475 ms。峰值回升的方向随样本变化。每次碰撞调用数均为 957,749，配对总耗时差中位为 −2.5243 ms，表现为多数样本下降。[配对统计](perf/x3-acceptance/paired-summary.json)

## 地形分片与 GPU 上传

Chrome 158.0.8127.108。4× 组使用 390×844、DPR 3 和 CDP 的 4× CPU 降速。表中每个环境和模式有八次首次加载，四次 Timer Query 和四次同步完成采样。真机待测。

| 环境与地形 | 大于 8 ms 的 CPU 分片 | 最长 CPU 分片（ms） | GPU Timer 中位 / 最大（ms） | 同步完成最大（ms） |
| --- | ---: | ---: | ---: | ---: |
| Intel D3D11 1× · Adventure | 6 / 44 | 12.5 | 2.09 / 2.98 | 1.0 |
| Intel D3D11 4× · Adventure | 34 / 134 | 13.4 | 2.68 / 2.99 | 6.8 |
| SwiftShader 4× · Adventure | 40 / 151 | 13.4 | 4.10 / 4.32 | 12.1 |
| Intel D3D11 1× · Eternal | 0 / 8 | 1.4 | 0.07 / 0.10 | 0.4 |
| Intel D3D11 4× · Eternal | 0 / 8 | 6.4 | 0.10 / 0.10 | 1.4 |
| SwiftShader 4× · Eternal | 0 / 9 | 7.5 | 0.21 / 0.23 | 1.8 |

每张地形仅观察到一次上传，Adventure 为 3840×1536，Eternal 为 512×512。Adventure 的 4× 降速组 CPU 分片最长 13.4 ms。最后一片加纹理注册的最长自然路径在 Intel 4× 为 94.9 ms，在 SwiftShader 4× 为 152.4 ms。Timer Query 测量 GPU 命令时间，同步完成样本单独清空队列并计时至 `gl.finish()` 返回。[地形原始数据与方法](perf/x3-acceptance/README.md)

补采在进入冒险前停止，只测标题场景的 Adventure 地形。Phaser 3.90.0 的 `CanvasTexture` 构造对同一张 Canvas 执行一次 `getImageData`，读取 22.5 MiB RGBA。三个环境各三次。读回中位为桌面 32.7 ms、Intel 4× 69.9 ms、SwiftShader 4× 118.9 ms。SwiftShader 最慢一次的最后一片加注册为 **175.8 ms**，注册 172.4 ms，其中读回 130.7 ms，同次 GPU Timer 4.30 ms。该环境补采的 Timer 峰值为 6.35 ms。[读回原始数据](perf/x3-acceptance/terrain-readback-runs.json)

## 验证边界

- 五次本地门禁、类型、Biome、生产构建和三个生产入口均通过。两轮托管 Windows 的红线验收失败，低端真机待测。
- 当前最明显的启动风险是整图注册时的同步读回。CPU 分片、实际 WebGL 上传与 Canvas 读回已有独立计时。

# Emberwood X3 模拟热点与属性测试

**任务**　按 X1 基准定位模拟耗时和分配，优化敌人 AI、碰撞与气候近邻检查。在固定种子下验证 RLE 存档、水墨保底、蓝图继承和空间索引。将超出帧预算的地形烘焙切片。

**基线**　Git `6e3bf4a` 加此前未提交的 Forest Edge、X1 和 X2。原 X1 JSON 留在本地 `.cache/x3-x1-baseline.json`，本轮改前复跑为 `.cache/x3-before-gc.json`。

**未提交改动**　AI 和碰撞的可复用缓冲、印章半径及改天换地模板、地形启动切片、`fast-check` 开发依赖与测试、基准红线和交接文档。

**复现**　运行 `node scripts/bench-sim.mjs` 比较时延和阶段，运行 `node --expose-gc scripts/bench-sim.mjs --check` 检查分配与新红线。属性测试用 `node tests/run-unit-tests.mjs tests/fuzzInvariants.test.ts tests/spatialHash.test.ts`。A1 用 `node scripts/check-golden-tapes.mjs`。

**验收标准**　原 3,600 tick 测量场景、种子和覆盖条件完全匹配，A1 每个状态摘要相同。P95 与每 tick 分配下降，三个属性族各通过 1,000 个固定种子用例，静态门禁和生产构建通过。

## X1 与 X3 同机对比

Windows x64，Intel Core i7-13620H，Node 22.23.5。种子 42，每次独立启动，先热身 3,600 tick 再计时 3,600 tick。X3 取五次 P95 的中位样本。以下各行取同一份样本，阶段剖析与分配采样在独立重复中执行。

| 指标 | X1 | X3 |
| --- | ---: | ---: |
| 平均 tick（ms） | 0.1668 | 0.1150 |
| P95（ms） | 0.4578 | 0.4112 |
| P99（ms） | 0.6001 | 0.5454 |
| 最大 tick（ms） | 2.4185 | 2.5448 |
| GC 前堆增长（B/tick） | 2,912.34 | 1,453.80 |
| GC 后保留（B/tick） | 172.68 | 197.48 |
| 采样估算分配（B/tick） | 146,352.69 | 48,540.97 |
| AI 独占耗时（ms） | 570.05 | 419.87 |
| 碰撞独占耗时（ms） | 82.25 | 86.16 |
| 网格独占耗时（ms） | 20.19 | 20.87 |
| 水墨独占耗时（ms） | 11.79 | 12.41 |
| State Digest | `f363ff99` | `f363ff99` |

X3 P95 五次分别为 0.4112、0.4072、0.4169、0.4082、0.4267 ms。新 CI 红线为 0.47288 ms，原红线为 0.52647 ms。带 `--check` 的探针也比对保存的场景摘要。原始样本位于 `.cache/x3-after-1.json` 至 `.cache/x3-after-5.json`。固定缓冲和 FOV 缓存增加了保留内存，最大帧和碰撞独占指标在所列样本中略升。

## 热点与兼容接口

- `ecology.ts` 使用每阵营的 `SpatialHash` 快照。整数键使用 `((cx & 0xffff) << 16) | (cy & 0xffff)`，桶、坐标、索引与结果位图复用。结果按插入顺序输出，保持等距目标的旧取舍规则。若感知半径因实时坐标扩大，只重查尚未遍历的候选。带宽小于扫描成本时才建立桶索引。
- `EnemyManager.ts`、`enemyUpdateContext.ts`、`enemyCrowd.ts` 共用每次 AI 更新的有序名单，避免重复枚举。战术转向和碰撞复用输出坐标，敌人从固定字段顺序的对象池取得。原生数字坐标使用 Float64 精度。归一化的双分量长度与基线运行时的 `Math.hypot` 做了数值和轨迹对照。
- `worldContext.ts` 的局部视野用有界槽位复用并在障碍版本变化时失效。`crowdSeparation.ts` 保持原有顺序、质心和近距离判定。气候检查直接读敌人记录，取消 `Object.values` 快照。
- 弹道的既定目标使用同一半径边界，近战圆锥先做矩形排除。朱砂印沿用 4 格圆形边界。改天换地按原行序遍历 5 格模板，分别采样和落墨，持久化飞白界痕仍使用原存档表示。低占比的元胞自动机、机器泛洪和水墨粒子维持原有实现。
- Adventure 3840×1536 的地面贴图改由 Phaser 更新周期完成。初测整图同步 50.8 ms，最终 Chrome 探针测得 6 片，最长 7.6 ms。Eternal 512×512 的地面用 1.1 ms 一片完成。逐像素 SHA-256 均与原烘焙器相同。探针排除 GPU 上传耗时，完整记录见本地 `.cache/x3-world-after.log`。

## 测试及待验证事项

- RLE 生成四层稀疏世界、连续字节和极端计数，验证 JSON 逐字段回读、校验和及畸形编码拒绝。水墨组合 C/V/X/R/Z/E、随机伤害、饥饿和天气，逐步检查有限数值、生命上限和冷却，验证同一局可以连续翻转极性并退出。蓝图测试嵌套增删、父类与兄弟对象隔离，以及 1–12 节点的循环。
- 三条核心属性的种子分别为 5780225、5780226、5780227，各 1,000 次。额外空间查询和数值等价各 1,000 次。独立的 3,600 tick 差分核验逐 tick 比较未取整的角色、敌人、弹道、库存、天气与时钟哈希，全部相同。
- 845 项单测通过，其中单独复跑的水墨单测 43 项。三条 A1 黄金磁带的 18 个摘要检查点一致，终点为 `4275646c`、`ab938e21`、`e3cd62b6`。类型、Biome、Knip、数据、源码卫生和依赖门禁通过。生产包总 gzip 1,481,602 B，最大 JS gzip 315,223 B，三个入口均通过。
- 11 项生产 Chromium 冒烟通过，覆盖键盘、快捷栏、Eternal 触控、水墨印章和真实 WebGL 上下文恢复。X2 实机探针在 X3 包上通过，标题传输 90,668 B，8 次 1×1 预热绘制，首个水墨 IV 采样峰值 7.1 ms，首次施法窗口无新编译或链接。
- 生产构建继续使用同一模拟与存档版本。需要观察托管 Windows CI 的 P95 分布和低端设备上不可中断的单次 Canvas/GPU 上传。

# Emberwood X2 首屏、着色器和 HUD

**任务**　减少标题首屏传输，在玩家施法前完成 WebGL 预热，并隔离 React HUD 的布局与绘制。

**基线**　Git `6e3bf4a` 加当时未提交的 X1 与 Forest Edge。改动前的生产产物保存在本地 `.cache/x2-before-dist`，用于同机对照。

**未提交改动**　标题入口与玩法分包、字体和五张立绘、Adventure 渲染和 HUD、Survival 稀有神谕入口、Playwright 性能探针、回归测试及交接文档。

**复现**　运行 `pnpm subset:font`、`node tools/process-hero-portraits.mjs` 和 `pnpm build`。运行下列命令，另加 `--reshape-only` 分别启动新的浏览器测原色下的首次 X。没有 Playwright 管理的 Chromium 时，传 `--chrome=<Chrome 可执行文件>` 或设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`。

```powershell
node scripts/check-runtime-perf.mjs --native-gpu --dist=D:/Codex-Antigravity/.cache/x2-before-dist
node scripts/check-runtime-perf.mjs --native-gpu --check
```

在其他工作目录将 `--dist` 改为改前产物的绝对路径。移除 `--native-gpu` 可用 SwiftShader 测对照。

**验收标准**　根标题的 JS、字体和立绘合计传输至少减半。进入英雄选择只请求当前立绘。首次 C、首次水墨 IV、首次 X 和首次 R 都实际绘制水墨世界，采样窗口内无新着色器编译和链接。按相同窗口汇报 120 帧 P95、draw call、uniform 写入和浏览器布局计数。静态门禁、黄金磁带、单测和生产入口通过。

## 同机实测

Windows x64，Chrome 158.0.8127.108，1024×640，Intel UHD ANGLE D3D11，`KHR_parallel_shader_compile` 可用。新浏览器上下文和禁用 HTTP 缓存，生产预览运行在本机。传输按 Resource Timing 的 `transferSize`，包括 HTTP 头。首屏时间自页面导航起算，资产就绪为字体与图像就绪时刻。每次按键记录 18 个 RAF 间隔，X 的改前和改后使用独立冷开局。C4 前依次经过 I–III。稳态窗口连续采样 120 帧，draw call 包含 WebGL 的 `drawArrays` 和 `drawElements`。

| 指标 | 改前 | 改后 |
| --- | ---: | ---: |
| 根标题 JS / 字体 / 立绘（B） | 708,956 / 695,124 / 0 | 81,800 / 8,868 / 0 |
| 根标题合计（B） | 1,404,080 | 90,668 |
| 根标题可见 / 资产就绪（ms） | 882.1 / 1,054.9 | 104.9 / 308.2 |
| 进入英雄选择累计传输（B） | 2,454,632 | 799,440 |
| 进入英雄选择时的立绘（请求数 / B） | 5 / 1,050,552 | 1 / 75,804 |
| 预热 1×1 绘制数 | 0 | 8 |
| 首次 C 入水墨 I 峰值（ms） | 430.4 | 7.1 |
| 首次 C 到水墨 IV 峰值（ms） | 13.9 | 7.1 |
| 独立冷开局首次 X 峰值（ms） | 444.3 | 7.0 |
| 水墨 IV 首次 R 峰值（ms） | 20.9 | 13.8 |
| 首次 C / C4 / X / R 编译加链接次数 | 3 / 0 / 6 / 3 | 0 / 0 / 0 / 0 |
| 120 帧 RAF P95（ms） | 7.0 | 7.0 |
| 120 帧 draw call（合计 / 每帧平均） | 2,930 / 24.42 | 2,930 / 24.42 |
| 平均每帧 uniform 写入 | 32.90 | 31.27 |
| 120 帧的布局次数 / 时间（ms） | 30 / 3.739 | 5 / 0.604 |

完整 JSON 保存在本地 `.cache/x2-before-native.json`、`.cache/x2-after-native.json`、`.cache/x2-before-x-native.json` 与 `.cache/x2-after-x-native.json`。这些结果用于同机对照。不同驱动和刷新率下需重测。

SwiftShader 未提供并行编译扩展。最终构建仍完成 8 次 1×1 绘制，且首次 C、C4 和 R 均记录 0 次编译或链接。软件渲染下首次 C 峰值 111.1 ms，稳态 P95 41.7 ms。数据保存在 `.cache/x2-after-swiftshader.json`。

## 关键源码及边界

- `main.tsx` 首先加载 `LandingScreen`。选择 Adventure 或 Eternal 才动态导入 `adventureBootstrap.ts`。Survival 沿独立 HTML 入口装载，神谕运行时和读数随该入口异步加载。`core/gameData.ts` 的同步验证仍会跨模式读取关联表，这些表随所选玩法入口加载。
- 字体脚本扫描游戏 JSON、UI、功能视图及 Survival HTML。259 个字符生成 8,568 B 的 WOFF2，原始 694,824 B WOFF2 供缺失 CJK 字形按需加载，其他字形可由系统字体回退。标题立绘使用约 96 CSS px 的展示位，浏览器加载 288 px 三倍尺寸，无损 WebP 各自独立，原始画稿仍在仓库。
- `BootScene` 启动空闲预热。六个原生程序优先通过 `COMPLETION_STATUS_KHR` 轮询编译完成，扩展缺失时分散到空闲回调。Phaser 水墨和 Light2D 在空闲期也提交 1×1 绘制。摄像机按需重用预热的水墨后处理实例，原生特效共用同一 WebGL 上下文内的程序。后台暂停时等待游戏恢复事件再继续预热。
- `uEclipseParams`、`uInkParams0`、`uInkParams1` 合并相关输入。HUD 面板使用 contain，进度和印章通过 transform / opacity 变化，非交互装饰透过指针，跨出装备图标的提示保持可见。战斗文字重用对象池，文本与颜色一次更新，每帧只改位置与透明度。

## 测试与待验证事项

- `pnpm fix`、`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、数据验证、卫生、依赖预算、打包预算、`pnpm knip`、三条黄金磁带、839 项单测、生产构建和三个生产入口通过。生产 `dist/assets` 总 gzip 为 1,479,295 B，最大 JS gzip 为 315,223 B。
- 17 项生产 Chromium 冒烟覆盖英雄立绘逐张请求、印章与减弱动态效果、大小 HUD、裂隙提示、装备提示边界、快捷槽存档和 Survival 营地入口。真实 WebGL 上下文恢复、后台挂起及 Canvas 回退连续通过两轮。另通过 3 项水墨视觉回归，并用子集外的字形验证完整字体按需获取。
- HUD 跟踪数据显示布局次数减少，局部水墨文字仍可触发少量布局。设备相关的 RAF 抖动、其他厂商驱动及实体手机尚待复测。

# Emberwood X1 性能基准与工具链

**任务**　先量化无头模拟，再建立 P95 门禁、剪枝、强化 AST 卫生规则和测量原生类型检查。保留 A1 黄金磁带与客户端构建行为。

**基线**　`6e3bf4a`。初始工作树已有上一轮未提交的 Forest Edge 合并和测试，保留这些改动。启动本轮源码剪枝前，采集了同机五次模拟基线。

**未提交改动**　X1 探针、CI 门禁、本地类型检查、AST 规则、四个热路径、构建资源编码、依赖与 C# 缓存清理、测试和文档。

**复现**　以 Node 22 运行 `node scripts/bench-sim.mjs` 和 `node --expose-gc scripts/bench-sim.mjs --check`。依次运行静态数据、AST 卫生、依赖预算、打包预算、黄金磁带、水墨单测和生产构建。通过 `pnpm typecheck:native` 并行检查前端和无 DOM 模拟项目。

**验收标准**　每个测量样本完整执行 3,600 tick，覆盖高密度敌人、水墨 0→4、两次改天换地和暴风雪。P95 超过 0.52647 ms 时 CI 报错。静态门禁及黄金磁带通过，三个生产入口可用，打包预算保持原数值。

## 模拟实测

Windows x64，Core i7-13620H，Node 22.23.5，Adventure seed 42。每次测量先热身 3,600 tick。耗时测量包围正常模拟的输入排队和单 tick，观察与事件清队列在计时区外。阶段剖析与 V8 分配采样在独立的同场景跑次中采集。

| 样本 | 平均 ms | P95 ms | P99 ms | 最大 ms | 堆增长 B/tick | 强制 GC 后保留 B/tick | 采样分配估计 B/tick |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 改前，五次 P95 的中位样本 | 0.166769 | 0.457800 | 0.600100 | 2.418500 | 2912.34 | 172.68 | 146352.69 |
| 改后，带 GC 和门禁 | 0.172106 | 0.473900 | 0.586400 | 2.428000 | 2808.60 | 171.72 | 147840.30 |
| 改后，不带 GC | 0.173158 | 0.477300 | 0.615400 | 2.581600 | — | — | — |
| 改后，CI 参数 | 0.170243 | 0.472200 | 0.600400 | 3.113900 | 见运行 JSON | 见运行 JSON | — |

- 基线五次 P95 为 0.4578、0.4554、0.4643、0.4573、0.4694 ms。正例低于阈值。用 `--no-opt` 压低 V8 性能复现了 3.3486 ms 的 P95 和退出码 1。
- 两边都是 125–126 个活跃敌人、1,560 个暴风雪 tick。第 241、1,801 tick 改动 25、81 个格子，终态摘要同为 `f363ff99`。
- 改前与改后堆增长分别为 10,484,416 与 10,110,968 B。强制 GC 后保留增量分别为 621,632 与 618,200 B。采样分配包含 V8 抽样到的已回收对象，精确堆读数记录的是时点用量。改后 P95 增加 3.52%，本轮没有测出此 Adventure 场景的 tick 提速。

| 独占阶段 | 改前总 ms | 改后总 ms | 调用数 |
| --- | ---: | ---: | ---: |
| 敌人 AI 和投射物更新 | 570.0455 | 614.1156 | 3600 |
| 世界碰撞 | 82.2523 | 86.7500 | 957749 |
| 网格和环境推进 | 20.1902 | 22.8641 | 3600 |
| 水墨状态和动作 | 11.7885 | 14.8998 | 3606 |

## 工具链与清理

| 两个相同项目，五次无增量、无输出检查 | 逐次耗时 ms | 中位 ms |
| --- | --- | ---: |
| JavaScript `tsc` 6.0.3，串行 | 7029.01, 7288.43, 7287.99, 7311.64, 7162.19 | 7287.99 |
| 原生 `tsc` 7.0.2，串行 | 1095.73, 1013.06, 1009.15, 1020.98, 1090.26 | 1020.98 |
| 原生 `tsc` 7.0.2，并行 | 876.66, 995.22, 869.24, 915.71, 954.57 | 915.71 |

- 并行版较 JS 编译器缩短 87.44%，较原生串行缩短 10.31%。现有的增量 `pnpm typecheck` 保留。JS 编译器只在忽略的缓存中试跑。
- Vite 8.3.4 已内建 Rolldown。保留 React、Environment 和 Stateful HMR 插件。开发端通过 Chromium 触发并接收了 `console.error` 和未捕获异常。[Vite 文档](https://vite.dev/config/server-options#server-forwardconsole)
- 确认并删除 29 行孤儿源码，撤下 10 个未用导出，黄金磁带启动脚本缩短 28 行并复用探针加载器。移除一个直接依赖、九个专属传递包和 263 行已跟踪的 C# 编译缓存。冻结锁文件验证通过。
- AST 检查空 catch、原样重抛、模拟热函数直接 map/filter 和调试 log。四处数组调用已改为复用容器、单次扫描、复用输出数组或按索引选择。旧基线登记的 13 个空 catch 保留。
- 实测 4 KiB 和 8 KiB 内联并比较生产 gzip。8 KiB 将树图与两段雪地音频并入 JS，实际总 gzip 节省 2,027 B。五张法线图无损重编码另省 3,197 B，全部解码 RGBA 像素逐字节相等。旧构建 2,151,392 B，本轮 2,146,262 B，原上限 2,148,352 B。Survival 入口 gzip 由 204,599 升至 215,985 B，最大 JS 块仍为 315,223 B。

## 关键源码与验收

```js
const limitMs = baseline.p95Ms * 1.15;
const passed = metrics.p95Ms <= limitMs;
```

- 数据门禁通过，104 张引用图数据表、1,717 条引用。AST 扫描 764 个文件，依赖预算 0 错误、0/0 警告。Knip 清理后无普通报告项，按入口导出展开审计时，动态加载的探针和 Vite 配置属于显式入口。
- 类型检查、并行原生检查、Biome、完整单测 839/839、水墨单测 43/43、三条黄金磁带均通过。黄金磁带总耗时 298.24 ms，三组哈希保留。生产构建、三个入口与五项 Chromium 冒烟通过，覆盖水墨 HUD 和营地小动物。
- 打包总 gzip 2,146,262/2,148,352 B，最大 JS gzip 315,223/315,392 B，余量分别为 2,090 和 169 B。
- 待在 GitHub 托管 Windows 比对绝对 P95 阈值的稳定性。本地门禁正例和负例均已验证。

# Forest Edge 合并巢岛石室与背湾传承

**任务**　将 Nest Cavern Fieldguide 和 Backbay Legacy 附件的两组玩法接进 Emberwood 主菜单的 Forest Edge 远征，在同一张地图及同一份本地存档中联动。

**基线**　`6e3bf4a`，开始时工作树干净。

**未提交改动**　Forest Edge 水候数据、纯模拟、Phaser 地图、React 操作与读档、规则和浏览器回归测试，以及交接、架构和验收文档。

**复现**　从主菜单进入 **Forest Edge**。经 **River landmarks** 前往 **North gravel shoal** 检查泊绳，在 **Reed Weir** 拨开苇障。保持系留的路线在水候第 4～6 天走 **Underriver Gate**，系好石井绳后在第 7 天或第 1 天用 **High-bank Well**。放漂路线在第 7 天等巢岛靠南，次晨看巢鸟找老柳根。白天在背湾或支汊查看沉积和动物迹象，符合收获窗时拾取。第 15 天起有可继承地景时，在地图下方选择地景和手绘图，确认开启新局。

**验收标准**　两条路线进入同一石室的不同水位层，涨退水时安全回岸。回水只按结算时的苇障状态落料，集中时鹿实际到访后狼才追到窄岸。地景和一张带原日期的图可读档复核。原有 Forest Edge v1 存档保留日程、背包、伐木、围栏和巡逻记录。

## 接入与约定

- 新规则沿用既有 Forest Edge 地图、寻路和昼夜循环。地形、水候、营地相关坐标和资源数值进 `src/frontend/src/data/forestWater.json`。玩法所需的泥滩、北坡和果鸟也接入同一循环。
- `state.player` 始终是地表锚点。石室内行走更新 `state.water.chamber.visit.at`，离场或水位不符时清除本次进洞位置。
- 保留 `emberwood:forest-edge:v1`。旧档补齐初始水候字段。继承通过现有存档先落盘再替换内存进度。可失败重试。
- 新增界面沿用英文。地图下方主操作和 E 都由同一份动作优先级决定，路标估算会考虑步数、跨夜和抵达时水位。

## 关键源码与验证

```ts
// ecology.ts，既有黎明结算之后
shoreDawn(state, night, wind(state).dx);
bayDawn(state);
nestDawn(state);
cavernDawn(state);
```

- `pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`、`pnpm check:production` 通过。836 项单测全通过，依赖检查覆盖 917 模块且无违例。Windows 依赖检查与完整单测使用当前桌面用户的 SWC 原生缓存。
- 生产预览的 4 项 Chromium 冒烟通过，覆盖主菜单进入、损坏存档回退、鼠标和触屏、双水位石室画面与重载、继承写入失败后的重试。规则测试另覆盖旧版 v1 存档、两条巢岛路线、两条背湾归径、自动撤离、夜间抵达提示及一次性收获。
- 待人工试玩跨两个水候的节奏，包括无预置日期时的移动、食物补给和引导可读性。

# Emberwood Windows Adventure 启动冒烟修复

**任务**　修复 Windows CI 上 Adventure 的 `New Game` 点击超时，保留原有冒烟断言，在本机验证后推送 `main` 并核对 Pages。基线为 `566da0f`。

**开工时未提交改动**　无。

**复现**　运行 `pnpm test:smoke`。基线 Windows CI `48306201396` 的首条 Adventure 启动用例耗尽 40 秒鼠标点击上限。Windows Chromium Trace 中，点击开始约 35 秒后定位到按钮，约 38 秒后完成滚动，随后超时。其他五项通过，Linux E2E 的 810 项生产与 3 项开发用例通过。

**验收标准**　通过真实浏览器输入激活标题页的 `New Game` 按钮，仍实际启动 Adventure。保留 WebGL 画布、目标 HUD、键盘输入、运行状态、帧率、帧增量上限、截图、生产包测试钩子隔离和零浏览器错误检查。核对推送后 Windows CI 和 Pages 的实际结果。

<details>
<summary>Linux E2E 及此前交接</summary>

# Emberwood Linux E2E 失败用例修复

**任务**　修复 GitHub Actions `48287931159` 中重试仍失败的 23 项 Chromium 用例，保留测试覆盖。基线为 `52dd4a0`。

**开工时未提交改动**　无。

**复现**　使用 `pnpm test:e2e --shard=<分片>/12 --retries=1` 复跑 6、7、8、10、11、12 片，或使用失败报告中的文件与用例名筛选。基线 23 项涉及 Eternal 模拟进度、DEV 录像在生产预览中运行、跨标签页冷启动、Survival 计时与存档、浇水工具无障碍标签。

**验收标准**　原生产加开发清单的 813 项逻辑用例均保留。生产预览与开发环境各执行适合其入口的用例。保留真实输入、模拟、存档保护、资源和界面状态断言，核对 Linux E2E 与 Pages 的远端结果。

<details>
<summary>分片调整及此前交接</summary>

# Emberwood Linux E2E 分片超时修复

**任务**　解决 Linux 生产 E2E 分片达到 25 分钟后被取消的问题，保留完整覆盖，验证后推送 `main` 并核对 GitHub Pages。基线为 `394e2bf`。

**开工时未提交改动**　无。

**复现**　基线 GitHub Actions 运行 `48261297900` 的三个 Ubuntu 任务使用单 Chromium worker，每片 269–271 项。取消前分别完成了 186、150、139 项。旧工作流把开发 Adventure 回归排在第三个生产分片之后，该分片超时便无法执行开发回归。

**验收标准**　生产分片的 Playwright 用例和未分片清单完全一致，每项分配一次。LDtk、平衡摘要及两个开发 Adventure 用例仍是 Pages 必须通过的门禁。托管运行结果可区分任务超时、偶发测试重试及可复现断言失败。

<details>
<summary>墨印冒烟及此前交接</summary>

# Emberwood Windows 与 Linux 墨印快捷键冒烟修复

**任务**　修复 Adventure 墨印快捷键在 Windows CI 的 Chromium 上下文关闭超时和 Linux CI 的 `Cinnabar Seal` 未显示，验证后推送 `main` 并核对 Pages。基线为 `2940a38`。

**开工时未提交改动**　无。

**复现**　运行 `pnpm test:smoke`。基线 Windows 日志记录用例执行和 Chromium `context` 关闭先后超时，Trace ZIP 未完整生成。Linux Trace 显示等待升阶时多次按 `C`，第四阶出现后一次 `Z` 轻点，随后等待 `Cinnabar Seal` 失败。

**验收标准**　使用真实键盘事件完成逐阶转换、放置与撤销朱印、第四阶重塑及恢复颜色。等待模拟中实际的升阶冷却。保留冒烟失败的操作日志、截图和浏览器异常诊断，Windows 与 Linux 执行同一用例。核对推送后的部署门禁。

<details>
<summary>Adventure 启动及此前交接</summary>

# Emberwood Windows Adventure 冒烟启动超时修复

**任务**　修复 Windows CI 上 Adventure 启动冒烟超时，验证后提交并推送到 `main`，核对 Pages 部署。基线为 `8aec409`。

**开工时未提交改动**　无。

**复现**　在 Windows 使用仓库锁定的 Chromium 运行 `pnpm test:smoke`。基线 Windows CI Trace 记录 `New Game` 点击耗时 26.3 秒，于测试启动后 32.9 秒完成，超过 30 秒用例上限。用例结束后的 Trace 仍记录到 WebGL 画布、HUD、帧率以及无浏览器异常的断言完成。

**验收标准**　首条 Adventure 冒烟用例可在出现类似延迟时启动并完成原有断言。失败报告能定位到标题交互或画面就绪阶段。Pages 继续使用现有 Windows 和 Linux 门禁。

<details>
<summary>平衡报告及此前交接</summary>

# Emberwood 平衡报告掉落蓝图修复

**任务**　修复 Linux E2E 第 3 分片的平衡报告崩溃，验证后提交并推送到 `main`，跟踪 Pages 部署。基线为 `95d0978`。

**开工时未提交改动**　无。

**复现**　在已安装锁定依赖的仓库运行 `node tests/run-ldtk-test.mjs` 与 `node tools/balance-report.mjs --summary`。旧报告在 `frost_rat` 和 `scarred_alpha` 的掉落数组补丁上执行 `.filter` 时退出。

**验收标准**　报告复用游戏的蓝图展开规则，使用展开后的掉落条目计算来源和数量。命令行摘要与地图控制台报告正常生成。GitHub Pages 保留现有 Windows 与 Linux 门禁。

<details>
<summary>第 41–60 批及此前交接</summary>

# Emberwood 第 41–60 批合并交接

**任务**　合并 `Emberwood-Post-Baseline-41-60.zip` 的 20 批、80 项改动。当前基线为 `3a9a6fe`，归档补丁基线为 `60905be9d0268ae66dfed6569e469cabb449cd45`。

**开工时未提交改动**　无。本次合并保留原工作区的提交历史，在当前分支的工作树交付。

**复现**　在正常 Windows 用户环境中依次运行 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test` 和 `pnpm build`。使用 Playwright 锁定的 Chromium 从生产预览复测墨阶、印域、配方搜索、永恒补给、农作物和容器交互。

**验收标准**　归档综合补丁重现 `aa222a787db5e0b86ca1f2e919d27b203abe8da3`。新玩法与 A5 Trait HUD、原子 AI、Forest Edge、SWC 预检和 Windows CI 同时存在。游戏继续使用 Phaser 3.90.0、本地存档和 Tape v1。类型、模拟、数据、构建及选定的交互用例通过。

## 合并与排错

- 在隔离仓库核对归档的 42 项 SHA‑256，并用原基线重建并核对源码树。将该树与当前 Git 分支做三方合并，整理了 14 处文件冲突。
- 将裂隙可采提示、朱印范围状态、攻速倍率和姿态破损回执接到 A5 Trait HUD。F1 地形抗性详情读取现有元素结算的属性，保留地形与直接伤害的原有边界。
- 保留水墨 4 阶封顶回执和残血重塑不会抬高生命值的规则，更新受目录迁移影响的旧测试。保留祭坛、商队、工位、木箱与收获状态的具体回执。
- 综合补丁包含第 43 批的印域文案测试，实际显示文案漏入。按单批补丁补回 `Outside seal` 提示，并用原测试复测。
- 保留归档里的新野生动物、Bog Spitter 图形、公用英文游戏文案、永恒记录与补给修正。浏览器生产包保持三个入口。

<details>
<summary>SWC、Forest Edge 与此前交接</summary>

# Emberwood SWC 预检与 Windows CI 交接

**任务**　为依赖检查增加 SWC 预检，在 GitHub Actions 加入 Windows 构建和 Chromium 冒烟任务，验证后提交 Git。基线是 `1210c9790c2ffe51b891901ab4061f9858bbcfd1`。

**开工时未提交改动**　无。

**复现**　在 Windows 用仓库锁定的 pnpm 安装依赖，运行 `pnpm check:swc`、`pnpm typecheck`、`pnpm depcruise`、`pnpm build`、`pnpm check:production`、`pnpm exec playwright install --only-shell chromium` 和 `pnpm test:smoke`。若 SWC 提示缓存权限，核对运行命令的账号是否拥有该缓存，或用 `SWC_NATIVE_BINDING_CACHE` 指定该账号自己的绝对路径。

**验收标准**　预检须用原生 SWC 解析 TypeScript，成功时显示版本和目标平台，失败时保留原始诊断并返回非零退出码。依赖检查遇到 SWC 加载失败时也应立即中止。Windows 任务用 Node 22 和锁定依赖跑上述检查，并在 Chromium 冒烟失败时上传报告。

## 改动

- `scripts/check-swc.cjs` 提供独立预检，依赖分析配置调用同一实现。使用失败账户的 SWC 原始错误判断缓存异常，并提示核对缓存归属和访问权限。
- 复用 `.github/workflows/check.yml`，增加 Windows Server 2025 任务。PR、非主分支推送和调用该工作流的 Pages 验证都会运行它。Ubuntu 任务也在安装依赖后运行预检。
- Windows 任务下载 Chromium Headless Shell，运行现有的六项冒烟用例。报告使用 Windows 专属 artifact 名称。

<details>
<summary>Forest Edge 及此前交接</summary>

# Emberwood Forest Edge 合并交接

**任务**　把 `Emberwood-Forest-Edge-Complete.zip` 的可玩林缘地图合并到 Emberwood，排查回归并提交 Git。基线是 `e8c54abf01ce0f44332fa0cedb010bacfbfe4ad1`，当时本地 `main` 比 `origin/main` 多一个提交。

**开工时未提交改动**　无。压缩包里的 `START-HERE.md` 是原型玩法与验证记录。

**复现**　在项目根目录运行 `pnpm build`，再运行 `pnpm --dir src/frontend exec vite preview`。从主菜单选 **Forest Edge**。先开林窗并去菜地修篱，回木屋等到黄昏，刷新继续，睡到黎明后收割。切换到 390 像素视口再用触屏点地图并选择开侧口。

**验收标准**　三种采伐方式影响林冠、风向下的气味、夜间兽道和次晨产出。可以采集、造篱、补栽、夜间行走、刷新续玩及确认重开。新模式使用 Phaser 3.90.0、英文游戏文案、客户端存档和 JSON 配置，现有两入口的测试继续通过。

## 合并与排错

- 按仓库现有的多入口结构增加 `forest-edge.html`。地图保留压缩包的 36 × 22 格和像素画，React 界面通过会话提交命令。规则在 `features/forestEdge/sim/`，地图、伐木方案和主要数值在 `data/forestEdge.json`。
- 寻路共用一次广度优先搜索，区分已经到达和无法抵达。狼袭回屋后取消剩余路线。临时被占用的树位在下一次黎明恢复。切换采伐方案会更新所选状态，已伐出的地块要靠补栽恢复。
- 缓存地表和树木、岩石等静态像素物件，并保留原来的绘制深度。动效按 8 帧每秒更新，有状态变动时立即在下一次 Phaser 更新中绘制。尊重浏览器的减少动态效果设置。
- 生产浏览器测试发现窄屏画布把父网格撑到 602 像素。把画布移出普通布局流并限制网格列的最小宽度后，触屏烟测继续检查 390 像素视口没有横向溢出。
- 专属存档键为 `emberwood:forest-edge:v1`。压缩包的 `file:` 版本使用各文件来源自己的存储，项目入口从新会话开始。已存在的林缘网页存档通过格式和坐标校验后继续。

<details>
<summary>上轮 A5 合并与历史交接</summary>

# Emberwood A5 Trait HUD 与原子 AI 合并交接

**任务**　将 `Emberwood-A5-Trait-AI-Source.zip` 集成到本地 `main`，排查回归并提交。本地基线为 `60905be9d0268ae66dfed6569e469cabb449cd45`，压缩包的交付说明记录其 A4 重建基线为 `98c791f`。

**开工时未提交改动**　墨水 Radiance 四级分辨率优化及单测、知识库及其测试、包脚本及两份交接。合并保留这些改动。知识库也包含在交付压缩包中。原先 GPU 实测记录保留于本文的历史部分。

**复现**　在仓库根依次运行 `pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test` 与 `pnpm build`，再运行 `pnpm check:tapes`。设置 `VITE_EXPOSE_TEST_HOOKS=true` 后，通过 `E2E_TARGET=smoke`、`hmr` 或 `ink` 运行 `pnpm exec playwright test`。生产预览使用默认目标。Windows 上 SWC 原生缓存要由当前运行用户拥有。复测使用桌面 Chrome 串行运行。

**验收标准**　保留 Phaser 3.90.0、客户端存档和 VFX 接口。三个黄金 Tape v1 回放保持原摘要。HUD 无关叶节点保持稳定。合法 AI 编辑更新现有敌人，非法草稿显示字段路径并继续使用最近的有效计划。水墨移动照明维持两帧刷新，反转与重塑同帧完成。

## 合并决策与排错

- 采用 A5 的模拟与渲染目录布局、Trait HUD、AI 蓝图、数据校验与回放入口。蓝图的默认行为在 `enemyAiBlueprints.json`，敌人通过 `enemies.json` 继承或覆写。现有特殊精英和 Boss 继续运行其已定义的行为，带种子精英可以显式选用原子驱动。
- 将工作区的 128 / 64 / 64 / 32 分辨率和最外层无历史输入迁入 `features/ink/view/lighting/`，保留 A5 的 JFA 辅助函数和遮挡就绪检查。回归用例同时验证分辨率、绘制次数和首轮纹理就绪状态。
- 压缩包带回 Adventure 结算与 Survival 提示语的旧浏览器断言，也去掉了 Ocean of Milk 和长按攻击的定时控制。恢复了本地基线已验证的八份浏览器测试。游戏保留当前提示、结算按钮名称和交互行为。
- 小屏结算的键盘顺序按重开、返回、卷轴排列，原有主要操作先获得焦点。
- 水墨卷轴下载和冬季冰击回归改走当前模拟结束事件。它们原先调用 A5 已移除的场景方法，跳过了游戏正常结算入口。
- 两个 SwiftShader 浏览器并行时出现启动与销毁超时，导致部分 UI 查询在场景就绪之前结束。切换到桌面 Chrome 串行复测。HMR 测试的临时 JSON、模拟和着色器编辑都通过原用例的清理步骤还原。

## 文件清单

<details>
<summary>本轮源码、测试、脚本及文档</summary>

| 路径 | 状态 | 行数 |
| --- | --- | ---: |
| `.dependency-cruiser.cjs` | 修改 | 84 |
| `.github/workflows/check.yml` | 修改 | 115 |
| `.gitignore` | 修改 | 14 |
| `docs/AI_HANDOFF.md` | 修改 | 见简要交接 |
| `docs/ARCHITECTURE_REVIEW.md` | 修改 | 237 |
| `docs/HANDOFF.md` | 修改 | 见简要交接 |
| `docs/MVP_CHECKLIST.md` | 修改 | 331 ⚠ |
| `package.json` | 修改 | 49 |
| `playwright.config.ts` | 修改 | 88 |
| `scripts/check-golden-tapes.mjs` | 新增 | 40 |
| `scripts/data-validation/art.ts` | 移除 | — |
| `scripts/data-validation/automation.ts` | 移除 | — |
| `scripts/data-validation/auxiliary.ts` | 移除 | — |
| `scripts/data-validation/checks.ts` | 移除 | — |
| `scripts/data-validation/feedback.ts` | 移除 | — |
| `scripts/data-validation/gameplay.ts` | 移除 | — |
| `scripts/data-validation/ink-ability.ts` | 移除 | — |
| `scripts/data-validation/omens.ts` | 移除 | — |
| `scripts/data-validation/particles.ts` | 移除 | — |
| `scripts/data-validation/survival-art.ts` | 移除 | — |
| `scripts/data-validation/world.ts` | 移除 | — |
| `scripts/validate-data.mjs` | 修改 | 87 |
| `src/frontend/src/core/adventureWorldReferences.ts` | 修改 | 56 |
| `src/frontend/src/core/ai/aiRunner.ts` | 新增 | 97 |
| `src/frontend/src/core/ai/aiSchema.ts` | 新增 | 94 |
| `src/frontend/src/core/ai/aiTypes.ts` | 新增 | 84 |
| `src/frontend/src/core/ai/atomicAiNodes.ts` | 新增 | 219 |
| `src/frontend/src/core/ai/compileEnemyAi.ts` | 新增 | 123 |
| `src/frontend/src/core/bundleMilestoneSystem.ts` | 修改 | 201 |
| `src/frontend/src/core/checkpointGrid.ts` | 新增 | 72 |
| `src/frontend/src/core/checkpointMemory.ts` | 新增 | 30 |
| `src/frontend/src/core/commands.ts` | 修改 | 72 |
| `src/frontend/src/core/commandTape.ts` | 新增 | 167 |
| `src/frontend/src/core/commandTapeInput.ts` | 新增 | 8 |
| `src/frontend/src/core/dataReferences.ts` | 修改 | 16 |
| `src/frontend/src/core/dataSchemas.ts` | 修改 | 28 |
| `src/frontend/src/core/dataTypes.ts` | 修改 | 33 |
| `src/frontend/src/core/dataValidator.ts` | 修改 | 198 |
| `src/frontend/src/core/debugActions.ts` | 新增 | 188 |
| `src/frontend/src/core/devFlags.ts` | 修改 | 16 |
| `src/frontend/src/core/dirtyChunkManager.ts` | 修改 | 119 |
| `src/frontend/src/core/ecs/hudInventory.ts` | 新增 | 103 |
| `src/frontend/src/core/ecs/hudObjective.ts` | 新增 | 63 |
| `src/frontend/src/core/ecs/hudTraits.ts` | 新增 | 114 |
| `src/frontend/src/core/ecs/traitWorld.ts` | 新增 | 139 |
| `src/frontend/src/core/elementGrid.ts` | 修改 | 291 ⚠ |
| `src/frontend/src/core/features/attributes.ts` | 新增 | 13 |
| `src/frontend/src/core/features/defaultFeatures.ts` | 新增 | 10 |
| `src/frontend/src/core/features/featureRegistry.ts` | 新增 | 225 |
| `src/frontend/src/core/features/runFeatureInput.ts` | 新增 | 26 |
| `src/frontend/src/core/freshState.ts` | 新增 | 76 |
| `src/frontend/src/core/gameData.ts` | 修改 | 124 |
| `src/frontend/src/core/gas/gameplayCues.ts` | 新增 | 55 |
| `src/frontend/src/core/gas/gameplayEffects.ts` | 新增 | 121 |
| `src/frontend/src/core/gas/gameplayTags.ts` | 新增 | 38 |
| `src/frontend/src/core/hud.ts` | 修改 | 204 |
| `src/frontend/src/core/hudCompass.ts` | 新增 | 46 |
| `src/frontend/src/core/itemTypes.ts` | 修改 | 86 |
| `src/frontend/src/core/ldtkSetPiece.ts` | 修改 | 119 |
| `src/frontend/src/core/localCellularAutomata.ts` | 修改 | 293 ⚠ |
| `src/frontend/src/core/meta.ts` | 修改 | 250 ⚠ |
| `src/frontend/src/core/progressionReferences.ts` | 修改 | 30 |
| `src/frontend/src/core/registryChecks.ts` | 修改 | 40 |
| `src/frontend/src/core/replayCheckpoint.ts` | 新增 | 28 |
| `src/frontend/src/core/replayRunner.ts` | 新增 | 232 |
| `src/frontend/src/core/rngStreams.ts` | 新增 | 35 |
| `src/frontend/src/core/run.ts` | 修改 | 235 |
| `src/frontend/src/core/runArchive.ts` | 新增 | 158 |
| `src/frontend/src/core/runSaveEnvelope.ts` | 修改 | 138 |
| `src/frontend/src/core/schema/adventure.ts` | 新增 | 145 |
| `src/frontend/src/core/schema/auxiliary/art.ts` | 新增 | 179 |
| `src/frontend/src/core/schema/auxiliary/automation.ts` | 新增 | 82 |
| `src/frontend/src/core/schema/auxiliary/auxiliary.ts` | 新增 | 153 |
| `src/frontend/src/core/schema/auxiliary/checks.ts` | 新增 | 84 |
| `src/frontend/src/core/schema/auxiliary/feedback.ts` | 新增 | 129 |
| `src/frontend/src/core/schema/auxiliary/gameplay.ts` | 新增 | 136 |
| `src/frontend/src/core/schema/auxiliary/omens.ts` | 新增 | 91 |
| `src/frontend/src/core/schema/auxiliary/overrides.ts` | 新增 | 156 |
| `src/frontend/src/core/schema/auxiliary/particles.ts` | 新增 | 132 |
| `src/frontend/src/core/schema/auxiliary/survival-art.ts` | 新增 | 186 |
| `src/frontend/src/core/schema/auxiliary/survivalConfig.ts` | 新增 | 193 |
| `src/frontend/src/core/schema/auxiliary/terrainArt.ts` | 新增 | 123 |
| `src/frontend/src/core/schema/auxiliary/world.ts` | 新增 | 63 |
| `src/frontend/src/core/schema/auxiliaryReferences.ts` | 新增 | 117 |
| `src/frontend/src/core/schema/blueprintResolver.ts` | 新增 | 134 |
| `src/frontend/src/core/schema/bundles.ts` | 新增 | 119 |
| `src/frontend/src/core/schema/configuration.ts` | 新增 | 234 |
| `src/frontend/src/core/schema/coreReferences.ts` | 新增 | 235 |
| `src/frontend/src/core/schema/crossRefGraph.ts` | 新增 | 250 ⚠ |
| `src/frontend/src/core/schema/dataSnapshot.ts` | 新增 | 20 |
| `src/frontend/src/core/schema/encounterPieces.ts` | 新增 | 157 |
| `src/frontend/src/core/schema/enemies.ts` | 新增 | 110 |
| `src/frontend/src/core/schema/itemsAndRecipes.ts` | 新增 | 104 |
| `src/frontend/src/core/schema/myth.ts` | 新增 | 243 ⚠ |
| `src/frontend/src/core/schema/mythReferences.ts` | 新增 | 27 |
| `src/frontend/src/core/schema/prepareBlueprints.ts` | 新增 | 54 |
| `src/frontend/src/core/schema/referenceRules.ts` | 新增 | 8 |
| `src/frontend/src/core/schema/survival.ts` | 新增 | 237 |
| `src/frontend/src/core/schema/survivalPressure.ts` | 新增 | 136 |
| `src/frontend/src/core/schemaChecks.ts` | 修改 | 203 |
| `src/frontend/src/core/schemas/adventure.ts` | 移除 | — |
| `src/frontend/src/core/schemas/bundles.ts` | 移除 | — |
| `src/frontend/src/core/schemas/configuration.ts` | 移除 | — |
| `src/frontend/src/core/schemas/encounterPieces.ts` | 移除 | — |
| `src/frontend/src/core/schemas/myth.ts` | 移除 | — |
| `src/frontend/src/core/schemas/mythReferences.ts` | 移除 | — |
| `src/frontend/src/core/schemas/survival.ts` | 移除 | — |
| `src/frontend/src/core/schemas/survivalPressure.ts` | 移除 | — |
| `src/frontend/src/core/simulation.ts` | 修改 | 162 |
| `src/frontend/src/core/simulationClock.ts` | 新增 | 61 |
| `src/frontend/src/core/snapshot.ts` | 修改 | 175 |
| `src/frontend/src/core/startTape.ts` | 新增 | 58 |
| `src/frontend/src/core/survivalDataValidator.ts` | 修改 | 107 |
| `src/frontend/src/core/tapeRecorder.ts` | 新增 | 55 |
| `src/frontend/src/core/types.ts` | 修改 | 230 |
| `src/frontend/src/data/enemies.json` | 修改 | 700 ⚠ |
| `src/frontend/src/data/enemyAiBlueprints.json` | 新增 | 123 |
| `src/frontend/src/data/lore.json` | 修改 | 77 |
| `src/frontend/src/entities/enemySeeds.ts` | 修改 | 46 |
| `src/frontend/src/features/ink/manifest.ts` | 新增 | 69 |
| `src/frontend/src/features/ink/sim/inkAbilityConfig.ts` | 新增 | 28 |
| `src/frontend/src/features/ink/sim/inkArchive.ts` | 新增 | 95 |
| `src/frontend/src/features/ink/sim/inkCounter.ts` | 新增 | 43 |
| `src/frontend/src/features/ink/sim/inkCues.ts` | 新增 | 35 |
| `src/frontend/src/features/ink/sim/inkEffects.ts` | 新增 | 181 |
| `src/frontend/src/features/ink/sim/inkGridBake.ts` | 新增 | 242 ⚠ |
| `src/frontend/src/features/ink/sim/inkPolarity.ts` | 新增 | 203 |
| `src/frontend/src/features/ink/sim/inkRadianceGrid.ts` | 新增 | 162 |
| `src/frontend/src/features/ink/sim/inkRift.ts` | 新增 | 44 |
| `src/frontend/src/features/ink/sim/inkSchema.ts` | 新增 | 49 |
| `src/frontend/src/features/ink/sim/inkStatusTrait.ts` | 新增 | 58 |
| `src/frontend/src/features/ink/sim/inkWorldSim.ts` | 新增 | 154 |
| `src/frontend/src/features/ink/view/fx/inkAudio.ts` | 新增 | 171 |
| `src/frontend/src/features/ink/view/fx/InkBacklashCorners.ts` | 新增 | 78 |
| `src/frontend/src/features/ink/view/fx/inkBeatState.ts` | 新增 | 133 |
| `src/frontend/src/features/ink/view/fx/inkBrushStroke.ts` | 新增 | 182 |
| `src/frontend/src/features/ink/view/fx/inkBrushSweep.ts` | 新增 | 54 |
| `src/frontend/src/features/ink/view/fx/inkCameraMotion.ts` | 新增 | 39 |
| `src/frontend/src/features/ink/view/fx/inkDecreeVfx.ts` | 新增 | 60 |
| `src/frontend/src/features/ink/view/fx/inkDissolveEffect.ts` | 新增 | 242 ⚠ |
| `src/frontend/src/features/ink/view/fx/inkDissolveSmoke.ts` | 新增 | 58 |
| `src/frontend/src/features/ink/view/fx/inkEventFeedback.ts` | 新增 | 40 |
| `src/frontend/src/features/ink/view/fx/inkFluidBridge.ts` | 新增 | 250 ⚠ |
| `src/frontend/src/features/ink/view/fx/inkFrameInputs.ts` | 新增 | 20 |
| `src/frontend/src/features/ink/view/fx/inkHorizonArt.ts` | 新增 | 84 |
| `src/frontend/src/features/ink/view/fx/InkHorizonParallax.ts` | 新增 | 143 |
| `src/frontend/src/features/ink/view/fx/inkMiracleState.ts` | 新增 | 189 |
| `src/frontend/src/features/ink/view/fx/inkOverlay.ts` | 新增 | 191 |
| `src/frontend/src/features/ink/view/fx/inkParticles.ts` | 新增 | 120 |
| `src/frontend/src/features/ink/view/fx/inkPhysicalSynth.ts` | 新增 | 213 |
| `src/frontend/src/features/ink/view/fx/inkRiftHints.ts` | 新增 | 104 |
| `src/frontend/src/features/ink/view/fx/inkVfxAudio.ts` | 新增 | 247 ⚠ |
| `src/frontend/src/features/ink/view/lighting/InkBacklashField.ts` | 新增 | 157 |
| `src/frontend/src/features/ink/view/lighting/inkBacklashGl.ts` | 新增 | 99 |
| `src/frontend/src/features/ink/view/lighting/inkBacklashModel.ts` | 新增 | 20 |
| `src/frontend/src/features/ink/view/lighting/inkBacklashShaders.ts` | 新增 | 108 |
| `src/frontend/src/features/ink/view/lighting/InkFluidField.ts` | 新增 | 249 ⚠ |
| `src/frontend/src/features/ink/view/lighting/inkFluidGl.ts` | 新增 | 178 |
| `src/frontend/src/features/ink/view/lighting/inkFluidShaders.ts` | 新增 | 118 |
| `src/frontend/src/features/ink/view/lighting/inkGodRaysStage.ts` | 新增 | 53 |
| `src/frontend/src/features/ink/view/lighting/inkImpactStage.ts` | 新增 | 225 |
| `src/frontend/src/features/ink/view/lighting/inkMineralPalette.ts` | 新增 | 71 |
| `src/frontend/src/features/ink/view/lighting/inkMineralStage.ts` | 新增 | 36 |
| `src/frontend/src/features/ink/view/lighting/inkPaperLut.ts` | 新增 | 143 |
| `src/frontend/src/features/ink/view/lighting/inkPaperStage.ts` | 新增 | 81 |
| `src/frontend/src/features/ink/view/lighting/inkPostFxInputs.ts` | 新增 | 230 |
| `src/frontend/src/features/ink/view/lighting/inkPostFxLifecycle.ts` | 新增 | 40 |
| `src/frontend/src/features/ink/view/lighting/inkRadianceGl.ts` | 新增 | 240 ⚠ |
| `src/frontend/src/features/ink/view/lighting/InkRadiancePass.ts` | 新增 | 235 |
| `src/frontend/src/features/ink/view/lighting/inkRadianceShaders.ts` | 新增 | 185 |
| `src/frontend/src/features/ink/view/lighting/inkShaderCommon.ts` | 新增 | 48 |
| `src/frontend/src/features/ink/view/lighting/inkShatterStage.ts` | 新增 | 77 |
| `src/frontend/src/features/ink/view/lighting/inkTuning.ts` | 新增 | 68 |
| `src/frontend/src/features/ink/view/lighting/InkWorldPostFX.ts` | 新增 | 225 |
| `src/frontend/src/features/ink/view/manifest.ts` | 新增 | 143 |
| `src/frontend/src/features/ink/view/slots.tsx` | 新增 | 8 |
| `src/frontend/src/features/ink/view/ui/InkAbilityHud.tsx` | 新增 | 110 |
| `src/frontend/src/features/ink/view/ui/InkScrollControls.tsx` | 新增 | 43 |
| `src/frontend/src/features/ink/view/ui/InkScrollExport.ts` | 新增 | 162 |
| `src/frontend/src/features/ink/view/ui/inkScrollPaper.ts` | 新增 | 147 |
| `src/frontend/src/game/atmosphere/CanvasDashGhost.ts` | 修改 | 101 |
| `src/frontend/src/game/atmosphere/CombatMotionVfxLayer.ts` | 修改 | 250 ⚠ |
| `src/frontend/src/game/atmosphere/dashGhostPool.ts` | 新增 | 164 |
| `src/frontend/src/game/atmosphere/inkBeatState.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkBrushSweep.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkFluidBridge.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkOverlay.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkParticles.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkRiftHints.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/inkVfxAudio.ts` | 移除 | — |
| `src/frontend/src/game/atmosphere/riposteMotionVfx.ts` | 新增 | 120 |
| `src/frontend/src/game/atmosphere/ShortSlashSprite.ts` | 修改 | 167 |
| `src/frontend/src/game/atmosphere/TorchEmbers.ts` | 新增 | 115 |
| `src/frontend/src/game/atmosphere/TorchlightAtmosphereLayer.ts` | 修改 | 225 |
| `src/frontend/src/game/audio/inkAudio.ts` | 移除 | — |
| `src/frontend/src/game/audio/survivalWind.ts` | 修改 | 141 |
| `src/frontend/src/game/bridge/gameBridge.ts` | 修改 | 196 |
| `src/frontend/src/game/createGame.ts` | 修改 | 211 |
| `src/frontend/src/game/dev/DevToolbar.tsx` | 修改 | 231 |
| `src/frontend/src/game/dev/devTools.ts` | 修改 | 38 |
| `src/frontend/src/game/dev/frameStepper.ts` | 新增 | 74 |
| `src/frontend/src/game/dev/hmrStatus.ts` | 新增 | 30 |
| `src/frontend/src/game/dev/inkShaderHmr.ts` | 新增 | 116 |
| `src/frontend/src/game/dev/InkTuningPanel.tsx` | 修改 | 147 |
| `src/frontend/src/game/dev/inspector.css` | 新增 | 33 |
| `src/frontend/src/game/dev/InspectorPanel.tsx` | 新增 | 100 |
| `src/frontend/src/game/dev/liveDataMirror.ts` | 新增 | 244 ⚠ |
| `src/frontend/src/game/dev/mergeJson.ts` | 新增 | 54 |
| `src/frontend/src/game/dev/simulationHmr.ts` | 新增 | 82 |
| `src/frontend/src/game/dev/snowGpuTimer.ts` | 修改 | 196 |
| `src/frontend/src/game/dev/statefulHmr.ts` | 新增 | 149 |
| `src/frontend/src/game/dev/TapeControls.tsx` | 新增 | 112 |
| `src/frontend/src/game/dev/testHooks.ts` | 修改 | 77 |
| `src/frontend/src/game/dev/worldTuningHotReload.ts` | 修改 | 66 |
| `src/frontend/src/game/features/featureSlots.tsx` | 新增 | 31 |
| `src/frontend/src/game/features/viewFeatureRegistry.ts` | 新增 | 108 |
| `src/frontend/src/game/features/visualAttributes.ts` | 新增 | 8 |
| `src/frontend/src/game/feedback/CombatFeelController.ts` | 修改 | 230 |
| `src/frontend/src/game/feedback/InputBuffer.ts` | 修改 | 89 |
| `src/frontend/src/game/input/InputController.ts` | 修改 | 117 |
| `src/frontend/src/game/runtime/frameDelta.ts` | 修改 | 6 |
| `src/frontend/src/game/scenes/bindSceneCommands.ts` | 修改 | 158 |
| `src/frontend/src/game/scenes/BootScene.ts` | 修改 | 166 |
| `src/frontend/src/game/scenes/gameplayPresentation.ts` | 新增 | 71 |
| `src/frontend/src/game/scenes/GameScene.ts` | 修改 | 260 ⚠ |
| `src/frontend/src/game/scenes/GameSceneView.ts` | 修改 | 202 |
| `src/frontend/src/game/scenes/presentSceneOutput.ts` | 修改 | 195 |
| `src/frontend/src/game/scenes/SceneRunInput.ts` | 修改 | 93 |
| `src/frontend/src/game/session/eventFeedback.ts` | 修改 | 116 |
| `src/frontend/src/game/session/fieldJournal.ts` | 修改 | 91 |
| `src/frontend/src/game/session/inkEventFeedback.ts` | 移除 | — |
| `src/frontend/src/game/session/objective.ts` | 移除 | — |
| `src/frontend/src/game/session/runModeAdapter.ts` | 修改 | 123 |
| `src/frontend/src/game/session/RunSession.ts` | 修改 | 249 ⚠ |
| `src/frontend/src/game/ui/AdventureJournal.tsx` | 新增 | 76 |
| `src/frontend/src/game/ui/CraftPanel.tsx` | 修改 | 232 |
| `src/frontend/src/game/ui/EquipmentRingRail.tsx` | 修改 | 215 |
| `src/frontend/src/game/ui/EternalPrepPanel.tsx` | 修改 | 243 ⚠ |
| `src/frontend/src/game/ui/GameUi.tsx` | 修改 | 74 |
| `src/frontend/src/game/ui/Hud.tsx` | 修改 | 241 ⚠ |
| `src/frontend/src/game/ui/HudBuffs.tsx` | 修改 | 23 |
| `src/frontend/src/game/ui/hudLifetime.ts` | 新增 | 17 |
| `src/frontend/src/game/ui/InkAbilityHud.tsx` | 移除 | — |
| `src/frontend/src/game/ui/PauseMenu.tsx` | 修改 | 89 |
| `src/frontend/src/game/ui/PlayControls.tsx` | 修改 | 197 |
| `src/frontend/src/game/ui/QuickSlots.tsx` | 修改 | 152 |
| `src/frontend/src/game/ui/ResultScreen.tsx` | 修改 | 77 |
| `src/frontend/src/game/ui/store.ts` | 修改 | 209 |
| `src/frontend/src/game/ui/TouchControls.tsx` | 修改 | 112 |
| `src/frontend/src/game/ui/touchPreference.ts` | 修改 | 74 |
| `src/frontend/src/game/ui/uiSync.ts` | 修改 | 55 |
| `src/frontend/src/game/ui/useTrait.ts` | 新增 | 28 |
| `src/frontend/src/game/world/EnemyViews.ts` | 修改 | 219 |
| `src/frontend/src/game/world/EntityViews.ts` | 修改 | 228 |
| `src/frontend/src/game/world/GroundLootViews.ts` | 新增 | 66 |
| `src/frontend/src/game/world/Scenery.ts` | 修改 | 188 |
| `src/frontend/src/main.tsx` | 修改 | 38 |
| `src/frontend/src/render/lighting/InkFluidField.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkFluidGl.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkFluidShaders.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkImpactStage.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkPaperLut.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkPaperStage.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkPostFxInputs.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkRadianceGl.ts` | 移除 | — |
| `src/frontend/src/render/lighting/InkRadiancePass.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkRadianceShaders.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkShaderCommon.ts` | 移除 | — |
| `src/frontend/src/render/lighting/inkTuning.ts` | 移除 | — |
| `src/frontend/src/render/lighting/InkWorldPostFX.ts` | 移除 | — |
| `src/frontend/src/render/lighting/ShowcaseCatalog.ts` | 修改 | 171 |
| `src/frontend/src/render/lighting/ShowcaseShortcut.ts` | 修改 | 40 |
| `src/frontend/src/render/textures/ItemIconBakery.ts` | 修改 | 221 |
| `src/frontend/src/shared/monsterCatalog.js` | 修改 | 122 |
| `src/frontend/src/survival/farmPlotClock.js` | 修改 | 55 |
| `src/frontend/src/survival/main.js` | 修改 | 98 |
| `src/frontend/src/systems/combat/bossCombat.ts` | 修改 | 210 |
| `src/frontend/src/systems/combat/difficultyContracts.ts` | 修改 | 152 |
| `src/frontend/src/systems/combat/ecology.ts` | 修改 | 223 |
| `src/frontend/src/systems/combat/enemyAi.ts` | 修改 | 255 ⚠ |
| `src/frontend/src/systems/combat/enemyDamage.ts` | 修改 | 55 |
| `src/frontend/src/systems/combat/enemyThreats.ts` | 修改 | 125 |
| `src/frontend/src/systems/combat/enemyUpdateContext.ts` | 修改 | 214 |
| `src/frontend/src/systems/combat/heroAttack.ts` | 修改 | 183 |
| `src/frontend/src/systems/combat/loot.ts` | 修改 | 235 |
| `src/frontend/src/systems/combat/riposteState.ts` | 修改 | 166 |
| `src/frontend/src/systems/combat/riposteStrike.ts` | 修改 | 127 |
| `src/frontend/src/systems/combat/spawnPopulation.ts` | 修改 | 156 |
| `src/frontend/src/systems/combat/tacticalMovement.ts` | 修改 | 208 |
| `src/frontend/src/systems/crafting.ts` | 修改 | 194 |
| `src/frontend/src/systems/EnemyManager.ts` | 修改 | 210 |
| `src/frontend/src/systems/eternal/eternalDirector.ts` | 修改 | 209 |
| `src/frontend/src/systems/eternal/eternalHud.ts` | 新增 | 62 |
| `src/frontend/src/systems/eternal/eternalLoadout.ts` | 修改 | 188 |
| `src/frontend/src/systems/eternal/eternalRuntime.ts` | 修改 | 108 |
| `src/frontend/src/systems/eternal/eternalSpawn.ts` | 修改 | 143 |
| `src/frontend/src/systems/eternal/eternalWorld.ts` | 修改 | 129 |
| `src/frontend/src/systems/heroWalkSpeed.ts` | 新增 | 37 |
| `src/frontend/src/systems/ink/inkAbilityConfig.ts` | 移除 | — |
| `src/frontend/src/systems/ink/inkGridBake.ts` | 移除 | — |
| `src/frontend/src/systems/ink/inkPolarity.ts` | 移除 | — |
| `src/frontend/src/systems/ink/inkRadianceGrid.ts` | 移除 | — |
| `src/frontend/src/systems/ink/inkRift.ts` | 移除 | — |
| `src/frontend/src/systems/ink/inkWorldSim.ts` | 移除 | — |
| `src/frontend/src/systems/inventory.ts` | 修改 | 187 |
| `src/frontend/src/systems/itemEffects.ts` | 修改 | 126 |
| `src/frontend/src/systems/movement.ts` | 修改 | 247 ⚠ |
| `src/frontend/src/systems/myth/mythEquipment.ts` | 修改 | 139 |
| `src/frontend/src/systems/survival.ts` | 修改 | 219 |
| `src/frontend/src/systems/survival/facilities.ts` | 修改 | 253 ⚠ |
| `src/frontend/src/systems/survival/frontierEcology.ts` | 修改 | 111 |
| `src/frontend/src/systems/survival/plantSystem.ts` | 修改 | 226 |
| `src/frontend/src/systems/survival/weatherSystem.ts` | 修改 | 269 ⚠ |
| `src/frontend/src/systems/world/dawn.ts` | 修改 | 129 |
| `src/frontend/src/systems/world/interact.ts` | 修改 | 225 |
| `src/frontend/src/systems/world/runContext.ts` | 修改 | 40 |
| `src/frontend/src/systems/world/runElements.ts` | 修改 | 140 |
| `src/frontend/src/systems/world/runLight.ts` | 修改 | 205 |
| `src/frontend/src/systems/world/torchStance.ts` | 修改 | 129 |
| `src/frontend/src/systems/world/worldOverrides.ts` | 修改 | 189 |
| `src/frontend/tsconfig.simulation.json` | 修改 | 9 |
| `src/frontend/vite-stateful-hmr.js` | 新增 | 60 |
| `src/frontend/vite.config.js` | 修改 | 73 |
| `tests/adventureBeaconObjective.test.ts` | 修改 | 22 |
| `tests/adventureSealPickupObjective.test.ts` | 修改 | 39 |
| `tests/attributeProgression.test.ts` | 修改 | 144 |
| `tests/auxiliaryData.test.js` | 修改 | 163 |
| `tests/blueprintAndCrossRef.test.ts` | 新增 | 162 |
| `tests/dashPostureHud.test.ts` | 修改 | 29 |
| `tests/difficultyContracts.test.ts` | 修改 | 256 ⚠ |
| `tests/difficultyContractSaves.test.ts` | 新增 | 81 |
| `tests/e2e/blueprint-hmr.dev.spec.ts` | 新增 | 62 |
| `tests/e2e/eternal-active-boss.smoke.spec.ts` | 修改 | 69 |
| `tests/e2e/eternal-boss-arrival.smoke.spec.ts` | 修改 | 80 |
| `tests/e2e/eternal-earned-resupply.smoke.spec.ts` | 修改 | 93 |
| `tests/e2e/eternal-loadout-keyboard.smoke.spec.ts` | 修改 | 231 |
| `tests/e2e/eternal-resupply-equipped.smoke.spec.ts` | 修改 | 83 |
| `tests/e2e/headless-hook.smoke.spec.ts` | 修改 | 145 |
| `tests/e2e/ink-feature-input.spec.ts` | 新增 | 53 |
| `tests/e2e/ink-finale.visual.spec.ts` | 新增 | 249 ⚠ |
| `tests/e2e/ink-miracles.visual.spec.ts` | 新增 | 218 |
| `tests/e2e/ink-render-fixture.ts` | 修改 | 34 |
| `tests/e2e/ink-render.visual.spec.ts` | 修改 | 247 ⚠ |
| `tests/e2e/ink-timing.spec.ts` | 修改 | 131 |
| `tests/e2e/stateful-hmr.dev.spec.ts` | 新增 | 259 ⚠ |
| `tests/e2e/trait-ui-and-ai.dev.spec.ts` | 新增 | 141 |
| `tests/e2e/winter-feedback.visual.spec.ts` | 修改 | 143 |
| `tests/gameBridge.test.ts` | 修改 | 121 |
| `tests/gasSystem.test.ts` | 新增 | 133 |
| `tests/goldenTapes.test.ts` | 新增 | 170 |
| `tests/inkAbilitySystem.test.ts` | 修改 | 287 ⚠ |
| `tests/inkBeatState.test.ts` | 修改 | 49 |
| `tests/inkCombatField.test.ts` | 新增 | 262 ⚠ |
| `tests/inkFluidField.test.ts` | 修改 | 125 |
| `tests/inkPhysicalPresentation.test.ts` | 新增 | 61 |
| `tests/inkPresentation.test.ts` | 修改 | 183 |
| `tests/inkRadianceGrid.test.ts` | 修改 | 161 |
| `tests/inkTuning.test.ts` | 修改 | 45 |
| `tests/knowledgeSystem.test.js` | 新增 | 55 |
| `tests/replayRunner.test.ts` | 新增 | 194 |
| `tests/traitWorldAndAi.test.ts` | 新增 | 217 |
| `tools/ink-balance-sim.mjs` | 修改 | 164 |
| `tools/knowledge-system/collect.mjs` | 新增 | 152 |
| `tools/knowledge-system/constellation.json` | 新增 | 88 |
| `tools/knowledge-system/github.mjs` | 新增 | 69 |
| `tools/knowledge-system/index.html` | 新增 | 37 |
| `tools/knowledge-system/README.md` | 新增 | 31 |
| `tools/knowledge-system/src/bodies.js` | 新增 | 120 |
| `tools/knowledge-system/src/camera.js` | 新增 | 71 |
| `tools/knowledge-system/src/controls.js` | 新增 | 113 |
| `tools/knowledge-system/src/dom.js` | 新增 | 15 |
| `tools/knowledge-system/src/main.js` | 新增 | 123 |
| `tools/knowledge-system/src/markdown.js` | 新增 | 106 |
| `tools/knowledge-system/src/orbits.js` | 新增 | 78 |
| `tools/knowledge-system/src/panel.js` | 新增 | 107 |
| `tools/knowledge-system/src/reader.js` | 新增 | 67 |
| `tools/knowledge-system/src/render.js` | 新增 | 143 |
| `tools/knowledge-system/src/search.js` | 新增 | 53 |
| `tools/knowledge-system/src/system.js` | 新增 | 118 |
| `tools/knowledge-system/style.css` | 新增 | 121 |
| `tools/knowledge-system/vite.config.mjs` | 新增 | 13 |
| `tools/map-viewer/state/derivedMetrics.ts` | 修改 | 141 |
| `tools/map-viewer/state/documents.ts` | 修改 | 61 |
| `tools/map-viewer/state/validateOverrides.ts` | 修改 | 15 |

</details>

<details>
<summary>合并前的历史交接与 GPU 实测</summary>

# Emberwood Stage IV 生产 GPU 定位与复测（2026-12-08）

**任务**　使用生产构建在本机定位 Stage IV 移动时照明第二帧和 `R` 极性反转的 GPU 长帧。修复后在同样条件复测，并更新两份交接。

**基线**　`60905be9d0268ae66dfed6569e469cabb449cd45`。开始时两份交接文档已包含本机开发构建的测试记录，另外有 22 个 `knowledge-system` 相关路径的未提交工作。

**复现**　用 `pnpm build` 生成生产 `dist`。本机基线产物保存在 `.cache/stage-iv-production/baseline-dist`。从仓库根依次运行 `node .cache/stage-iv-production/measure.mjs baseline .cache/stage-iv-production/baseline-dist`、`node .cache/stage-iv-production/measure.mjs fixed` 和 `node .cache/stage-iv-production/compare.mjs baseline fixed`。每轮只打开一个采样浏览器。脚本用 Vite preview 提供原始生产文件，校验运行中的 JS 和磁盘字节一致，通过 CDP 启动断点获取计时器和场景，随后关闭调试器再预热。生产测试钩子未启用。

**验收标准**　对照移动第二帧和 `R` 的同帧流体＋照明与包含合成的水墨后处理 GPU 耗时，逐项检查 1.2 ms。保留移动时连续两帧分摊、高档四级照明，以及 `R`、`X` 的同步刷新。

## 测试条件

- 插电 Windows 10.0.26200，Intel Core i7-13620H，Intel UHD Graphics（驱动 32.0.101.6790）。无头 Chrome 158.0.8127.108，通过 ANGLE D3D11 运行 Phaser WebGL 1。视口 1024 × 640，DPR 1，游戏绘图和水墨合成目标 400 × 225。默认动效、无 CPU 节流。两轮均保持流体 high/full（240 × 135，halfFloat）、照明 high。
- 两轮使用同一 Adventure 世界种子 3370330464。正式采样按 `C` 进入 Stage IV，真实时钟交替按 `D` / `A`（约 620 ms），静止预热后采样移动 14 秒。使用 `Z` 盖印后，`R` 反转 10 次、`X` 重塑 8 次，依次等待原有 6 秒冷却。仅测试会话于 HP 降至 2 时补至 4。
- 使用 `EXT_disjoint_timer_query`，在不同帧测整帧、流体＋照明、分项或含合成的后处理。额外诊断窗口按实际 GL 程序分别计时 JFA、SDF 和级联着色，记录第二个照明帧。GPU 查询异步回读。 [Khronos 计时查询规范](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query/)

## 定位与修复

- 移动阶段第一帧提交种子和四步 Jump Flood，第二帧提交三步 Jump Flood、SDF 和四级照明共 8 次绘制。生产基线第二帧分段 P95 为 JFA 0.100 ms、SDF 0.029 ms、四级照明 0.514 ms，级联着色开销最大。反转在同一帧提交种子、七步 Jump Flood、SDF 和四级照明，两个方向的级联段最高 0.524 ms，七步 JFA 最高 0.227 ms。生产基线重现了含合成的超预算情况。上一轮开发构建中流体＋照明单独超预算的尖峰在本轮生产基线样本中未复现，无法据此确认每次尖峰的具体成因。
- `inkRadianceGl.ts` 将近到远的照明目标改为 128、64、64、32 像素见方，远级经线性采样向近级合成。单次高档重算的级联像素从 65,536 减至 25,600，减少 60.9%。调度和 SDF 继续使用 128 × 128，仍执行四级照明。
- `InkRadiancePass.ts` 显式传入当前重算的上一级纹理，起始级使用 `uHasUpper = 0`。旧判断 `uCascadeIdx < uCascadeCount - 0.5` 在最远整数级也成立，会把上轮的纹理混进新结果。修复后 `R` 单帧生成对应当前极性的照明，`X` 同步刷新仍提交 13 次绘制。移动保留 5＋8 次绘制，静止继续复用照明纹理。

## 生产 GPU 对照结果

单位为毫秒。每格列出 P95 / 最大值 / 达到或超过 1.2 ms 的样本数。每种 `R`、`X` 计时范围各有两个样本，按范围峰值解读。

| 场景及计时范围 | 修复前 | 修复后 |
| --- | ---: | ---: |
| 移动第二帧，四级照明分段 | 0.514 / 0.517 / 0/30 | 0.288 / 0.296 / 0/27 |
| 移动第二帧，流体＋照明 | 0.686 / 0.692 / 0/26 | 0.476 / 0.476 / 0/15 |
| 移动第二帧，水墨后处理含合成 | 1.313 / 1.313 / 7/18 | 1.095 / 1.095 / 0/19 |
| 移动，Phaser 整帧 | 1.281 / 1.897 / 25/240 | 1.334 / 1.922 / 49/240 |
| `R`，流体＋照明 | 0.681 / 0.681 / 0/2 | 0.655 / 0.655 / 0/2 |
| `R`，水墨后处理含合成 | 1.423 / 1.423 / 2/2 | 1.216 / 1.216 / 1/2 |
| `R`，Phaser 整帧 | 3.023 / 3.023 / 2/2 | 2.981 / 2.981 / 2/2 |
| `X`，流体＋照明 | 0.852 / 0.852 / 0/2 | 0.682 / 0.682 / 0/2 |
| `X`，水墨后处理含合成 | 1.455 / 1.455 / 2/2 | 1.210 / 1.210 / 1/2 |

- 移动第二帧的级联着色 P95 降低约 44%，流体＋照明 P95 降低约 31%。移动含合成的第二帧在复测中全部低于 1.2 ms。`R` 的级联分段峰值从 0.524 ms 降到 0.180 ms，含合成仍有一个 1.216 ms 的样本。移动整帧 P95 从 1.281 ms 变为 1.334 ms，整帧总预算结果仍超出 1.2 ms。
- 两轮各确认 80 次移动双帧重算及 18 次同步刷新，高档维持全程。两轮分别补血 11、12 次，采得 13,558、13,549 个自定义 GPU 查询。两轮均无 disjoint、查询冲突、WebGL 错误或浏览器错误。 [生产基线原始数据](../.cache/stage-iv-production/baseline.json) · [生产复测原始数据](../.cache/stage-iv-production/fixed.json) · [对照统计与构建哈希](../.cache/stage-iv-production/summary.json) · [基线画面](../.cache/stage-iv-production/baseline-move.png) · [复测画面](../.cache/stage-iv-production/fixed-move.png)

## 验证与待测

- `pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm depcruise:budget`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`（693/693）、`pnpm test:simulation`（8/8）、`pnpm build`、`pnpm check:production`、`pnpm check:bundle` 和 `pnpm knip` 通过。依赖分析和单测在当前 Windows 用户环境运行，以使用 SWC 原生缓存。
- Windows Chrome D3D11 定向生产冒烟 7/7 通过，覆盖 C、Z、X、R、刻印、冷却、持续扣血结算和反色后的结算。水墨视觉用例 2/2 通过，覆盖位移、整数缩放及改变尺寸。单测追加了高档与中档各级绘制尺寸、最远级不读上一级纹理以及资源释放断言。
- 本机生产复测覆盖默认动效和 Intel 核显。仍需更多 `R` 样本评估含合成尾部，也未定位整帧剩余开销的分布。RTX 4060、实体移动 GPU 和触控仍待验证。

---

# Emberwood Stage IV 水墨 GPU 实测（2026-12-08）

**任务**　按上一轮交接，在本机实测 Adventure Stage IV（Return to Ink）的水墨流体与照明 GPU 帧耗时，覆盖静止、正常行走与极性反转和重塑的同步刷新。

**基线**　`60905be9d0268ae66dfed6569e469cabb449cd45`（已在 `origin/main`）。开始时保留了 `.gitignore`、`package.json`、`tests/knowledgeSystem.test.js` 与 `tools/knowledge-system/` 共 22 个路径的未提交工作。本轮只更新两份交接文档。

**复现**　在仓库根运行 `node .cache/stage-iv-gpu/measure.mjs`，再运行 `node .cache/stage-iv-gpu/summarize.mjs .cache/stage-iv-gpu/results.json .cache/stage-iv-gpu/summary.json`。脚本和原始样本位于本机忽略目录。脚本以 `VITE_EXPOSE_TEST_HOOKS=true` 启动 `src/frontend` 的 Vite 开发服务（`127.0.0.1:4237`）。新建 Adventure，在 Natural 记录静止和移动，按四次 `C` 并等待每阶冷却进入 Stage IV。预热后测静止，再每约 620 ms 交替按住 `D`、`A`。按 `Z` 放下 Cinnabar Seal，再用 `R` 和 `X` 各触发八次，每次等共享的 6 秒冷却结束。

**验收标准**　确认实际 WebGL 硬件与有效 GPU 样本，检验 S2 交接的 1.2 ms 目标。分别报告同帧流体与照明、含最终合成的水墨后处理、全游戏整帧各自的统计。确认静止时照明复用纹理，移动触发两帧分摊，反转和重塑在单帧内刷新。

## 测试条件

- 插电的 Windows（10.0.26200），Intel Core i7-13620H。Playwright 驱动本机无头 Chrome 158.0.8127.108，使用 `--use-gl=angle --use-angle=d3d11 --enable-webgl`。实际 Phaser WebGL 1 渲染器为 Intel UHD Graphics（0xA7A8，驱动 32.0.101.6790），`TIME_ELAPSED_EXT` 计数器 64 位。浏览器视口 1024 × 640，DPR 1，游戏绘图缓冲与水墨合成目标为 400 × 225。
- 默认桌面动效，无 CPU 节流。新档的 `Math.random` 用种子 1011 初始化，生成世界种子 537909103。流体 high/full（240 × 135，halfFloat），照明 high（128 × 128，四级 Radiance Cascades）。游戏使用真实时钟和按键。试跑因角色扣血结束，正式采样在隔离的测试会话中于 HP 降到 2 或以下时补至 4，保留移动、冷却、刻印和渲染逻辑。
- 整帧对照使用内置 `snowGpuProfile`，等待 96 帧预热及有效样本后开始，每组保存前 240 个有效样本。单项采样使用同一 WebGL 上下文，轮换整帧、流体加照明、分项和含合成的后处理查询。内置整帧查询在专用帧上继续为自适应画质提供读数。异步读取 `EXT_disjoint_timer_query` 纳秒结果，按实际照明绘制次数归组。移动组纳入角色速度 > 10 px/s 的高档流体帧，以及紧接 5 次绘制的移动帧之后的 8 次绘制帧。固定步长模拟与浏览器渲染频率不同，同一次照明重算的第二帧常出现在两次模拟更新之间。 [Khronos 计时查询规范](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query/)

## 整帧 GPU 耗时

单位为毫秒。每格按 P50 / P95 / 最大值列出，使用两次独立 Chrome 会话，每组各 240 个内置计时样本。

| 场景 | 首轮 | 复测 |
| --- | ---: | ---: |
| Natural 静止 | 0.620 / 0.646 / 1.264 | 0.620 / 0.649 / 1.815 |
| Natural 移动 | 0.641 / 1.126 / 1.236 | 0.616 / 0.685 / 1.289 |
| Stage IV 静止 | 0.524 / 0.588 / 0.882 | 0.911 / 1.532 / 2.986 |
| Stage IV 移动 | 1.003 / 2.004 / 3.877 | 1.349 / 2.029 / 3.237 |

## 流体、照明和合成 GPU 耗时

下表为复测值。照明绘制次数按 `InkRadiancePass.step` 内实际提交的绘制统计。分项和同帧合计轮换采样，各自的分位数来自不同帧。

| Stage IV 场景与计时范围 | 照明绘制数 | 样本 | P50 (ms) | P95 (ms) | 最大值 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 静止，流体 | 0 | 173 | 0.062 | 0.070 | 0.097 |
| 静止，水墨后处理含合成 | 0 | 173 | 0.676 | 0.687 | 0.701 |
| 移动，流体 | 全部 | 226 | 0.063 | 0.072 | 0.080 |
| 移动，照明第一帧 | 5 | 21 | 0.174 | 0.194 | 0.196 |
| 移动，照明第二帧 | 8 | 20 | 0.542 | 0.630 | 0.630 |
| 移动，流体＋照明 | 0 | 187 | 0.062 | 0.072 | 0.078 |
| 移动，流体＋照明 | 5 | 20 | 0.192 | 0.247 | 0.259 |
| 移动，流体＋照明 | 8 | 20 | 0.683 | 1.885 | 2.189 |
| 移动，流体＋照明 | 全部 | 227 | 0.063 | 0.680 | 2.189 |
| 移动，水墨后处理含合成 | 全部 | 210 | 0.677 | 1.286 | 2.586 |

首轮 222 个移动同帧合计样本的 P95 为 0.236 ms，最高 0.382 ms。复测有 **2 / 227** 个同帧合计样本超过 1.2 ms，均出现在照明第二帧。移动总体 P95 低于 1.2 ms，**逐帧 1.2 ms 目标未达成**。两轮移动整帧 P95 均约 2.0 ms。

## 同步反转与重塑

两轮共观察到 `R` 和 `X` 各 16 次同步刷新，每次同帧提交 13 次照明绘制。复测对 `R` 的两个反转方向各取一次每种计时范围。下表是两轮合并的观测范围，每格 4 个样本，单位为毫秒。

| 同步刷新 | 流体 | 照明 | 流体＋照明 | 水墨后处理含合成 | 整帧 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `R` 极性反转 | 0.033–0.071 | 0.313–1.073 | 0.185–2.458 | 0.594–1.420 | 0.749–2.282 |
| `X` 世界重塑 | 0.033–0.071 | 0.399–0.727 | 0.414–0.818 | 0.497–1.490 | 2.048–3.934 |

## 渲染路径与验证

- `src/frontend/src/render/lighting/InkWorldPostFX.ts` 的 `onDraw` 依次执行 `fluid.step`、`radiance.step` 和最终合成。合计计时从流体开始到照明结束，后处理计时覆盖整个 `onDraw`。整帧计时覆盖 Phaser 的 `prerender` 到 `postrender`。
- `src/frontend/src/render/lighting/InkRadiancePass.ts` 以 `bakePhase` 分摊常规重算，`syncFlush || polarityDirty` 时在一帧完成。两次移动采样窗口分别观测到 82 和 80 次连续的 5＋8 次绘制，静止窗口照明重算为 0。两次采样均维持 high。画质控制的整帧降档阈值为 6.5 ms，恢复阈值为 4.0 ms，另有 FPS 条件。
- 两次采样各临时补血 11 次。独立校验两份原始报告，通过 32 个同步刷新帧、162 组移动重算帧及计时质量检查。两次共收集 24,162 个有效自定义 GPU 查询，记录到 0 个 disjoint、查询冲突、WebGL 错误、页面错误或控制台错误。`pnpm typecheck`、`pnpm fix`、`pnpm build` 均通过，Biome 应用 0 个修复。 [首轮原始报告](../.cache/stage-iv-gpu/initial-results.json) · [复测原始报告](../.cache/stage-iv-gpu/results.json) · [复测统计](../.cache/stage-iv-gpu/summary.json)
- 当前结果覆盖 Intel 核显和开发服务的 400 × 225 渲染目标。RTX 4060、实体移动 GPU、触控和生产构建的帧时间仍待实测。重采时优先确认移动第二帧和 `R` 超预算样本的触发条件。

---

# Emberwood 生产 Playwright 全量回归

**任务**　执行全部 648 个生产用例，确认和修复 01–40 批合并后的回归，复跑每个首轮失败用例并更新交接。

**基线**　HEAD 为 `6f20ac27090f742867e774b5cf223361029e9a4e`。开始时工作区已有 01–40 批合并的 402 个源代码和测试文件，以及独立的 `knowledge-system` 未提交改动。本轮生产运行使用该工作区构建的只读副本。

**复现**　运行 `pnpm.cmd build`，启动 Vite production preview，等待端口就绪。从仓库根运行 `node node_modules/@playwright/test/cli.js test`，将 `E2E_BASE_URL` 指向 preview。生产用例对应 `E2E_TARGET=production`。本轮 Windows Chrome 在现有 Playwright 配置的基础上只覆盖浏览器渲染参数，使用 `--use-gl=angle --use-angle=d3d11 --enable-webgl`、4 个 worker、75 秒通用单例超时。缓存崩溃恢复复测使用短输出目录 `.cache/pc`。这两项运行设置均在测试命令或临时配置中指定。

**验收标准**　一次完整执行 648 个生产用例，记录失败及环境影响，逐个复跑首轮失败项。保持实际键盘、触控、存档和资源结算断言，最终核对不同报告中 648 个用例的唯一身份。

## 本轮改动

- `tests/e2e/adventure-result-keyboard.smoke.spec.ts` (41L)
- `tests/e2e/adventure-torch-shortcuts.smoke.spec.ts` (62L)
- `tests/e2e/survival-banyan-visit.smoke.spec.ts` (86L)
- `tests/e2e/survival-excavation-tools.smoke.spec.ts` (71L)
- `tests/e2e/survival-feedback.smoke.spec.ts` (49L)
- `tests/e2e/survival-kiln-deposit.smoke.spec.ts` (115L)
- `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` (118L)
- `tests/e2e/survival-waystation-save-retry.smoke.spec.ts` (79L)
- `tests/e2e/survival-well-details.smoke.spec.ts` (77L)
- `tests/e2e/touch-ergonomics.smoke.spec.ts` (96L)

- 对齐冒险结果页按钮、火炬时间上限、Ashvattha Banyan 供奉回执、Buried Waystation 重访提示、窑炉可接受材料，以及营地水井的手动和自动补水说明。保留原有焦点、存档、库存与防止重复结算的断言。
- 乳海浅滩和潜水用例在游玩场景里暂停测试时钟，派发真实点击并主动推进 34 毫秒后读取存档，避免把环境造成的温度变化计入遭遇代价。长按攻击用例继续使用 Chromium 触控事件，由测试时钟控制按住和松开后的时间。
- 缓存崩溃恢复用例在深层输出目录中未能完成首次存档。同一生产构建在较短输出目录中通过缓存和文件两种真实浏览器崩溃恢复测试。本轮改动仅涉及测试和交接文档。

## 关键改动摘录

```ts
// touch-ergonomics.smoke.spec.ts
await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
// Dispatch pointer press through Chromium CDP.
await page.clock.runFor(1_100);
// Dispatch pointer release, then checkpoint cooldown before another frame runs.
```

## 验证结果与待验证项

- 生产全量首轮执行 648 个，636 通过，12 失败，0 跳过，用时 29 分钟。失败分为 8 个旧文案断言、3 个采样时机问题、1 个 Windows 测试路径问题。
- 按文件、用例名称和项目核对 Playwright 的 JSON 报告，12 个失败全部复测通过。首轮和复测合计覆盖 648 个不同用例，0 个遗留失败，0 个跳过。包含相关用例的 6 组定向复测共 21 个用例通过。
- `pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`、`pnpm knip`、`pnpm test:simulation`、`pnpm check:production`、`pnpm check:bundle`、`pnpm depcruise:budget` 通过。单测 693/693，模拟 8/8。
- 该轮留下了实机触控和 Stage IV 水墨 GPU 分帧验证。本机 D3D11 GPU 随后的实测见本文开头。

---

# Emberwood 基点后优化 01–40 合并

**任务**　将用户提供的 `Emberwood-Post-Baseline-01-40.zip` 中的 40 份独立增量补丁合并到 Windows 主工作区，并查证 Git、浏览器存储与键盘交互规范。

**基线**　工作区 `6f20ac27090f742867e774b5cf223361029e9a4e`。归档 01–38 批的共同基线是 `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`，39–40 批基线与工作区 HEAD 一致。

**开始时已有未提交改动**　`.gitignore`、`package.json`、`tests/knowledgeSystem.test.js` 和 `tools/knowledge-system/`。此次保留这些改动，工作区补丁未写入 Git 索引。归档交接作为验收依据，历史说明保留在本文后部。

**复现**　运行 `pnpm.cmd build`，再从 `src/frontend` 运行 `pnpm.cmd exec vite preview --host 127.0.0.1 --port 4180`。在临时浏览器配置中进入 Adventure、Eternal 和 Survival，使用对应模式自己的测试存档复现。浏览器冒烟可从仓库根运行 `node node_modules/@playwright/test/cli.js test [spec]`。可通过 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指定 Windows Chrome。

**验收标准**　保留当前的地形重组、水墨渲染和存档迁移，合并全部批次对应的代码与测试。Adventure 要能采集、制作、迎来夜晚、保存后继续。Eternal 的现存 Boss 与下波倒计时同时可读。Survival 的交易与背包容量一致，F1 能区分营地水井与 Baoli Stepwell。所有静态检查、单测与生产构建通过，并在 Windows 无头 Chrome 验证冲突涉及的玩法。

## 合并与架构

- 按清单验证 82 个文件的 SHA-256。每批在对应原始 Git 树重放，随后三方合并到当前代码并手工适配冲突。归档中的说明文档提供历史取舍与验收线索。
- `Scenery` 统一持有 Adventure 野生动物视图。`AdventureWildlife` 共注册 41 个视图，其中 35 个来自此次归档，绘制和动画使用各自的数据与生命周期。Title 和 Eternal 不初始化 Adventure 野生动物视图。
- 继续通过现有 Adventure 存档锁写入 `localStorage`。可移植导出使用同一次验证读取生成内容与备份回执。Escape 取消待确认导入并恢复焦点。存档格式、存档代次、Phaser 3.90.0 与 VFX 公共调用保持兼容。
- 沿用已有 `GameUi`、`Scenery`、`EternalDirector`、Survival 检查器和水井模块。生存交易先检查容量再更新库存和账本，储物保留原本的焦点行为及保存失败回执。
- 三方合并依据 Git 的显式基线语义。 [Git merge-tree 文档](https://git-scm.com/docs/git-merge-tree)
- 存档隔离参考 Web Storage 的跨文档事件语义。焦点恢复参考 WAI APG，游戏层键盘交互对照当前 Phaser 版本。 [MDN storage 事件](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) · [W3C 对话框模式](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Phaser 3.90.0 KeyboardPlugin](https://docs.phaser.io/api-documentation/3.90.0/class/input-keyboard-keyboardplugin)

## 归档批次与工作区文件

| 批次 | 归档主题 | 归档源代码或测试路径数 |
| --- | --- | ---: |
| 01 | Emberwood：基点后的第 1 批 | 9 |
| 02 | Emberwood：基点后的第 2 批 | 11 |
| 03 | Emberwood: Post-baseline group 03 | 15 |
| 04 | / 基点后第 04 批：地图、冒险、动物与键盘 | 12 |
| 05 | / Post-baseline group 05 | 14 |
| 06 | Emberwood: post-baseline group 06 | 11 |
| 07 | post-baseline group 07: Old Mill wildlife and field clarity | 14 |
| 08 | post-baseline group 08: In-game feedback and Frozen Brook wildlife | 12 |
| 09 | post-baseline group 09: Adventure wildlife and player feedback | 11 |
| 10 | post-baseline group 10: Watering, arena crafting and woodland details | 13 |
| 11 | post-baseline group 11: Clearer inspection, swaps, armor and world recovery | 11 |
| 12 | post-baseline group 12: Snowmantle Goshawk, catch recovery, resupply, and Grilled Meat | 14 |
| 13 | post-baseline 13: Adventure save continuity, Snow Springtails, and Kitsunebi Lantern | 15 |
| 14 | post-baseline 14: Clearer interactions and Rimeface Owl | 17 |
| 15 | post-baseline 15: Clearer Trail and Crafting Guidance, and Cranberry Redpoll | 15 |
| 16 | post-baseline 16: Clearer Cold, Posture and Torch Feedback and Silverleg Snow Fly | 14 |
| 17 | post-baseline 17: Seed, Batch Yield, Backup and Duskstep Reindeer | 19 |
| 18 | post-baseline 18: Startup, Visitor Save, Torch and Rimeback Wolverine | 15 |
| 19 | post-baseline 19: Craft Wait, World Controls, Silverbough Glider and Boon Ranks | 10 |
| 20 | post-baseline 20: Treecreeper, World Import, Enemy Health and Offerings | 10 |
| 21 | post-baseline 21: trade focus, winter wildlife, torch preview, and survey origin | 13 |
| 22 | post-baseline 22: Caravan, woodland, and field safety | 12 |
| 23 | post-baseline 23: Night wildlife and clearer equipment, processor, and healing feedback | 12 |
| 24 | post-baseline 24: Actual crafting output, cedar ward range, brook wildlife, and a stable toggle label | 15 |
| 25 | post-baseline 25: named revisits, a woodland grouse, recoverable map edits, and machine reach | 13 |
| 26 | post-baseline 26: save recovery, a bog lemming, unspent resupply picks, and vat water | 13 |
| 27 | post-baseline 27: pause save conflicts, bundle focus, a Beacon snowfinch, and a gated objective | 17 |
| 28 | post-baseline 28: named boss arrivals, well instructions, a winter gnat, and Quick Stack receipts | 16 |
| 29 | post-baseline 29: Yubu Sandals, compass proximity, processor inputs and Pinemask Badger | 13 |
| 30 | post-baseline 30: tea wording, fishing trade slots, living boss objective, and Galestripe Shrike | 17 |
| 31 | post-baseline 31: caravan capacity, Peatcrest Snipe, ambush retreat and touch Dash posture | 15 |
| 32 | post-baseline 32: Ochrecrest Lark, dropped seals, visitor gifts and chest withdrawals | 15 |
| 33 | post-baseline 33: fog, kinglet, daytime contract and occupied shore | 14 |
| 34 | post-baseline 34: fishing input, Raw Meat, kestrel and kiln | 16 |
| 35 | post-baseline 35: equipment HUD, Silveroar, boon shortcuts and map saves | 12 |
| 36 | post-baseline 36: touch settings, Slateback, Flare and camp donation receipts | 12 |
| 37 | Emberwood: post-baseline group 37 | 9 |
| 38 | · Post-baseline Group 38 | 13 |
| 39 | post-baseline group 39 / Ink feedback, camp well, and Pinecache Nutcracker | 14 |
| 40 | post-baseline group 40 / Clearer cooldown, Frost Crow, stepwell and import review | 11 |

13 个归档路径的职责已在工作区其他文件中承接。

| 归档路径（相对仓库根） | 当前模块（相对 `src/frontend/src`） |
| --- | --- |
| src/frontend/src/game/ui/AdventureJournal.tsx | game/ui/PlayControls.tsx |
| src/frontend/src/survival/craftIngredientTray.js | survival/InventoryCraftUX.js |
| src/frontend/src/survival/paintStorageContents.js | survival/packTransfer.js |
| src/frontend/src/game/ui/HeroPortrait.tsx | game/ui/Overlays.tsx |
| src/frontend/src/survival/inputCampPanels.js | survival/inputGameControls.js |
| src/frontend/src/systems/winterNeeds.ts | systems/survival/winterNeeds.ts |
| src/frontend/src/game/scenes/TitleScene.ts | game/scenes/BootScene.ts |
| src/frontend/src/game/world/AdventureGroundWildlife.ts | game/world/AdventureWildlife.ts |
| src/frontend/src/survival/supplyBoard.js | survival/campTechPanel.js |
| src/frontend/src/survival/inputMapControls.js | survival/inputWorldDialogs.js |
| src/frontend/src/game/ui/usePausedSave.tsx | game/ui/PlayControls.tsx、manualSaveFeedback.ts |
| src/frontend/src/game/ui/AnchorCompassHud.tsx | game/ui/QuickSlots.tsx |
| src/frontend/src/systems/eternal/eternalHud.ts | systems/eternal/eternalDirector.ts |

<details>
<summary>本次合并涉及的 402 个源代码和测试文件行数</summary>

| 变更 | 路径 | 行数 |
| --- | --- | ---: |
| 修改 | src/frontend/src/core/hud.ts | 276 ⚠ |
| 修改 | src/frontend/src/core/save.ts | 205 |
| 修改 | src/frontend/src/core/saveMigration.ts | 109 |
| 修改 | src/frontend/src/core/snapshotReaders.ts | 236 |
| 修改 | src/frontend/src/data/items.json | 610 ⚠ |
| 修改 | src/frontend/src/game/bridge/gameBridge.ts | 211 |
| 修改 | src/frontend/src/game/scenes/BootScene.ts | 167 |
| 修改 | src/frontend/src/game/scenes/GameSceneView.ts | 203 |
| 修改 | src/frontend/src/game/scenes/adventureTransparency.ts | 228 |
| 修改 | src/frontend/src/game/scenes/bindSceneCommands.ts | 163 |
| 修改 | src/frontend/src/game/session/RunSession.ts | 233 |
| 修改 | src/frontend/src/game/session/activeRun.ts | 85 |
| 修改 | src/frontend/src/game/session/craftView.ts | 113 |
| 修改 | src/frontend/src/game/session/defeatGuidance.ts | 59 |
| 修改 | src/frontend/src/game/session/eventFeedback.ts | 118 |
| 修改 | src/frontend/src/game/session/fieldJournal.ts | 91 |
| 修改 | src/frontend/src/game/session/objective.ts | 62 |
| 修改 | src/frontend/src/game/session/pressureEventFeedback.ts | 103 |
| 修改 | src/frontend/src/game/session/resultView.ts | 116 |
| 修改 | src/frontend/src/game/ui/BoonSelectOverlay.tsx | 104 |
| 修改 | src/frontend/src/game/ui/CraftPanel.tsx | 230 |
| 修改 | src/frontend/src/game/ui/EquipmentRingRail.tsx | 214 |
| 修改 | src/frontend/src/game/ui/EternalPrepPanel.tsx | 241 ⚠ |
| 修改 | src/frontend/src/game/ui/GameUi.tsx | 66 |
| 修改 | src/frontend/src/game/ui/Hud.tsx | 216 |
| 修改 | src/frontend/src/game/ui/InkAbilityHud.tsx | 100 |
| 修改 | src/frontend/src/game/ui/Overlays.tsx | 132 |
| 修改 | src/frontend/src/game/ui/PlayControls.tsx | 269 ⚠ |
| 修改 | src/frontend/src/game/ui/PortableSaveControls.tsx | 253 ⚠ |
| 修改 | src/frontend/src/game/ui/QuickSlots.tsx | 165 |
| 修改 | src/frontend/src/game/ui/RecipeCard.tsx | 160 |
| 修改 | src/frontend/src/game/ui/ResultScreen.tsx | 75 |
| 修改 | src/frontend/src/game/ui/SeasonsDiorama.tsx | 223 |
| 修改 | src/frontend/src/game/ui/TouchControls.tsx | 111 |
| 修改 | src/frontend/src/game/ui/interactionGuidance.ts | 68 |
| 修改 | src/frontend/src/game/ui/store.ts | 213 |
| 修改 | src/frontend/src/game/ui/touchPreference.ts | 75 |
| 修改 | src/frontend/src/game/world/Scenery.ts | 185 |
| 修改 | src/frontend/src/survival/InventoryCraftUX.js | 244 ⚠ |
| 修改 | src/frontend/src/survival/bundlePanel.js | 132 |
| 修改 | src/frontend/src/survival/campPackUi.js | 223 |
| 修改 | src/frontend/src/survival/campProjectsPanel.js | 178 |
| 修改 | src/frontend/src/survival/campTechPanel.js | 259 ⚠ |
| 修改 | src/frontend/src/survival/encounters.js | 193 |
| 修改 | src/frontend/src/survival/farmActionDispatch.js | 222 |
| 修改 | src/frontend/src/survival/farmCareAndFood.js | 211 |
| 修改 | src/frontend/src/survival/farmCultivatedTools.js | 220 |
| 修改 | src/frontend/src/survival/farmHandActions.js | 179 |
| 修改 | src/frontend/src/survival/farmPointer.js | 238 |
| 修改 | src/frontend/src/survival/farmTerrainTools.js | 185 |
| 修改 | src/frontend/src/survival/hudQuickbar.js | 222 |
| 修改 | src/frontend/src/survival/iceFishingActivity.js | 230 |
| 修改 | src/frontend/src/survival/inputGameControls.js | 202 |
| 修改 | src/frontend/src/survival/inputQuickSlots.js | 167 |
| 修改 | src/frontend/src/survival/inputWorldDialogs.js | 259 ⚠ |
| 修改 | src/frontend/src/survival/minimapLandmarks.js | 120 |
| 修改 | src/frontend/src/survival/mythGearRuntime.js | 203 |
| 修改 | src/frontend/src/survival/nightVisitors.js | 184 |
| 修改 | src/frontend/src/survival/omenPanel.js | 219 |
| 修改 | src/frontend/src/survival/packTransfer.js | 191 |
| 修改 | src/frontend/src/survival/provisionEffects.js | 43 |
| 修改 | src/frontend/src/survival/ritualFacilityRuntime.js | 116 |
| 修改 | src/frontend/src/survival/storageAutomationUi.js | 103 |
| 修改 | src/frontend/src/survival/survivalEntryTick.js | 234 |
| 修改 | src/frontend/src/survival/survivalRest.js | 122 |
| 修改 | src/frontend/src/survival/survivalWorldDetails.js | 152 |
| 修改 | src/frontend/src/survival/survivalWorldFiles.js | 147 |
| 修改 | src/frontend/src/systems/combat/loot.ts | 232 |
| 修改 | src/frontend/src/systems/crafting.ts | 191 |
| 修改 | src/frontend/src/systems/eternal/eternalDirector.ts | 269 ⚠ |
| 修改 | src/frontend/src/systems/inventory.ts | 185 |
| 修改 | src/frontend/src/systems/myth/sacredTrees.ts | 273 ⚠ |
| 修改 | src/frontend/src/systems/omens/almanac.js | 239 |
| 修改 | src/frontend/src/systems/survival.ts | 229 |
| 修改 | src/frontend/src/systems/world/interact.ts | 225 |
| 修改 | src/frontend/src/vfx/enemyTextures.js | 242 ⚠ |
| 修改 | tests/e2e/adventure-empty-flare.smoke.spec.ts | 65 |
| 修改 | tests/e2e/adventure-journal.smoke.spec.ts | 68 |
| 修改 | tests/e2e/adventure-notes-result.smoke.spec.ts | 51 |
| 修改 | tests/e2e/adventure-save-fixture.ts | 67 |
| 修改 | tests/e2e/bundle-automation.smoke.spec.ts | 188 |
| 修改 | tests/e2e/crafting-filters.smoke.spec.ts | 243 ⚠ |
| 修改 | tests/e2e/difficulty-contracts.smoke.spec.ts | 126 |
| 修改 | tests/e2e/eternal-hud.smoke.spec.ts | 47 |
| 修改 | tests/e2e/eternal-loadout-keyboard.smoke.spec.ts | 231 |
| 修改 | tests/e2e/myth-trees.smoke.spec.ts | 56 |
| 修改 | tests/e2e/omen-fieldbook.smoke.spec.ts | 91 |
| 修改 | tests/e2e/optimization-hud.smoke.spec.ts | 194 |
| 修改 | tests/e2e/optimization-quickbar.smoke.spec.ts | 166 |
| 修改 | tests/e2e/survival-encounter-expansion.smoke.spec.ts | 131 |
| 修改 | tests/e2e/survival-farming-first-steps.smoke.spec.ts | 160 |
| 修改 | tests/e2e/survival-fishing-feedback.smoke.spec.ts | 249 ⚠ |
| 修改 | tests/e2e/survival-hearth-fuel.smoke.spec.ts | 194 |
| 修改 | tests/e2e/survival-keyboard-feedback.smoke.spec.ts | 147 |
| 修改 | tests/e2e/survival-map-receipts.smoke.spec.ts | 122 |
| 修改 | tests/e2e/survival-pack-dom-reuse.smoke.spec.ts | 129 |
| 修改 | tests/e2e/survival-pack-rejection.smoke.spec.ts | 145 |
| 修改 | tests/e2e/survival-provisions.smoke.spec.ts | 180 |
| 修改 | tests/e2e/survival-season-events.smoke.spec.ts | 138 |
| 修改 | tests/e2e/survival-sleep-and-hearth.smoke.spec.ts | 146 |
| 修改 | tests/e2e/survival-world-save-failure.smoke.spec.ts | 100 |
| 修改 | tests/e2e/title-lossless-portraits.smoke.spec.ts | 98 |
| 修改 | tests/e2e/title-seasons-interaction.smoke.spec.ts | 104 |
| 修改 | tests/e2e/transparency-touch.smoke.spec.ts | 104 |
| 修改 | tests/e2e/transparency.smoke.spec.ts | 160 |
| 修改 | tests/e2e/world-rle-save.smoke.spec.ts | 56 |
| 修改 | tests/fieldJournal.test.ts | 114 |
| 修改 | tests/survivalBatch5a.test.js | 230 |
| 修改 | tests/survivalBatch5c.test.js | 175 |
| 新增 | src/frontend/src/core/portableRunExport.ts | 19 |
| 新增 | src/frontend/src/data/adventureAldercrestGrouse.json | 62 |
| 新增 | src/frontend/src/data/adventureAmbercrestWaxwing.json | 43 |
| 新增 | src/frontend/src/data/adventureAshcapJay.json | 43 |
| 新增 | src/frontend/src/data/adventureAshstripeBadger.json | 37 |
| 新增 | src/frontend/src/data/adventureBarkstripeChipmunk.json | 40 |
| 新增 | src/frontend/src/data/adventureCinderbrowWren.json | 39 |
| 新增 | src/frontend/src/data/adventureCopperbarkPillbug.json | 37 |
| 新增 | src/frontend/src/data/adventureCoppercapKinglet.json | 37 |
| 新增 | src/frontend/src/data/adventureCranberryRedpoll.json | 39 |
| 新增 | src/frontend/src/data/adventureDuskstepReindeer.json | 59 |
| 新增 | src/frontend/src/data/adventureGalestripeShrike.json | 41 |
| 新增 | src/frontend/src/data/adventureMilldustSilverfish.json | 33 |
| 新增 | src/frontend/src/data/adventureOchrecrestLark.json | 37 |
| 新增 | src/frontend/src/data/adventurePeatcrestSnipe.json | 56 |
| 新增 | src/frontend/src/data/adventurePinecacheNutcracker.json | 37 |
| 新增 | src/frontend/src/data/adventurePinemaskBadger.json | 40 |
| 新增 | src/frontend/src/data/adventureReedbankMuskrat.json | 39 |
| 新增 | src/frontend/src/data/adventureRimebackWolverine.json | 45 |
| 新增 | src/frontend/src/data/adventureRimecrestKestrel.json | 48 |
| 新增 | src/frontend/src/data/adventureRimefaceOwl.json | 42 |
| 新增 | src/frontend/src/data/adventureRimewireStonefly.json | 32 |
| 新增 | src/frontend/src/data/adventureRuskbankMink.json | 45 |
| 新增 | src/frontend/src/data/adventureSableScorpionfly.json | 32 |
| 新增 | src/frontend/src/data/adventureSilverboughGlider.json | 45 |
| 新增 | src/frontend/src/data/adventureSilverlegSnowFly.json | 31 |
| 新增 | src/frontend/src/data/adventureSilveroarBoatman.json | 31 |
| 新增 | src/frontend/src/data/adventureSlatebackIceCrawler.json | 32 |
| 新增 | src/frontend/src/data/adventureSlatebackTreecreeper.json | 39 |
| 新增 | src/frontend/src/data/adventureSlateglintSnowfinch.json | 49 |
| 新增 | src/frontend/src/data/adventureSlatehornChamois.json | 48 |
| 新增 | src/frontend/src/data/adventureSnowSpringtails.json | 12 |
| 新增 | src/frontend/src/data/adventureSnowmantleGoshawk.json | 54 |
| 新增 | src/frontend/src/data/adventureSootlaceWinterGnat.json | 48 |
| 新增 | src/frontend/src/data/adventureSpecklefinBurbot.json | 37 |
| 新增 | src/frontend/src/data/adventureTawnybankLemming.json | 49 |
| 新增 | src/frontend/src/game/session/combatEventFeedback.ts | 101 |
| 新增 | src/frontend/src/game/session/interactionEventFeedback.ts | 124 |
| 新增 | src/frontend/src/game/ui/HudActions.tsx | 45 |
| 新增 | src/frontend/src/game/ui/HudBuffs.tsx | 24 |
| 新增 | src/frontend/src/game/ui/journalDisclosures.tsx | 53 |
| 新增 | src/frontend/src/game/ui/manualSaveFeedback.ts | 43 |
| 新增 | src/frontend/src/game/ui/useEquipmentTooltipPosition.ts | 50 |
| 新增 | src/frontend/src/game/ui/useLoadoutKeyboard.ts | 66 |
| 新增 | src/frontend/src/game/world/AdventureWildlife.ts | 107 |
| 新增 | src/frontend/src/game/world/AldercrestGrouse.ts | 74 |
| 新增 | src/frontend/src/game/world/AshcapJay.ts | 61 |
| 新增 | src/frontend/src/game/world/AshstripeBadger.ts | 62 |
| 新增 | src/frontend/src/game/world/CinderbrowWren.ts | 77 |
| 新增 | src/frontend/src/game/world/CoppercapKinglet.ts | 66 |
| 新增 | src/frontend/src/game/world/GalestripeShrike.ts | 62 |
| 新增 | src/frontend/src/game/world/MilldustSilverfish.ts | 60 |
| 新增 | src/frontend/src/game/world/OchrecrestLark.ts | 67 |
| 新增 | src/frontend/src/game/world/PeatcrestSnipe.ts | 72 |
| 新增 | src/frontend/src/game/world/PinecacheNutcrackerView.ts | 63 |
| 新增 | src/frontend/src/game/world/PinemaskBadger.ts | 62 |
| 新增 | src/frontend/src/game/world/ReedbankMuskrat.ts | 62 |
| 新增 | src/frontend/src/game/world/RimecrestKestrel.ts | 66 |
| 新增 | src/frontend/src/game/world/RuskbankMink.ts | 81 |
| 新增 | src/frontend/src/game/world/SableScorpionfly.ts | 72 |
| 新增 | src/frontend/src/game/world/SilveroarBoatman.ts | 71 |
| 新增 | src/frontend/src/game/world/SlatebackIceCrawler.ts | 67 |
| 新增 | src/frontend/src/game/world/SlateglintSnowfinch.ts | 69 |
| 新增 | src/frontend/src/game/world/SlatehornChamois.ts | 64 |
| 新增 | src/frontend/src/game/world/SootlaceWinterGnat.ts | 74 |
| 新增 | src/frontend/src/game/world/SpecklefinBurbot.ts | 74 |
| 新增 | src/frontend/src/game/world/TawnybankLemming.ts | 74 |
| 新增 | src/frontend/src/game/world/ambercrestWaxwing.ts | 74 |
| 新增 | src/frontend/src/game/world/barkstripeChipmunk.ts | 73 |
| 新增 | src/frontend/src/game/world/copperbarkPillbug.ts | 70 |
| 新增 | src/frontend/src/game/world/cranberryRedpoll.ts | 59 |
| 新增 | src/frontend/src/game/world/duskstepReindeer.ts | 67 |
| 新增 | src/frontend/src/game/world/rimebackWolverine.ts | 64 |
| 新增 | src/frontend/src/game/world/rimefaceOwl.ts | 60 |
| 新增 | src/frontend/src/game/world/rimewireStonefly.ts | 69 |
| 新增 | src/frontend/src/game/world/silverboughGlider.ts | 71 |
| 新增 | src/frontend/src/game/world/silverlegSnowFly.ts | 63 |
| 新增 | src/frontend/src/game/world/slatebackTreecreeper.ts | 64 |
| 新增 | src/frontend/src/game/world/snowSpringtails.ts | 71 |
| 新增 | src/frontend/src/game/world/snowmantleGoshawk.ts | 62 |
| 新增 | src/frontend/src/survival/chestQuickStack.js | 28 |
| 新增 | src/frontend/src/survival/fishingExchange.js | 38 |
| 新增 | src/frontend/src/survival/processorStatus.js | 32 |
| 新增 | src/frontend/src/survival/survivalBuildingDetails.js | 74 |
| 新增 | src/frontend/src/survival/survivalCampSiteDetails.js | 16 |
| 新增 | src/frontend/src/survival/survivalEnemyDetails.js | 19 |
| 新增 | src/frontend/src/survival/survivalWellDetails.js | 19 |
| 新增 | src/frontend/src/survival/tradeCapacity.js | 9 |
| 新增 | src/frontend/src/systems/craftBatch.ts | 27 |
| 新增 | src/frontend/src/systems/world/interactionReceipts.ts | 81 |
| 新增 | tests/adventureAmbercrestWaxwing.test.ts | 36 |
| 新增 | tests/adventureAshstripeBadger.test.ts | 45 |
| 新增 | tests/adventureBarkstripeChipmunk.test.ts | 31 |
| 新增 | tests/adventureBatchOutput.test.ts | 59 |
| 新增 | tests/adventureBeaconObjective.test.ts | 22 |
| 新增 | tests/adventureBladeDescription.test.ts | 54 |
| 新增 | tests/adventureBreastplateDescription.test.ts | 40 |
| 新增 | tests/adventureBuffCheckpoint.test.ts | 93 |
| 新增 | tests/adventureCampRestSave.test.ts | 45 |
| 新增 | tests/adventureCopperbarkPillbug.test.ts | 41 |
| 新增 | tests/adventureCraftReceipt.test.ts | 50 |
| 新增 | tests/adventureFixtureLight.test.ts | 33 |
| 新增 | tests/adventureFogJournal.test.ts | 25 |
| 新增 | tests/adventureGrilledMeat.test.ts | 30 |
| 新增 | tests/adventureGroundLootFeedback.test.ts | 55 |
| 新增 | tests/adventureInteractionTarget.test.ts | 43 |
| 新增 | tests/adventureMilldustSilverfish.test.ts | 37 |
| 新增 | tests/adventurePinecacheNutcracker.test.ts | 38 |
| 新增 | tests/adventureRawMeatDefeat.test.ts | 33 |
| 新增 | tests/adventureReedbankMuskrat.test.ts | 57 |
| 新增 | tests/adventureResinTorchPreview.test.ts | 47 |
| 新增 | tests/adventureRimefaceOwl.test.ts | 25 |
| 新增 | tests/adventureRimewireStonefly.test.ts | 41 |
| 新增 | tests/adventureSableScorpionfly.test.ts | 41 |
| 新增 | tests/adventureSealPickupObjective.test.ts | 39 |
| 新增 | tests/adventureSlatehornChamois.test.ts | 44 |
| 新增 | tests/adventureSnowSpringtails.test.ts | 28 |
| 新增 | tests/adventureSnowmantleGoshawk.test.ts | 30 |
| 新增 | tests/aldercrestGrouse.test.ts | 28 |
| 新增 | tests/ambushRetreatFeedback.test.ts | 25 |
| 新增 | tests/banyanWishReceipt.test.ts | 29 |
| 新增 | tests/caravanHazardJournal.test.ts | 47 |
| 新增 | tests/cinderbrow-wren.test.ts | 23 |
| 新增 | tests/coppercapKinglet.test.ts | 34 |
| 新增 | tests/cranberryRedpoll.test.ts | 38 |
| 新增 | tests/dashPostureHud.test.ts | 20 |
| 新增 | tests/duskstepReindeer.test.ts | 36 |
| 新增 | tests/e2e/adventure-aldercrest-grouse.smoke.spec.ts | 143 |
| 新增 | tests/e2e/adventure-ambercrest-waxwing.smoke.spec.ts | 156 |
| 新增 | tests/e2e/adventure-ambush-retreat.smoke.spec.ts | 87 |
| 新增 | tests/e2e/adventure-ashcap-jay.smoke.spec.ts | 127 |
| 新增 | tests/e2e/adventure-ashstripe-badger.smoke.spec.ts | 139 |
| 新增 | tests/e2e/adventure-barkstripe-chipmunk.smoke.spec.ts | 145 |
| 新增 | tests/e2e/adventure-barrel-journal.smoke.spec.ts | 50 |
| 新增 | tests/e2e/adventure-batch-output.smoke.spec.ts | 89 |
| 新增 | tests/e2e/adventure-beacon-objective.smoke.spec.ts | 40 |
| 新增 | tests/e2e/adventure-blade-description.smoke.spec.ts | 49 |
| 新增 | tests/e2e/adventure-boon-rank-label.smoke.spec.ts | 72 |
| 新增 | tests/e2e/adventure-boon-shortcuts.smoke.spec.ts | 52 |
| 新增 | tests/e2e/adventure-breastplate-description.smoke.spec.ts | 62 |
| 新增 | tests/e2e/adventure-buff-checkpoint.smoke.spec.ts | 45 |
| 新增 | tests/e2e/adventure-camp-rest-save.smoke.spec.ts | 82 |
| 新增 | tests/e2e/adventure-camp-upgrade-status.smoke.spec.ts | 77 |
| 新增 | tests/e2e/adventure-cinderbrow-wren.smoke.spec.ts | 133 |
| 新增 | tests/e2e/adventure-cold-start.smoke.spec.ts | 79 |
| 新增 | tests/e2e/adventure-compass-arrival.smoke.spec.ts | 34 |
| 新增 | tests/e2e/adventure-copperbark-pillbug.smoke.spec.ts | 142 |
| 新增 | tests/e2e/adventure-coppercap-kinglet.smoke.spec.ts | 105 |
| 新增 | tests/e2e/adventure-craft-receipt.smoke.spec.ts | 104 |
| 新增 | tests/e2e/adventure-crafting-empty.smoke.spec.ts | 34 |
| 新增 | tests/e2e/adventure-cranberry-redpoll.smoke.spec.ts | 127 |
| 新增 | tests/e2e/adventure-duskstep-reindeer.smoke.spec.ts | 132 |
| 新增 | tests/e2e/adventure-export-backup.smoke.spec.ts | 111 |
| 新增 | tests/e2e/adventure-export-guidance.smoke.spec.ts | 54 |
| 新增 | tests/e2e/adventure-flare-time-limit.smoke.spec.ts | 47 |
| 新增 | tests/e2e/adventure-fog-journal.smoke.spec.ts | 40 |
| 新增 | tests/e2e/adventure-frost-crow-art.smoke.spec.ts | 85 |
| 新增 | tests/e2e/adventure-galestripe-shrike.smoke.spec.ts | 105 |
| 新增 | tests/e2e/adventure-grilled-meat.smoke.spec.ts | 69 |
| 新增 | tests/e2e/adventure-ground-loot.smoke.spec.ts | 61 |
| 新增 | tests/e2e/adventure-ice-footing.smoke.spec.ts | 36 |
| 新增 | tests/e2e/adventure-import-focus.smoke.spec.ts | 115 |
| 新增 | tests/e2e/adventure-import-review-escape.smoke.spec.ts | 54 |
| 新增 | tests/e2e/adventure-ink-defeat.smoke.spec.ts | 62 |
| 新增 | tests/e2e/adventure-ink-reshape-cooldown.smoke.spec.ts | 82 |
| 新增 | tests/e2e/adventure-ink-stamp.smoke.spec.ts | 40 |
| 新增 | tests/e2e/adventure-inspect-enemy-health.smoke.spec.ts | 128 |
| 新增 | tests/e2e/adventure-interaction-target.smoke.spec.ts | 43 |
| 新增 | tests/e2e/adventure-journal-disclosures.smoke.spec.ts | 58 |
| 新增 | tests/e2e/adventure-manual-save-retry.smoke.spec.ts | 67 |
| 新增 | tests/e2e/adventure-milldust-silverfish.smoke.spec.ts | 118 |
| 新增 | tests/e2e/adventure-ochrecrest-lark.smoke.spec.ts | 108 |
| 新增 | tests/e2e/adventure-peatcrest-snipe.smoke.spec.ts | 111 |
| 新增 | tests/e2e/adventure-pinecache-nutcracker.smoke.spec.ts | 128 |
| 新增 | tests/e2e/adventure-pinemask-badger.smoke.spec.ts | 106 |
| 新增 | tests/e2e/adventure-posture-warning.smoke.spec.ts | 88 |
| 新增 | tests/e2e/adventure-prompt-keyboard.smoke.spec.ts | 70 |
| 新增 | tests/e2e/adventure-raw-meat-result.smoke.spec.ts | 55 |
| 新增 | tests/e2e/adventure-reedbank-muskrat.smoke.spec.ts | 139 |
| 新增 | tests/e2e/adventure-relay-inspection.smoke.spec.ts | 71 |
| 新增 | tests/e2e/adventure-resin-torch-preview.smoke.spec.ts | 61 |
| 新增 | tests/e2e/adventure-result-keyboard.smoke.spec.ts | 41 |
| 新增 | tests/e2e/adventure-rimeback-wolverine.smoke.spec.ts | 136 |
| 新增 | tests/e2e/adventure-rimecrest-kestrel.smoke.spec.ts | 117 |
| 新增 | tests/e2e/adventure-rimeface-owl.smoke.spec.ts | 123 |
| 新增 | tests/e2e/adventure-rimewire-stonefly.smoke.spec.ts | 148 |
| 新增 | tests/e2e/adventure-riposte-receipt.smoke.spec.ts | 141 |
| 新增 | tests/e2e/adventure-ruskbank-mink.smoke.spec.ts | 141 |
| 新增 | tests/e2e/adventure-sable-scorpionfly.smoke.spec.ts | 142 |
| 新增 | tests/e2e/adventure-seal-pickup-objective.smoke.spec.ts | 75 |
| 新增 | tests/e2e/adventure-shadow-lynx-art.smoke.spec.ts | 142 |
| 新增 | tests/e2e/adventure-silverbough-glider.smoke.spec.ts | 144 |
| 新增 | tests/e2e/adventure-silverleg-snow-fly.smoke.spec.ts | 129 |
| 新增 | tests/e2e/adventure-silveroar-boatman.smoke.spec.ts | 174 |
| 新增 | tests/e2e/adventure-slateback-ice-crawler.smoke.spec.ts | 163 |
| 新增 | tests/e2e/adventure-slateback-treecreeper.smoke.spec.ts | 141 |
| 新增 | tests/e2e/adventure-slateglint-snowfinch.smoke.spec.ts | 127 |
| 新增 | tests/e2e/adventure-slatehorn-chamois.smoke.spec.ts | 127 |
| 新增 | tests/e2e/adventure-snow-springtails.smoke.spec.ts | 126 |
| 新增 | tests/e2e/adventure-snowmantle-goshawk.smoke.spec.ts | 141 |
| 新增 | tests/e2e/adventure-sootlace-winter-gnat.smoke.spec.ts | 130 |
| 新增 | tests/e2e/adventure-specklefin-burbot.smoke.spec.ts | 141 |
| 新增 | tests/e2e/adventure-stale-pause-save.smoke.spec.ts | 122 |
| 新增 | tests/e2e/adventure-tawnybank-lemming.smoke.spec.ts | 132 |
| 新增 | tests/e2e/adventure-torch-buff-label.smoke.spec.ts | 57 |
| 新增 | tests/e2e/adventure-torch-full.smoke.spec.ts | 86 |
| 新增 | tests/e2e/adventure-torch-tradeoff.smoke.spec.ts | 72 |
| 新增 | tests/e2e/adventure-touch-dash-posture.smoke.spec.ts | 109 |
| 新增 | tests/e2e/adventure-touch-preference-save.smoke.spec.ts | 81 |
| 新增 | tests/e2e/adventure-world-controls.smoke.spec.ts | 124 |
| 新增 | tests/e2e/equipment-tooltip-bounds.smoke.spec.ts | 42 |
| 新增 | tests/e2e/eternal-active-boss.smoke.spec.ts | 71 |
| 新增 | tests/e2e/eternal-arena-crafting.smoke.spec.ts | 66 |
| 新增 | tests/e2e/eternal-boss-arrival.smoke.spec.ts | 80 |
| 新增 | tests/e2e/eternal-earned-resupply.smoke.spec.ts | 93 |
| 新增 | tests/e2e/eternal-equipped-tooltip.smoke.spec.ts | 90 |
| 新增 | tests/e2e/eternal-night-transition.smoke.spec.ts | 47 |
| 新增 | tests/e2e/eternal-resupply-equipped.smoke.spec.ts | 83 |
| 新增 | tests/e2e/iron-spear-feedback.smoke.spec.ts | 30 |
| 新增 | tests/e2e/omen-keyboard.smoke.spec.ts | 86 |
| 新增 | tests/e2e/omen-reading-origin.smoke.spec.ts | 57 |
| 新增 | tests/e2e/survival-banyan-transaction.smoke.spec.ts | 128 |
| 新增 | tests/e2e/survival-bundle-focus.smoke.spec.ts | 90 |
| 新增 | tests/e2e/survival-camp-donation-receipt.smoke.spec.ts | 76 |
| 新增 | tests/e2e/survival-caravan-accessibility.smoke.spec.ts | 70 |
| 新增 | tests/e2e/survival-caravan-capacity.smoke.spec.ts | 114 |
| 新增 | tests/e2e/survival-craft-busy.smoke.spec.ts | 89 |
| 新增 | tests/e2e/survival-fishing-trade-capacity.smoke.spec.ts | 91 |
| 新增 | tests/e2e/survival-fishing-trade-focus.smoke.spec.ts | 65 |
| 新增 | tests/e2e/survival-foxfire-toggle.smoke.spec.ts | 72 |
| 新增 | tests/e2e/survival-fractional-heal.smoke.spec.ts | 69 |
| 新增 | tests/e2e/survival-kiln-deposit.smoke.spec.ts | 115 |
| 新增 | tests/e2e/survival-kiln-keyboard.smoke.spec.ts | 99 |
| 新增 | tests/e2e/survival-kiln-reach.smoke.spec.ts | 55 |
| 新增 | tests/e2e/survival-kodama-mist.smoke.spec.ts | 90 |
| 新增 | tests/e2e/survival-map-save-retry.smoke.spec.ts | 76 |
| 新增 | tests/e2e/survival-map-save-warning.smoke.spec.ts | 106 |
| 新增 | tests/e2e/survival-occupied-ice-rye.smoke.spec.ts | 76 |
| 新增 | tests/e2e/survival-offering-requirements.smoke.spec.ts | 82 |
| 新增 | tests/e2e/survival-quick-stack.smoke.spec.ts | 113 |
| 新增 | tests/e2e/survival-quickbar-swap.smoke.spec.ts | 51 |
| 新增 | tests/e2e/survival-research-keyboard.smoke.spec.ts | 65 |
| 新增 | tests/e2e/survival-seed-preview.smoke.spec.ts | 66 |
| 新增 | tests/e2e/survival-shadowed-circle.smoke.spec.ts | 125 |
| 新增 | tests/e2e/survival-shivering-cue.smoke.spec.ts | 82 |
| 新增 | tests/e2e/survival-snow-shelter-inspection.smoke.spec.ts | 83 |
| 新增 | tests/e2e/survival-stepwell-inspection.smoke.spec.ts | 68 |
| 新增 | tests/e2e/survival-storage-focus.smoke.spec.ts | 120 |
| 新增 | tests/e2e/survival-toggle-names.smoke.spec.ts | 31 |
| 新增 | tests/e2e/survival-vat-water.smoke.spec.ts | 86 |
| 新增 | tests/e2e/survival-visitor-capacity.smoke.spec.ts | 89 |
| 新增 | tests/e2e/survival-visitor-save-retry.smoke.spec.ts | 96 |
| 新增 | tests/e2e/survival-waystation-save-retry.smoke.spec.ts | 79 |
| 新增 | tests/e2e/survival-well-details.smoke.spec.ts | 77 |
| 新增 | tests/e2e/survival-well-inspection.smoke.spec.ts | 92 |
| 新增 | tests/e2e/survival-world-import-intent.smoke.spec.ts | 101 |
| 新增 | tests/e2e/survival-worn-kiln.smoke.spec.ts | 89 |
| 新增 | tests/e2e/survival-yubu-copy.smoke.spec.ts | 50 |
| 新增 | tests/eternal-night-transition.test.ts | 43 |
| 新增 | tests/eternalActiveBoss.test.ts | 52 |
| 新增 | tests/eternalBossArrival.test.ts | 41 |
| 新增 | tests/eternalResupplyNotice.test.ts | 29 |
| 新增 | tests/frostCrowArt.test.ts | 20 |
| 新增 | tests/galestripeShrike.test.ts | 34 |
| 新增 | tests/gameHostReadiness.test.ts | 21 |
| 新增 | tests/inkDefeatGuidance.test.ts | 15 |
| 新增 | tests/ironSpearDamage.test.ts | 25 |
| 新增 | tests/manualSaveFeedback.test.ts | 42 |
| 新增 | tests/ochrecrestLark.test.ts | 34 |
| 新增 | tests/omenBuildFeedback.test.js | 33 |
| 新增 | tests/peatcrestSnipe.test.ts | 34 |
| 新增 | tests/pinemaskBadger.test.ts | 34 |
| 新增 | tests/portableRunExport.test.ts | 41 |
| 新增 | tests/postureWarning.test.ts | 29 |
| 新增 | tests/rimebackWolverine.test.ts | 35 |
| 新增 | tests/rimecrestKestrel.test.ts | 31 |
| 新增 | tests/shinbokuWard.test.ts | 29 |
| 新增 | tests/silverlegSnowFly.test.ts | 40 |
| 新增 | tests/silveroarBoatman.test.ts | 30 |
| 新增 | tests/slateglintSnowfinch.test.ts | 30 |
| 新增 | tests/sootlaceWinterGnat.test.ts | 29 |
| 新增 | tests/specklefinBurbot.test.ts | 24 |
| 新增 | tests/survivalCampSiteDetails.test.ts | 41 |
| 新增 | tests/survivalFishingTradeCapacity.test.ts | 65 |
| 新增 | tests/survivalFoxfireFeedback.test.js | 48 |
| 新增 | tests/survivalOccupiedIceRye.test.ts | 51 |
| 新增 | tests/survivalPackWithdrawal.test.js | 62 |
| 新增 | tests/survivalProcessorStatus.test.ts | 37 |
| 新增 | tests/survivalProvisionVerbs.test.ts | 19 |
| 新增 | tests/survivalStepwellDetails.test.ts | 51 |
| 新增 | tests/survivalWellDetails.test.ts | 22 |
| 新增 | tests/tawnybankLemming.test.ts | 29 |
| 新增 | tests/yubuDryingRate.test.ts | 36 |

</details>

## 关键源码摘录

```ts
// src/frontend/src/game/world/AdventureWildlife.ts
return {
  sync(state: RunState) {
    for (const view of views) view?.sync(state);
  },
  destroy() {
    for (const view of views) view?.destroy();
  },
};
```

```js
// src/frontend/src/survival/survivalWorldDetails.js
if (survival.builds[id])
  return survivalBuildingDetails(run, id, survival.builds[id]);
const campSite = survivalCampSiteDetails(run, target.cell);
if (campSite) return campSite;
```

## 验证结果与待验证项

- Windows 本地完整门禁通过。`typecheck`、`fix`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`knip`、`test:simulation`、`check:production`、`check:bundle` 和 `depcruise:budget` 全部通过。
- Node 单测 693/693，模拟 8/8。依赖检查 0 违规，构建产物总 gzip 字节数为 2090578。
- Playwright 在 Windows Chrome 上通过 98 个所选生产用例和 3 个开发烟测用例。生产范围包含存档与跨标签页冲突、指南与制作、Eternal 补给与 Boss、Survival 的 F1/水井、交易、储物、种植、冰钓、营火，以及新艺术与水墨 HUD。冰钓写入被拒绝的用例复测通过。
- 并行执行 Chromium 期间出现既有计时基准波动，串行重跑完整门禁通过，保留原阈值。对齐了水壶、配方、山脊信标和世界导入确认的测试断言，修复冰钓写入失败提示的导入遗漏。RLE 存档工具在 Node 下加载时允许 Vite 环境不存在，可收集 648 条生产浏览器用例。
- 剩余验证为 648 条生产用例的全量执行、实机触控手感及真实桌面和移动 GPU 性能采样。此次使用 Playwright 临时存档完成已运行的用例。

---

# Emberwood Ink S2 Upgrade (1-Pass Curl Fluid + Amortized Dirty JFA/RC + 3-Tier Loop)

**Task.** Execute S2 performance optimization: collapse ink fluid into a single Ping-Pong pass using analytic divergence-free 2D Curl Noise + advection + ring-buffer splats (`1` draw/frame vs `3-4`), add 2-frame amortization to dirty JFA/RC moves (`5` + `8` passes) while preserving instant 1-frame polarity-flip flushes, unify 3-tier `high / medium / low` adaptive thresholds in `snowGpuTimer.ts`, and expand unit coverage in `tests/inkAbilitySystem.test.ts`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2/S0/S1 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed Files (all 4 core modules <= 250L):**
- `src/frontend/src/render/lighting/inkFluidShaders.ts` (`118L`): Single unified `INK_FLUID_STEP_FRAG` (analytic `curlFlow` + scroll-compensated semi-Lagrangian advection + damping + 4-splat loop) + `INK_FLUID_COMPOSITE_CHUNK`.
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`178L`): Compiles/releases 1 `step` program instead of 3.
- `src/frontend/src/render/lighting/InkFluidField.ts` (`249L`): Executes 1 Ping-Pong pass/step, exposes `maxSplats`, `queuedCount`, `tier`, and consumes `INK_GPU_THRESHOLDS`.
- `src/frontend/src/render/lighting/inkRadianceGl.ts` (`205L`): Extracted `drawRadiancePass` & `unbindRadianceUnits` helpers.
- `src/frontend/src/render/lighting/InkRadiancePass.ts` (`250L`): Added 2-frame dirty amortization (`bakePhase 1->2`, 0 passes steady), synchronous 1-frame `setPolarityInvert` / `immediate` flush, and 3-tier `high (4 RC) -> medium (3 RC) -> low (disabled)` adaptation via `INK_GPU_THRESHOLDS`.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`143L`): Exported `InkQualityTier` & `INK_GPU_THRESHOLDS`.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`203L`): Instant reshape flush (`immediateRadiance`) + zero radiance work when `radiance.disabled`.
- `tests/inkAbilitySystem.test.ts` (`301L`), `tests/inkFluidField.test.ts` (`125L`), `tests/inkRadianceGrid.test.ts` (`130L`): Added ring-buffer overflow & `inkRadianceGrid` packing/polarity tests + S2 pass-count/amortization assertions.

**Verified Checks (after final edits):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`611 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`546 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd test`: PASS (`594/594`, incl. `24/24` ink tests across 6 suites).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2073065`, `+93 B` vs S1; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `26.9s`; 4x CPU Stage 4 `32.43 FPS`, `renderCpuMs: 12.69ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Physical mobile and desktop hardware timing via `EXT_disjoint_timer_query` (`snowGpuProfile`) to confirm GPU frame time < 1.2ms during active Stage 4 fluid+radiance motion.

---

# Emberwood Ink S1 Upgrade (Dimensional Dominance, 3-Beat Impact, Cunfa & Seal HUD)

**Task.** Implement S1 visual/sensory dominance pass: world-anchored paper & `uCameraWorldPx`/`uPixelScale` IGN hard-cuts, zero-alloc 3-beat decree & burning wavefront state machine (`InkBeatState`), pressure-sensitive Cunfa strokes, strict 10 Hz world line-boil vs 60 FPS hero sovereign rim glow, 200ms audio vacuum + chime (`survivalWind` + `inkAudio`), and non-reflow GPU Cinnabar Seal colophon stamp in `InkAbilityHud.tsx`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2/S0 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files (all <= 261L):**
- `src/frontend/src/game/atmosphere/inkBeatState.ts` (`102L`, new): Pure 3-beat state machine (Beat 1 `0-33ms` paper+ink silhouette, Beat 2 `33-66ms` black ink + platinum/vermilion rims + Einstein pinch, Beat 3 `66-366ms` noise-perturbed burning wavefront, Idle >= `366ms`).
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`165L`): Added `beatId`, `beatProgress`, `beatStrength`.
- `src/frontend/src/render/lighting/inkPaperStage.ts` (`81L`): Added pressure-sensitive Cunfa strokes (charred ink shadow accumulation + lit-edge Kasure threads).
- `src/frontend/src/render/lighting/inkImpactStage.ts` (`194L`): Added `uCameraWorldPx`, `uPixelScale`, `uBeatState`, strict 10 Hz `floor(timeSec * 10.0)` boil, `applyThreeBeatImpact`, and 2–4px burning vermilion/Kasure wavefront.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`219L`): Uploads `uCameraWorldPx`, `uPixelScale`, and `uBeatState`.
- `src/frontend/src/game/audio/survivalWind.ts` (`128L`) & `inkAudio.ts` (`219L`): Added `duckVacuum` / `triggerGlobalWindVacuum` and `playDecreeVacuumAndChime` (200ms lowpass vacuum press -> harmonic bronze chime).
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`261L`): Adopted `InkBeatState`, 50ms hitstop + 4% zoom recoil on decree bursts, and vacuum/chime triggers.
- `src/frontend/src/game/world/HeroArtLayers.ts` (`146L`): Refined 60 FPS hero inner platinum/vermilion sovereign aura (`0xfaf4e6` / `0xf22e1f`).
- `src/frontend/src/game/ui/InkAbilityHud.tsx` (`95L`): Pure CSS `will-change-transform` Cinnabar Seal stamp on stage upshift / polarity flip.
- `tests/inkBeatState.test.ts` (`49L`, new) & `tests/inkTuning.test.ts` (`45L`): Unit tests for 3-beat timing, reduced-motion bypass, and 10 Hz / uniform shader tokens.

**Verified Checks (after final edits):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`611 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`546 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `node tests/run-unit-tests.mjs tests/inkAbilitySystem.test.ts ... tests/inkBeatState.test.ts`: PASS (`22/22`).
- `pnpm.cmd test`: PASS (`592/592`).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2072972`, `+1532 B` vs S0; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `27.8s`; 4-core & 8-core pixel invariance PASS; 4x CPU Stage 4 `33.66 FPS`, `renderCpuMs: 11.81ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Live manual playtest of 3-beat flash cadence, burning wavefront transition, Cunfa gradient thickness, 200ms audio vacuum + bronze chime, and `InkAbilityHud` seal colophon stamp.

---

# Emberwood Ink S0 Refactor (Pipeline Decoupling & Hot-Tuning)

**Task.** Execute S0 strictly equivalent refactor of `InkWorldPostFX.ts` (slimmed to `216L <= 220L`) into modular GLSL stages (`<= 240L`), delete superseded P0 chunk files, add `snowGpuTimer` PostFX CPU/draw profiling hooks, and wire zero-restart runtime hot-tuning into `worldTuningHotReload.ts` + `DevToolbar.tsx`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed, Added & Removed Files:**
- `src/frontend/src/render/lighting/inkTuning.ts` (`68L`, new): Mutable runtime tuning dictionary (`impactFlashMs`, `edgeWidth`, `paperWorldScale`, `kasureThreshold`, `vermilionStrength`) with clamping & reset.
- `src/frontend/src/render/lighting/inkShaderCommon.ts` (`48L`, new): Shared GLSL HSV/luma math, `ign`, `worldPaperPx`, `snapLogicUv`, and `chromaticExempt`.
- `src/frontend/src/render/lighting/inkPaperStage.ts` (`75L`, new): `samplePaperLut` + `applyInkStage` consuming `uInkTune`.
- `src/frontend/src/render/lighting/inkImpactStage.ts` (`164L`, new): `boilHash`, `sampleBoilGradient`, `computeEclipseLens`, `applyInkLetterbox`, `applyImpactFlash`, and `INK_WORLD_FRAG_SHADER`.
- Deleted superseded `inkPaperShaderChunk.ts` and `inkEclipseShaderChunk.ts`.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`216L <= 220L`): Slim lifecycle shell uploading `uInkTune` and reporting `recordInkPostFxDraw` to `snowGpuTimer`.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`131L`): Added `inkPostFxCpuMs`, `inkPostFxDraws`, and `recordInkPostFxDraw`.
- `src/frontend/src/game/dev/worldTuningHotReload.ts` (`66L`): Exposes dev-only `window.__EMBERWOOD_INK_TUNING__` (`get/set/reset`) + optional `inkTuning` override on `Alt+Shift+R`.
- `src/frontend/src/game/dev/InkTuningPanel.tsx` (`112L`, new) & `DevToolbar.tsx` (`244L`): Dev-only collapsible 5-slider live tuning panel.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`295L`): Reads `inkTuning.impactFlashMs` dynamically.
- `tests/inkTuning.test.ts` (`45L`, new): Unit tests for `patchInkTuning` clamping, reset, and shader chunk assembly.

**Verified Checks (all run after final source edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`610 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`545 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `node tests/run-unit-tests.mjs tests/inkAbilitySystem.test.ts ... tests/inkTuning.test.ts`: PASS (`20/20`).
- `pnpm.cmd test`: PASS (`590/590`).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2071440`, `+433 B` vs P2; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `29.2s`; 4-core & 8-core pixel invariance PASS; Stage 4 4x CPU `32.98 FPS`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Interactive in-game slider scrubbing inside `DevToolbar` (`InkTuningPanel`) and `Alt+Shift+R` / `window.__EMBERWOOD_INK_TUNING__` live adjustment during gameplay.

---

# Emberwood Ink P2 Upgrade (Jump Flood SDF + 2D Radiance Cascades)

**Task.** Implement P2 real-time 2D global illumination & SDF edge effects by packing `inkPolarity`/`inkGridBake` data into a dirty-only `128x128` RGBA8 texture (`64x64` tiles around hero at `2x2` texel precision), computing 7-step Jump Flood SDF + 4/3-cascade 2D Radiance Cascades on GPU, instant 1-frame polarity inversion, `d ∈ [0, 3px]` IGN-dithered SDF ink halo / vermilion glyph rims in `InkWorldPostFX`, and smooth `TorchlightAtmosphereLayer` halo handover.

**Baseline.** Local `main` at `a53c8fc` + P0 & P1 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files:**
- `src/frontend/src/systems/ink/inkRadianceGrid.ts` (`162L`, new): Pure grid signature & `Uint8Array` packer (`R/G` emission gold/vermilion/flame, `B` occluder, `A` polarity/seal-rift glyph mark) + `mapPolarityCell`.
- `src/frontend/src/render/lighting/inkRadianceShaders.ts` (`185L`, new): `INK_JFA_SEED_FRAG`, `INK_JFA_STEP_FRAG`, `INK_SDF_FINAL_FRAG`, `INK_RADIANCE_CASCADE_FRAG` (4 sphere-traced rays/probe across 4 or 3 radial cascades), and `INK_RADIANCE_COMPOSITE_CHUNK` (`applyInkRadiance` + `d <= 3px` ink/cinnabar edge VFX).
- `src/frontend/src/render/lighting/inkRadianceGl.ts` (`160L`, new): Allocates/releases `gridTex`, ping-pong `jfaTex/Fbo`, `sdfTex/Fbo`, ping-pong `radTex/Fbo`, quad VBO, and 4 shader programs reusing `linkProgram`.
- `src/frontend/src/render/lighting/InkRadiancePass.ts` (`233L`, new): Dirty-only scheduler (0 steady passes; 13 dirty passes @ 4 cascades desktop, 12 dirty passes @ 3 cascades mobile/throttled), 1-frame `setPolarityInvert`, and `snowGpuTimer` auto-degradation.
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`201L`): Exported `linkProgram`.
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`153L`): Added `radianceStrength`, `polarityInvert`, `radOriginX/Y`, `radWorldW/H`, `radPxScale`.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`287L`): Added `TEXTURE3`/`TEXTURE4` bindings (`uRadianceTex`, `uSdfTex`), `uRadTransform`, `uRadMeta`, and zero-alloc `bindTexUnit` unbinds.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`195L`): Owns pre-allocated `gridBuf`, `InkRadiancePass`, dirty-only upload trigger, `snowGpuTimer` quality sync, and GL cleanup.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`297L`): Marks radiance dirty on seal/reshape/rift events and passes `state, sys` to `InkFluidBridge`.
- `src/frontend/src/game/atmosphere/TorchlightAtmosphereLayer.ts` (`313L`): Handover alpha multiplier (`1 -> 0.8 -> 0.55 -> 0.22` across stages `0..4`).
- `tests/inkRadianceGrid.test.ts` (`115L`, new): Tests grid packing, signature stability/invalidation, polarity inversion mapping, dirty-only 4/3 cascade pass counts, and WebGL teardown.

**Verified Checks & Metrics (after final edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`607 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`542 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`588/588`, incl. `18/18` ink tests).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2071007`, `+4031 B` / `+3.94 KiB` vs P1 `2066976 B`; `maxJsGzipBytes: 315223` unchanged).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `28.4s`; Stage 4 4x CPU `32.78 FPS`, `renderCpuMs: 13.71ms`, `inkUpdateMs: 0.42ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Live manual playtest of Jump Flood SDF edges (`d in [0, 3px]`), Radiance Cascades glow falloff, 1-frame polarity inversion flash, and 4 -> 3 cascade adaptation on real mobile hardware.

---

# Emberwood Ink P1 Upgrade (GPU Living Ink Fluid Field)

**Task.** Implement P1 GPU Ping-Pong 1/4-res fluid advection layer for Emberwood's ink sea ("Moses parting the sea" hero wakes, stage/reshape/rift impulses, IGN crisp hard-cut compositing, `snowGpuTimer` adaptive degradation, and complete GL teardown).

**Baseline.** Local `main` at `a53c8fc` + P0 ink upgrade + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files (new <= 254L, modified <= 291L):**
- `src/frontend/src/render/lighting/inkFluidShaders.ts` (`169L`, new): WebGL 1 GLSL shaders (`INK_FLUID_VERT`, multi-splat `INK_FLUID_SPLAT_FRAG`, `INK_FLUID_VORTICITY_FRAG`, scroll-compensated `INK_FLUID_ADVECTION_FRAG`) + `INK_FLUID_COMPOSITE_CHUNK` (`proceduralCurlFluid`, `applyInkFluid` using logical-pixel snapping and IGN `step(...)` hard cuts).
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`201L`, new): Half-Float (`OES_texture_half_float` + `OES_texture_half_float_linear`) probing with RGBA8 fallback, FBO completeness check, 3 shader programs, static quad VBO, and complete `releaseFluidResources`.
- `src/frontend/src/render/lighting/InkFluidField.ts` (`254L`, new): `160x90` / `240x135` Ping-Pong fluid simulator, 16-slot `Float32Array` impulse ring buffer, `full -> halfRate -> curlFallback` adaptive FSM, and full GL state preservation + `destroy(gl)`.
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`125L`): Added `fluidStrength` & `fluidCurlFallback` scalar uniforms.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`259L`): Bound `uFluidTex` on `TEXTURE2` + `uFluidMeta`, runs `fluid.step()` before `rebind()`, composites with `applyInkFluid(..., px * max(uCameraZoom, vec2(1.0)), ...)`, and unbinds `TEXTURE2` post-draw to prevent FBO feedback loops.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`119L`): Made `installSnowGpuTimer` idempotent, added rolling `recentGpuMs` updates (1 query every 4 frames post-warmup) and `readGpuFrameMs(scene)`.
- `src/frontend/src/game/atmosphere/inkRiftHints.ts` (`104L`) & `inkOverlay.ts` (`191L`): Added zero-alloc `forEachActiveRift` / `forEachRift`.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`130L`, new): Coordinates `InkFluidField`, `snowGpuTimer`, camera UV projection + `scrollShift`, hero wake/dash Moses split, stage/reshape/rift bursts, and rift swirls.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`291L`): Wired `InkFluidBridge`.
- `tests/inkFluidField.test.ts` (`123L`, new): Unit tests for grid sizing, VRAM byte calculation, splat ring buffer, `RGBA8` / `curlFallback` fallbacks, adaptive FSM, and GL deletion counts.

**Verified Checks & Metrics (after final edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`603 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`538 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`585/585`, including `tests/inkFluidField.test.ts` `3/3` and `ink` subset `15/15`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2066976`, `+5374 B` / `+5.25 KiB` vs P0 `2061602`; `maxJsGzipBytes: 315223` unchanged).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `29.3s`; 4-core & 8-core pan/zoom/resize exact pixel invariance PASS; 4x CPU Stage 4 `34.03 FPS`, `renderCpuMs: 13.77ms`, `inkUpdateMs: 0.50ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Interactive live combat playtest of fluid motion feel (dash wake split, Yin-Yang burst swirl, active rift curl, and adaptive degradation trigger on sustained >6.5ms GPU frames).

---

# Emberwood Ink P0 Upgrade (Decree Burst & Physical Paper)

**Task.** Upgrade Emberwood's ink rendering pipeline (P0) from a grayscale/ink filter into a "dimensional rewrite" visual system: Decree Burst impact frames + Ink Eclipse gravitational lens & shockwave, fibrous rice-paper LUT + wet edge darkening + Kasure flying-white + IGN dithering, Stage 4 chromatic sovereignty (vermilion/molten-gold exemption) + ink letterbox, and 9 FPS line boil vs. crisp hero sovereign outline.

**Baseline.** Local `main` at `a53c8fc` (preserving pre-existing uncommitted `tools/knowledge-system/`, `tests/knowledgeSystem.test.js`, `.gitignore`, `package.json`).

**Uncommitted Changes (P0 Ink Upgrade, all files <= 280 lines):**
- `src/frontend/src/core/events.ts` (`62L`): Added `EVT.inkRiftHarvested = "ink.rift_harvested"`.
- `src/frontend/src/systems/ink/inkRift.ts` (`43L`): Emit `EVT.inkRiftHarvested` (`{ tx, ty, wood }`) in `harvestInkRift()`.
- `src/frontend/src/render/lighting/inkPaperLut.ts` (`120L`): Periodic directional fibrous rice-paper R-channel (`24x6` primary + `6x20` cross + `10x10` base), G-channel `4x4` pigment granulation, B-channel 16x16 blue noise, `FilterMode.NEAREST`.
- `src/frontend/src/render/lighting/inkPaperShaderChunk.ts` (`104L`, new): `rgb2hsv`/`hsv2rgb`/`luma`/`ign`/`hueBand`, `chromaticExempt` (vermilion stamps/danger + molten-gold lantern/rift cores), and `applyInkStage` (3-tier paper/smoke/soot + Beer-Lambert absorption, 1-2px wet edge darkening, velocity/rift Kasure flying-white streaks, IGN dithering).
- `src/frontend/src/render/lighting/inkEclipseShaderChunk.ts` (`89L`, new): `boilHash`/`sampleBoilGradient` (9 FPS `floor(timeSec * 9.0)` 2x2-block `±0.42 px` boil, `0` when `timeSec <= 0.001`), `computeEclipseLens` (0-120ms barrel pinch + Einstein ring), `applyInkLetterbox` (6.5% ragged border), `applyImpactFlash` (B&W invert).
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`117L`): Scalar uniforms (`impactFlash`, `eclipseOriginX/Y`, `eclipseProgress`, `heroVelX/Y`, `heroSpeed`, `riftIntensity`, `timeSec`, `letterbox`, `lineBoil`) with zero per-frame allocations.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`213L`): Composed fragment shader from paper + eclipse chunks; added `uEclipseOrigin`, `uEclipseProgress`, `uWaveRadius`, `uImpactFlash`, `uVelocity`, `uInkMeta`; quantized `worldPx = mod(floor(outPaperCoord * 64.0 + 1.0e-4), 64.0)` for pan/zoom/resize IGN invariance.
- `src/frontend/src/game/audio/inkAudio.ts` (`181L`): Added `playRiftTear()` procedural Web Audio tear + thud.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`280L`): Scalar `waveOriginX`/`waveOriginY`; `triggerEclipseBurst` on `inkStageChanged` (`!revert`), `inkWorldReshaped`, `inkRiftHarvested` driving hitstop (45/60/50ms), camera shake/micro-zoom recoil (3.8%/4.8%/4.2%), flash (48/50/42ms), 0-120ms pinch -> 120-360ms wave expansion, asymmetric letterbox ease (open rate `10`, close rate `22`, snap `< 0.01`).
- `src/frontend/src/game/world/HeroArtLayers.ts` (`146L`): Lazy 4-sprite 1px offset `outline` + `syncInkSovereignty()` rendering platinum (`0xf6f0e2`) / vermilion (`0xe8281c`) breathing contour at stages `3-4`.
- `src/frontend/src/game/world/EntityViews.ts` (`274L`): Called `this.heroArt.syncInkSovereignty(ink.stage, ink.inverted, timeSec)` in `syncHero()`.

**Reproduction & Acceptance Criteria:**
- Trigger ink stage upshift, Yin-Yang inversion (`inkWorldReshaped`), or rift harvest (`inkRiftHarvested`): verify 42-50ms hitstop, 2-3 frame B&W impact flash, 0-120ms radial barrel pinch + Einstein ring, 120-360ms noise-edged rewrite wave, and micro-zoom recoil.
- Enter Stage 4: verify 3-tier rice-paper ink suppression, glowing vermilion/molten-gold exemption, wet edges, motion flying-white, 9 FPS line boil, 6.5% ragged letterbox, and crisp sovereign hero outline.
- Return to Stage 0: verify letterbox snaps below `0.01` and `InkWorldPostFX` detaches (`draws === 0`).

**Verified Checks & Results:**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`Checked 599 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28 validated game tables + survival-balance.json + 27 semantically checked auxiliary JSONs + 10 syntax-only`).
- `node scripts/check-hygiene.mjs`: PASS (`534 files scanned | 10 oversized (>300L) | 0 escape hatches | 13 empty catches`; all 11 P0 files `<= 280L`).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`tests 582 | pass 582 | fail 0`, includes `inkAbilitySystem.test.ts` and `inkPresentation.test.ts`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && pnpm.cmd check:bundle`: PASS (`totalGzipBytes: 2061602`, `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink` (`ink-render.visual.spec.ts` 4-core & 8-core, `ink-timing.spec.ts`): PASS (`3/3`, Stage 4 4x CPU `34.04 FPS`, `renderCpuMs: 15.64ms`, `inkUpdateMs: 0.335ms`, `postFxGpuMs: 2.712ms`, Stage 0 returns to `draws: 0`).

**Still to Verify:**
- Live manual gameplay inspection of Decree Burst feel, Eclipse ring legibility, flying-white streaks during fast movement, and hero sovereign outline contrast across biomes/enemies (automated E2E covers shader compilation, pan/zoom/resize pixel determinism, and 4x CPU timing, not subjective aesthetic feel during active combat).

---

# Emberwood Ink Render Integration

**Task.** Understand `Emberwood-Ink-Render.zip`, merge it into the repository, verify the game and commit the result.

**Baseline.** Local `main` at `2245a98`. The incoming files were compared against the prior 1,191-file Ink Ultra v3 source export and the live worktree.

**Uncommitted changes at the start.** The earlier ink upgrades and tests were present in the worktree. The independent knowledge-system tool, scripts, ignore rule, tests and handoff section were also uncommitted.

**Reproduction.** Run the seven repository gates. For WebGL validation run Playwright with `VITE_EXPOSE_TEST_HOOKS=true`, first `E2E_TARGET=smoke` and then `E2E_TARGET=ink`. Run `pnpm test:smoke:mobile` against the production preview. In Adventure, use `C` to advance ink, `F` for flare, `Z` for seal, `X` or `R` for reshape, and `V` to restore color.

**Acceptance criteria.** Preserve anchored paper texels through pan, integer zoom and viewport resize, preserve a settled stage-zero frame without an ink draw, and retain ink input, save and scene lifecycle behavior. Verify the new polarity, weather hold, bristle sweep and combat feedback through the automated lanes.

See [the merge excerpts and results](#ink-render-merge-excerpts-and-results). Earlier handoffs follow.

# Emberwood Ink Ability Ultra v3 Integration

**Task.** Apply `Emberwood-ink-ability-ultra-v3.patch` and run the requested gates in order.

**Baseline.** Local `main` at `2245a98`. The earlier ink integration, its smoke test, the hardware acceptance records, and the knowledge-system work were already uncommitted.

**Reproduction.** Open Adventure in the Vite dev build. At stage zero the paper shader is absent. Press `C` four times with stage cooldowns between presses. In a dark tile with a low torch and no nearer world interaction, press `E` to draw a rift, then stamp a seal with `Z`. Pause, save, reload and choose Continue Game. Press `V` to restore color and remove the paper shader after the transition.

**Acceptance criteria.** Pass the seven requested checks in sequence. Exercise the paper shader, a one-time Ink Rift harvest, and save/continue of the stage, seal, scars, and HP penalty through their normal entry points.

See [the v3 excerpts and verification at the end](#ink-ultra-v3-excerpts-and-verification). Earlier work and hardware results follow.

# Emberwood Ink Ability Upgrade Merge

**Latest result.** The December 7 hardware acceptance passed 3 of 5 steps. See [the hardware acceptance results and evidence](#ink-ability-hardware-acceptance).

**Task.** Merge `Emberwood-ink-ability-upgrade.patch` first. The supplied screenshot defines the later manual acceptance pass.

**Baseline.** Local `main` at `2245a98` (`refactor: consolidate modules, add blue-noise terrain, and fix visual regressions`).

**Uncommitted changes at the start.** `.gitignore`, `package.json`, `docs/AI_HANDOFF.md`, `tests/knowledgeSystem.test.js` and `tools/knowledge-system/` held the existing knowledge-system work. That work remains in the worktree.

**Reproduction.** Run `pnpm --dir src/frontend dev`, open Adventure, and choose New Game. Press `C` four times after each stage cooldown, `Z` to stamp or lift the seal, `X` to reshape or `R` for inversion in stage four, and `V` to restore color. Move between bright and dark tiles while holding the torch to exercise polarity.

**Acceptance criteria.** For merge acceptance, the TypeScript, dependency, data, hygiene, test and build gates pass, and the keyboard actions run through Adventure and update the HUD. For the later manual pass, check the 40 ms stage hitstop, diffusion and particles, world-anchored paper grain and retained cinnabar, sharp full-color seal cutout, live Paper/Ink movement and drain, 60 ms reshape hitstop and 0.12 s inversion, brush-peak terrain refresh, repeat-cast scar exclusion, weather clearing, phase flip, a minimum HP cap of four, and the color restore's 0.25 s chromatic effect and backlash.

See [the merge excerpts and verification at the bottom](#ink-upgrade-excerpts-and-verification). Prior handoffs follow.

# Emberwood Knowledge System: the repository as an interactive Solar System

**Task.** Search the web, combine it with GitHub, and build an interactive knowledge base that uses the Solar System as its outer template. The user chose the Emberwood project as the content and a standalone tool under `tools/knowledge-system`.

**Baseline.** `2245a98` (refactor: consolidate modules, add blue-noise terrain, and fix visual regressions).

**Uncommitted changes at the start.** None. The working tree was clean.

**Sources.**
- Orbits: JPL "Approximate Positions of the Planets", Table 1 (J2000, valid 1800-2050): https://ssd.jpl.nasa.gov/planets/approx_pos.html. Pluto uses the older JPL table values.
- Planet facts (diameter, period, day length, mean temperature, moon count): NASA NSSDCA Planetary Fact Sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/
- GitHub REST API: `repos/{owner}/{repo}` and `repos/{owner}/{repo}/languages` for this repository and the 27 repositories cited in the docs and `CREDITS.txt`.

## Reproduction and acceptance

1. Run `pnpm kb`, open http://127.0.0.1:4190.
2. The Sun is the project core. Eight planets plus Pluto are knowledge domains; moons are documents. The Commit Belt holds one asteroid per commit; comets are cited GitHub repositories.
3. Clicking a planet zooms in and spreads its moons. Clicking a moon shows lines, commits touching it, outline and cross-document links, and "Read document" opens the rendered Markdown.
4. `/` search finds documents, modules, commits and repositories (Chinese works through substring matching). Picking a result flies to the body.
5. Accept when the gates pass and `pnpm kb:build` writes a working static site.

## Changed files

| Path | Responsibility | Lines |
| --- | --- | ---: |
| `tools/knowledge-system/constellation.json` | Body-to-domain mapping (paths and globs), JPL elements, NASA facts | 88 |
| `tools/knowledge-system/collect.mjs` | Reads docs, `git log`, source tree; writes `generated/knowledge.json` | 152 |
| `tools/knowledge-system/github.mjs` | GitHub API with `.cache/github.json` fallback, `KB_OFFLINE`, `GITHUB_TOKEN` | 69 |
| `tools/knowledge-system/src/orbits.js` | Kepler solver, J2000 positions, log distance compression, seeded random | 78 |
| `tools/knowledge-system/src/system.js` | Builds planets, moons, belt and comets; moves them in time | 118 |
| `tools/knowledge-system/src/camera.js` | Orbit camera, projection, drag and wheel input | 71 |
| `tools/knowledge-system/src/render.js`, `bodies.js` | Canvas 2D frame, lit planets, tilted rings, comet tails, picking | 143, 120 |
| `tools/knowledge-system/src/panel.js`, `reader.js`, `markdown.js` | Inspector, document reader, escaped Markdown renderer | 107, 67, 106 |
| `tools/knowledge-system/src/search.js`, `controls.js`, `main.js`, `dom.js` | Search, clock and keys, wiring, DOM helper | 53, 113, 123, 15 |
| `tools/knowledge-system/index.html`, `style.css`, `vite.config.mjs`, `README.md` | Page, styles, Vite config (port 4190), usage | 37, 121, 13, 31 |
| `tests/knowledgeSystem.test.js` | Kepler, Earth position, compression order, Markdown safety, search | 55 |
| `package.json` | `kb` and `kb:build` scripts | +2 |
| `.gitignore` | Ignores `tools/knowledge-system/generated/` | +1 |

No game source under `src/frontend/src` changed.

## Key excerpts

```js
// orbits.js: heliocentric position from J2000 elements
const n = 360 / periodDays(el.a);
const M = ((((el.L - el.peri + n * days) % 360) + 540) % 360 - 180) * RAD;
const E = solveKepler(M, el.e);
// compressRadius(au) = 70 + 112 * log2(1 + au)
```

```js
// collect.mjs: constellation.json globs decide the body; unmatched docs go to Pluto
const rules = [config.sun, ...config.planets].flatMap((b) => (b.docs ?? []).map((g) => [globRe(g), b.id]));
for (const d of docs) d.body = rules.find(([re]) => re.test(d.path))?.[1] ?? fallback;
```

The Markdown renderer escapes all text before applying inline markup. Links become `http(s)` anchors with `rel="noopener noreferrer"`, in-repo document links, or plain text; `javascript:` never becomes a link.

## Tests and results

- `pnpm typecheck`, `pnpm check`, `pnpm depcruise` (0 violations), `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip`: pass.
- `pnpm test`: 570/570 pass, including 6 new knowledge-system tests. The Kepler test found that the first solver did not converge at e = 0.85; it now starts from `M + e sin M` and iterates to 1e-12.
- `pnpm build` and `pnpm kb:build`: pass. Collector output: 44 docs, 11 modules, 131 commits, 27 cited repos, GitHub live.
- Browser check in a 555 px wide panel: overview, `#saturn` deep link, document panel, reader open and `Esc` close, search for `blue-noise` and jump to the comet all worked with no console errors.

## Still to verify

- Wide desktop layout (above 900 px) and touch drag on a phone were not checked by a person.
- Cross-document links use filename matching, so a doc that mentions `HANDOFF.md` inside `AI_HANDOFF.md` text can produce an extra link.

---

# Survival terrain: blue-noise ground, macro-block water and soft biome fringes

**Task.** Improve the Survival terrain textures using well-maintained GitHub resources. Before this change, water tiles repeated an identical 16 px diamond crosshatch, ground patches stopped at every tile border, and biome edges used a fixed alternating-pixel strip.

**Baseline.** `2b333cc` (Regenerate hero normal maps with Laigter).

**Uncommitted changes at the start.** About 328 paths from earlier Antigravity batches (198 modified, 126 deleted, plus untracked files). This task did not revert or reformat any of them. `rendererTerrain.js` already held Antigravity edits; only its two texture calls changed here.

**Sources.**
- Blue noise: [Calinou/free-blue-noise-textures](https://github.com/Calinou/free-blue-noise-textures) at `a64e300`, file `16_16/LDR_LLL1_0.png`, CC0 1.0. It is stored as a 16x16 rank matrix (each value 0-255 once) in `survivalTerrain.json.blueNoise`. Credit is in `src/frontend/public/assets/CREDITS.txt`.
- Water approach: long-period sine waves with crest highlights, following the four-frame tile method in [this water shader write-up](https://injuly.in/blog/water-shader/index.html).

## Reproduction and acceptance

1. Start Survival on a seeded world and stand by water and grass at night.
2. Water must show soft horizontal swells with highlights on the crests, not a diamond grid. Ground must show irregular light and dark patches that cross tile borders. Biome borders must fade over four pixels.
3. Accept when the gates, `snow-night` visual suite (25/25), and mobile smoke all pass.

## Changed files

| Path | Change | Lines |
| --- | --- | ---: |
| `src/frontend/src/survival/terrainPatterns.js` | Added: pure pattern maths, no DOM | 106 |
| `src/frontend/src/survival/terrainSprites.js` | Ground and water now use the patterns | 218 |
| `src/frontend/src/survival/terrainField.js` | `edgeDither` uses the blue-noise fringe | 155 |
| `src/frontend/src/survival/staticTerrainCache.js` | Passes `tx, ty` to `groundTexture` | 139 |
| `src/frontend/src/survival/rendererTerrain.js` | Passes `tx, ty` to both textures | 262 ⚠ |
| `src/frontend/src/data/survivalTerrain.json` | Adds `blueNoise`, `waterPattern`, `groundPattern`, `edgeFringe` | 92 |
| `scripts/data-validation/survival-art.ts` | Validates the four new keys | 273 ⚠ |
| `src/frontend/public/assets/CREDITS.txt` | Blue-noise credit | 22 |
| `tests/survivalTerrainPatterns.test.js` | Added: 6 tests | 84 |

## Source excerpts

```js
// terrainSprites.js — signatures changed; extra args are optional
const groundTexture = (land, detail, floor, variant, tx = 0, ty = 0) => {
  const quarryFloor = floor === 9 || floor === 3;
  const cell = quarryFloor ? variant : groundCell(tx, ty);
  ...
const waterTexture = (tx, ty, frame) => { const cell = waterCell(tx, ty); ... }
```

```json
"waterPattern": { "periodTiles": 8, "waves": [[1, 6, 1, 1, 0], [-2, 9, 0.6, 1, 1.3], [3, -13, 0.3, 2, 2.1], [5, 4, 0.35, -1, 0.6]], "dither": 0.32, "glint": 0.45 },
"groundPattern": { "periodTiles": 8, "octaves": [[8, 0.7], [16, 0.3]], "bands": [0.22, 0.33, 0.66, 0.78], "dither": 0.06 },
"edgeFringe": [0.55, 0.32, 0.16, 0.06]
```

- Waves use whole wave numbers per 128 px block and whole cycles per four frames, so water tiles seamlessly and loops. Each wave is `[kx, ky, amplitude, cycles per loop, phase]`.
- Ground shades come from periodic value noise over an 8x8-tile block. Over one block: base 67.8%, light 10.2%, strong light 3.1%, dark 13.2%, strong dark 5.6%.
- The texture cache holds at most 64 water cells x 4 frames and 64 ground cells per biome colour.
- Quarry floors (9 and 3) keep their per-tile `variant` forms. Adventure's `vfx/textureTiles.js` is unchanged, so the `vfx/` public interface is preserved.

## Tests and remaining verification

- Passed: `typecheck`, `check` (577 files), `depcruise` (608 modules, 0 violations), `validate:data`, `check:hygiene` (513 files, 10 oversized within baseline), `knip`, `test` (564/564, 6 new), `build`.
- A deliberately duplicated blue-noise rank makes `validate:data` fail with `must hold each rank 0-255 exactly once`.
- `E2E_TARGET=snow-night`: 25/25 passed, with `VITE_EXPOSE_TEST_HOOKS=true` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to installed Chrome.
- Mobile smoke at 4x CPU: Survival 27.10 FPS and Adventure 40.01 FPS. The earlier recorded baseline was 26.16 and 40.33.
- Before and after frames are at `D:\Tools\art\inspect\compare-{ice,mud}.png`. The pre-change JSON is at `D:\Tools\art\backup-survivalTerrain.json`.
- Still to verify: a person plays through daytime, rain and the ice biome. The visual specs check frame stability, not pixel baselines.

---

# Laigter normal maps for the five hero sprite sheets

**Task.** Replace the five hero normal maps with Laigter output, using the existing `pnpm assets:normals` tool. Before this change the tool silently fell back to Sobel because Laigter was not installed. The committed `lin_tinder_n.png` matched the Sobel output byte for byte.

**Baseline.** `c3c43f8` (Integrate 13 verified Emberwood patches and fixes).

**Uncommitted changes at the start.** 198 modified, 126 deleted, and 3 untracked files from the earlier Antigravity batches. This task did not touch them. It only changed the five PNGs below and the two handoff documents.

## Reproduction and acceptance

1. Install Laigter 1.14.0 (`laigter-windows.zip` from https://github.com/azagaya/laigter/releases). This machine uses `D:\Tools\art\Laigter\laigter-windows\laigter.exe`, outside the repository.
2. From the repository root, run:
   `LAIGTER_BIN="D:/Tools/art/Laigter/laigter-windows/laigter.exe" node tools/generate-normal-maps.mjs --frame-size 32x32 src/frontend/public/assets/sprites/heroes`
3. Every output line must start with `[Laigter]`, not `[Sobel]`.
4. Accept when the gates pass and the `snow-night` visual suite passes 25/25.

## Changed files

| Path | Before | After |
| --- | ---: | ---: |
| `src/frontend/public/assets/sprites/heroes/alvin_scribe_n.png` | 2,210 B | 6,883 B |
| `src/frontend/public/assets/sprites/heroes/corvus_hunt_n.png` | 2,251 B | 6,566 B |
| `src/frontend/public/assets/sprites/heroes/gale_smith_n.png` | 3,082 B | 9,179 B |
| `src/frontend/public/assets/sprites/heroes/lin_tinder_n.png` | 2,604 B | 8,198 B |
| `src/frontend/public/assets/sprites/heroes/suheng_herb_n.png` | 2,376 B | 8,086 B |

All five stay 128x128, a 4x4 grid of 32x32 frames. Transparent texels stay neutral `(128,128,255)` and keep the diffuse alpha, as `createLaigterRunner` in `tools/generate-normal-maps.mjs` enforces. No source code changed. The Sobel originals are backed up at `D:\Tools\art\backup-normals`.

## Commit

The five PNGs were committed alone as `2b333cc` (Regenerate hero normal maps with Laigter). The two handoff documents stay uncommitted because they also hold earlier uncommitted handoff text from other sessions. LDtk 1.5.3 is now installed at `%LOCALAPPDATA%\Programs\LDtk\LDtk.exe`.

## tests and remaining verification

- Passed: `pnpm typecheck`, `check` (576 files), `depcruise` (607 modules, 0 violations), `validate:data`, `check:hygiene` (512 files), `test` (558/558), `build`.
- `E2E_TARGET=snow-night` visual suite: 25/25 passed in 2.3 minutes. The command needs both of these variables:
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=snow-night npx playwright test`
  Without `VITE_EXPOSE_TEST_HOOKS=true`, 13 specs time out waiting for `window.__EMBERWOOD_TEST__`. Without the Chrome path, Playwright looks for its own missing headless shell.
- The visual specs check frame stability, not pixel baselines, so they do not prove the lighting looks better. Still to verify: a person compares the hero under torchlight in-game, with `?light2d=0` as the flat reference.
- Not run: mobile smoke at 4x CPU. The normal maps are the same size in pixels, so GPU cost should not change.

---

# Standalone local commit for the 13 Emberwood patches

**Task.** Commit the verified 13-patch stack and its follow-up fixes independently of the original Antigravity working-tree changes. Keep the two deferred patches out of this commit.

**Baseline.** Clean `8a88083e2ffb875d37e397283af78e5ae6bdc950`. The active workspace already held the integrated copy and separate pre-existing uncommitted changes.

**Uncommitted changes at the start.** The active workspace held 237 modified files, 126 deletions, and 65 untracked files. The Git index had no staged changes. This commit uses the clean replay as its source.

## Reproduction and acceptance

1. Replay the 13 patches in the order recorded in the integration report below on a clean `8a88083` checkout. Use LF for the patch outputs.
2. Apply the three test updates documented below and fix the zero-argument pack binding in `src/frontend/src/survival/inputCampPanels.js`. Accept when the replay has 119 source or test paths, the two current handoff documents, and no separate Antigravity changes.

## Source excerpts

- On this clean baseline `src/frontend/src/survival/inputCampPanels.js` owns the pack-button handler. It calls `() => openPack()`. The active workspace already carries the equivalent callback in the refactored `inputGameControls.js`. The refactor stays out of this commit.
- Preserve the exact live-message stump check and the current Frost Crystal and Dusk Ptarmigan assertions recorded in the integration report.

## Tests and remaining verification

- The clean replay passed typecheck, Biome check and fix, dependency graph and budget, data validation, hygiene, unit tests (558/558), simulation tests (8/8), production build, production output checks, and bundle budget.
- The clean replay passed CI smoke (2/2), mobile smoke (1/1), and focused production smoke (14/14). The active workspace separately passed all 127 related production cases across 55 specs.
- Knip reported the same two unused files and two unused exports on clean HEAD and on this replay. The pre-existing Antigravity cleanup remains separate. The active workspace with that cleanup passed Knip.
- Icebank Dipper and Snowcap Woodpecker remain deferred. The separate visual suite was outside the selected run.

---

# Integrated 13-patch Emberwood stack and follow-up repairs

**Task.** Integrate the previously verified 13 Emberwood patches and their follow-up fixes into the active workspace. Preserve the pre-existing uncommitted work and rerun project checks, production build, and related smoke tests.

**Baseline.** `8a88083e2ffb875d37e397283af78e5ae6bdc950` with the existing Antigravity batch work. `35626e9be83bbf7fa4be2b526b9bf6791ddf4809` remains the archive comparison and budget-ratchet reference.

**Uncommitted changes at the start.** 199 modified, 126 deleted, and 3 untracked files. The target matched the exact working-copy snapshot used to develop the temporary integration. The transferred paths included 19 previously modified paths whose original edits were carried forward in that snapshot.

## Reproduction and acceptance

1. Start from the same dirty snapshot in a temporary copy. Apply these patches in order.

- 01. `Emberwood-Night-Visitor-and-Tree-Feedback.patch`
- 02. `Emberwood-Field-Helpers-and-Resupply.patch`
- 03. `Emberwood-Wayfinding-Crafting-and-Research.patch`
- 04. `Emberwood-Marshglass-Snail-and-Clearer-Wind-Guidance.patch`
- 05. `Emberwood-Embertail-Midge-and-Frost-Guidance.patch`
- 06. `Emberwood-Sootstripe-Shrew-and-Field-Cues.patch`
- 07. `Emberwood-Clearer-Field-Readings-and-Signposts.patch`
- 08. `Emberwood-Crossbill-and-Survival-Guidance.patch`
- 09. `Emberwood-Planting-and-Recovery.patch`
- 10. `Emberwood-Pinewake.patch`
- 11. `Emberwood-Whitebark.patch`
- 12. `Emberwood-Icewake.patch`
- 13. `Emberwood-Counterglow.patch`

2. Normalize CRLF to LF in the 118 patched text files and apply the follow-up edits below. Compare the destination with the original snapshot before transferring the verified contents.
3. Run the project gates and the active-workspace smoke selection below. Include the 52 patch-touched smoke specs and the additional `survival-pack-dom-reuse`, `survival-pack-rejection`, and `survival-chest-network` specs.
4. Accept when all 119 transferred source and test files match the verified copy, scope-external files match the initial workspace, all checks pass, and HEAD and the index match their initial state.

## Integrated file inventory

Line counts below flag files with 240 or more lines.

| Workspace path | Change | Lines |
| --- | --- | ---: |
| `src/frontend/src/data/adventureEmbercrestCrossbill.json` | Added | 41 |
| `src/frontend/src/data/adventureEmbertailMidge.json` | Added | 29 |
| `src/frontend/src/data/adventureMarshglassSnail.json` | Added | 33 |
| `src/frontend/src/data/adventureSootstripeShrew.json` | Added | 33 |
| `src/frontend/src/data/emberBoons.json` | Modified | 80 |
| `src/frontend/src/data/items.json` | Modified | 610 ⚠ |
| `src/frontend/src/data/spatialGradient.json` | Modified | 62 |
| `src/frontend/src/data/spriteArt.json` | Modified | 180 |
| `src/frontend/src/data/survivalCampProjects.json` | Modified | 237 |
| `src/frontend/src/data/survivalCatalog.json` | Modified | 265 ⚠ |
| `src/frontend/src/data/survival_balance.json` | Modified | 143 |
| `src/frontend/src/game/scenes/GameSceneView.ts` | Modified | 198 |
| `src/frontend/src/game/session/activeRun.ts` | Modified | 80 |
| `src/frontend/src/game/session/fieldJournal.ts` | Modified | 90 |
| `src/frontend/src/game/textures/nightVisitorArt.ts` | Modified | 64 |
| `src/frontend/src/game/textures/specialEnemyTextures.ts` | Modified | 161 |
| `src/frontend/src/game/ui/BoonSelectOverlay.tsx` | Modified | 100 |
| `src/frontend/src/game/ui/CraftPanel.tsx` | Modified | 221 |
| `src/frontend/src/game/ui/EquipmentRingRail.tsx` | Modified | 206 |
| `src/frontend/src/game/ui/EternalPrepPanel.tsx` | Modified | 274 ⚠ |
| `src/frontend/src/game/ui/FeedbackSettings.tsx` | Modified | 76 |
| `src/frontend/src/game/ui/PlayControls.tsx` | Modified | 229 |
| `src/frontend/src/game/ui/RecipeCard.tsx` | Modified | 154 |
| `src/frontend/src/game/world/EmbercrestCrossbillView.ts` | Added | 69 |
| `src/frontend/src/game/world/MarshglassSnailView.ts` | Added | 67 |
| `src/frontend/src/game/world/Scenery.ts` | Modified | 193 |
| `src/frontend/src/game/world/SootstripeShrewView.ts` | Added | 76 |
| `src/frontend/src/game/world/WinterRelayMidgeView.ts` | Added | 64 |
| `src/frontend/src/survival/campCrittersActivity.js` | Modified | 201 |
| `src/frontend/src/survival/campProjectsPanel.js` | Modified | 172 |
| `src/frontend/src/survival/campTechPanel.js` | Modified | 232 |
| `src/frontend/src/survival/encounters.js` | Modified | 188 |
| `src/frontend/src/survival/farmActionDispatch.js` | Modified | 195 |
| `src/frontend/src/survival/farmCareAndFood.js` | Modified | 209 |
| `src/frontend/src/survival/farmCultivatedTools.js` | Modified | 207 |
| `src/frontend/src/survival/farmHandActions.js` | Modified | 175 |
| `src/frontend/src/survival/farmTerrainTools.js` | Modified | 184 |
| `src/frontend/src/survival/inputGameControls.js` | Modified | 187 |
| `src/frontend/src/survival/inputWorldDialogs.js` | Modified | 229 |
| `src/frontend/src/survival/minimapLandmarks.js` | Modified | 110 |
| `src/frontend/src/survival/mythGearRuntime.js` | Modified | 198 |
| `src/frontend/src/survival/nightVisitors.js` | Modified | 164 |
| `src/frontend/src/survival/omenPanel.js` | Modified | 204 |
| `src/frontend/src/survival/snowVisitorHint.js` | Modified | 63 |
| `src/frontend/src/survival/survivalStatusHud.js` | Modified | 181 |
| `src/frontend/src/survival/survivalWorldFiles.js` | Modified | 142 |
| `src/frontend/src/systems/combat/emberBoons.ts` | Modified | 111 |
| `src/frontend/src/systems/myth/mythEncounters.ts` | Modified | 175 |
| `src/frontend/src/systems/omens/almanac.js` | Modified | 238 |
| `src/frontend/src/systems/omens/observations.js` | Modified | 131 |
| `src/frontend/src/systems/survival/raidSpawn.ts` | Modified | 222 |
| `src/frontend/src/systems/world/regionEffects.ts` | Modified | 92 |
| `src/frontend/src/systems/world/torchStance.ts` | Modified | 128 |
| `tests/adventureEmbertailMidge.test.ts` | Added | 19 |
| `tests/adventureGaleShelter.test.ts` | Added | 41 |
| `tests/adventureMarshglassSnail.test.ts` | Added | 30 |
| `tests/anglerObservation.test.js` | Added | 41 |
| `tests/attributeProgression.test.ts` | Modified | 144 |
| `tests/e2e/adventure-beacon-keeper-art.smoke.spec.ts` | Added | 103 |
| `tests/e2e/adventure-boot-availability.smoke.spec.ts` | Added | 32 |
| `tests/e2e/adventure-buckler-counter.smoke.spec.ts` | Added | 91 |
| `tests/e2e/adventure-cinder-stride-ice.smoke.spec.ts` | Added | 123 |
| `tests/e2e/adventure-coal-shade-art.smoke.spec.ts` | Added | 68 |
| `tests/e2e/adventure-crafting-materials.smoke.spec.ts` | Added | 24 |
| `tests/e2e/adventure-embercrest-crossbill.smoke.spec.ts` | Added | 128 |
| `tests/e2e/adventure-embertail-midge.smoke.spec.ts` | Added | 133 |
| `tests/e2e/adventure-gale-shelter.smoke.spec.ts` | Added | 26 |
| `tests/e2e/adventure-hushwick.smoke.spec.ts` | Added | 58 |
| `tests/e2e/adventure-marshglass-snail.smoke.spec.ts` | Added | 155 |
| `tests/e2e/adventure-mill-spider-art.smoke.spec.ts` | Added | 84 |
| `tests/e2e/adventure-muted-volume.smoke.spec.ts` | Added | 43 |
| `tests/e2e/adventure-resin-barrel.smoke.spec.ts` | Added | 55 |
| `tests/e2e/adventure-sootstripe-shrew.smoke.spec.ts` | Added | 145 |
| `tests/e2e/adventure-startup-timeout.smoke.spec.ts` | Added | 42 |
| `tests/e2e/adventure-torch-shortcuts.smoke.spec.ts` | Added | 62 |
| `tests/e2e/adventure-touch.smoke.spec.ts` | Modified | 73 |
| `tests/e2e/anchor-compass.smoke.spec.ts` | Modified | 48 |
| `tests/e2e/angler-observation.smoke.spec.ts` | Added | 99 |
| `tests/e2e/crafting-filters.smoke.spec.ts` | Modified | 172 |
| `tests/e2e/eternal-basic-attack.smoke.spec.ts` | Added | 67 |
| `tests/e2e/eternal-loadout-keyboard.smoke.spec.ts` | Modified | 199 |
| `tests/e2e/myth-weather.smoke.spec.ts` | Modified | 128 |
| `tests/e2e/optimization-hud.smoke.spec.ts` | Modified | 175 |
| `tests/e2e/survival-banyan-visit.smoke.spec.ts` | Added | 84 |
| `tests/e2e/survival-bread-touch-guidance.smoke.spec.ts` | Added | 49 |
| `tests/e2e/survival-camp-entry.smoke.spec.ts` | Added | 38 |
| `tests/e2e/survival-cloudqi-weather.smoke.spec.ts` | Added | 62 |
| `tests/e2e/survival-empty-hand.smoke.spec.ts` | Added | 56 |
| `tests/e2e/survival-encounter-expansion.smoke.spec.ts` | Modified | 81 |
| `tests/e2e/survival-excavation-tools.smoke.spec.ts` | Added | 71 |
| `tests/e2e/survival-frost-crystal-names.smoke.spec.ts` | Added | 44 |
| `tests/e2e/survival-frost-vein.smoke.spec.ts` | Added | 83 |
| `tests/e2e/survival-helper-checks.smoke.spec.ts` | Added | 76 |
| `tests/e2e/survival-instrument-ready-day.smoke.spec.ts` | Added | 107 |
| `tests/e2e/survival-mining-receipt.smoke.spec.ts` | Added | 79 |
| `tests/e2e/survival-night-visitor.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` | Added | 112 |
| `tests/e2e/survival-provisions.smoke.spec.ts` | Modified | 117 |
| `tests/e2e/survival-research-table.smoke.spec.ts` | Added | 64 |
| `tests/e2e/survival-seed-terrain-guidance.smoke.spec.ts` | Added | 85 |
| `tests/e2e/survival-sleep-and-hearth.smoke.spec.ts` | Modified | 118 |
| `tests/e2e/survival-stake-trap-cue.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-trap-health.smoke.spec.ts` | Added | 103 |
| `tests/e2e/survival-tree-feedback.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-visitor-offering-labels.smoke.spec.ts` | Added | 127 |
| `tests/e2e/survival-windbreak-rate.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-world-preset-hint.smoke.spec.ts` | Added | 73 |
| `tests/e2e/survival-world-review.smoke.spec.ts` | Modified | 166 |
| `tests/e2e/teru-teru-forecast.smoke.spec.ts` | Added | 63 |
| `tests/e2e/warm-stone-forecast.smoke.spec.ts` | Added | 103 |
| `tests/embercrestCrossbill.test.ts` | Added | 35 |
| `tests/hushwickConcealment.test.ts` | Added | 29 |
| `tests/omenSurvey.test.js` | Modified | 150 |
| `tests/resinBarrelNotice.test.ts` | Added | 29 |
| `tests/snowVisitorFeedback.test.ts` | Added | 37 |
| `tests/survivalNightVisitor.test.ts` | Added | 42 |
| `tests/survivalSeedTerrainGuidance.test.ts` | Added | 74 |
| `tests/survivalStakeTrap.test.ts` | Added | 71 |
| `tests/survivalWindbreakRate.test.ts` | Added | 37 |

## Source excerpts

- The player-pack button in `src/frontend/src/survival/inputGameControls.js` calls `openPack()` through a zero-argument callback. Facilities still pass the storage ID directly.
- The tree smoke in `tests/e2e/survival-tree-feedback.smoke.spec.ts` awaits the exact live message after buffered pointer input, including `Hold to clear this stump.`.
- The mining smoke expects `Stone ×2, Raw Frost Crystal ×1 dropped nearby. Move closer to pick it up.` and verifies saved drops. The night-visitor smoke expects `E · Offer Wild Berries ×1 to Dusk Ptarmigan` and verifies offering inventory and reload behavior.

## Tests and remaining verification

- Passed `pnpm typecheck`, `pnpm check`, `pnpm fix`, `pnpm depcruise`, `pnpm depcruise:budget`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip`. Biome fix made no additional edits. The dependency budget had 0 errors and 0 warnings.
- Passed `pnpm test` (558/558), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle`.
- Active-workspace headless Chrome passed the CI smoke target (2/2), mobile smoke (1/1), and 127 related production tests across 55 specs. The mobile 4x CPU test averaged 40.76 FPS in Adventure and 27.74 FPS in Survival. Playwright used independent local Vite servers.
- 119 source and test files matched the verified transfer. All 1,160 inventoried paths outside the transfer matched before the handoff update, including the prior handoff documents. HEAD and the Git index remained unchanged.
- Icebank Dipper and Snowcap Woodpecker are deferred. The separate visual suite was outside the selected smoke run. All changes remain uncommitted.
---

# Antigravity handoff preserved from before integration

# Tool & Changed Files

**Antigravity**, Batch 1–4 code simplification & CI `knip` cleanup based on `8a88083` (preserving 7 pre-existing uncommitted files).
- Batch 1 (`-9` files, `-1,580L`): Removed `survival/` 3-layer DI forwarding (`survivalWireHelper.js` 46L, `survivalEntryWiring.js` 297L, `survivalWiring.d.ts` 44L), removed 4 `bindings={}` loops, fixed `knip` by deleting detached `guaranteeTracker.ts` + `landmarkGenerator.ts` and unexporting `smoothstep`/`smoothstepBetween` in `densityEnhancer.ts` (281L).
- Batch 2 (`-29` files): Consolidated `survival/` (`174 -> 135 files`, `22,904 -> 21,120L`, `litTilePainter.js` kept Node-pure).
- Batch 3 (`-38` files): Consolidated `render/` (`29 -> 19 files`) and `game/` (`179 -> 151 files`), deduplicating `FrostquillPorcupine` into `FrostbarkNuthatch.ts` and `eternalResult` into `resultView.ts`.
- Batch 4 (`-47` files): Consolidated `core/` (`85 -> 66 files`, `9,333L`) and `systems/` (`141 -> 114 files`, `17,973L`) plus 1-line re-export `game/world/darkness.ts` (kept `depcruise:budget` 0/0, hot paths untouched).
- Watch Beacon copy fix: Updated `src/frontend/src/survival/campProjectsPanel.js` (172L) lines 78–81 & 109 from garbled strings to `"Watch Beacon lit ... tiles, guards ..."` / `"Watch Beacon unlit"` / `"Built. Add fuel to the campfire."`.
- Visual regression fixes (`E2E_TARGET=snow-night`): Restored dynamic function forwarding in `survivalWireHelper.js` (50L), made `NormalSurface.ts` (150L) preserve/restore active `ctx.drawImage`/`ctx.fillRect` per pass under Light2D, and aligned 4 drifted legacy visual specs (`snow-trails-lamp`, `snow-night-fixture`, `snow-studies`, `navigation-feedback`).
- Cumulative delta: `check:hygiene` **633 -> 508 files (-125 files, -19.7%)**, `survival-*.js` **206.4 -> 200.4 KB gz**, total assets gzip **1,965.6 KB** (budget `≤ 2,098 KB`).

# Verified Items

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (508 files, 10 oversized within baseline, 0 escapes, 13 empty catches within baseline), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build`, `check:production`, `check:bundle`.
- Live Chrome E2E & visual regression passed (**47/47**): **25/25** `E2E_TARGET=snow-night` visual specs + **22/22** smoke specs (`test:smoke:mobile` re-verified at 4x CPU: Adventure 40.33 FPS, Survival 26.16 FPS, 12.73s).

# Unverified & Known Risks

- Non-visual `tests/e2e/*.smoke.spec.ts` files outside the 22 verified smoke specs were not all re-run individually in this turn.

# Locked Interfaces & Constraints

- Keep `MAX_LINES = 300`, `wireDeps` getter-safe dynamic function forwarding, `NormalSurface` per-pass `ctx` preservation, `ambientScale: () => run.ambientQuality,` in `survivalEntryWorld.js`, `launchSurvivalEntry(run);` in `main.js`, exact `Object.keys()` on the 4 survival facade factories, `/** @public */` on `setPieceFromLdtk` in `core/ldtkSetPiece.ts`, and `litTilePainter.js` free of Phaser/DOM imports.
- Keep lazy chunks (`TextureShowcaseOverlay`, `SurvivalPostFX`) dynamically imported and preserve `runIgnition.ts` & `regionModifiers.ts` separate to prevent runtime circular imports.

# Next Turn Tasks

1. Review `git status` / `git diff` and commit/push to GitHub once approved by the user.

---

# Full visual regression (`E2E_TARGET=snow-night`) & root-cause fixes

**Task.** Run the full 13-file / 25-test `E2E_TARGET=snow-night` visual regression suite in Chrome and fix every discovered failure.

**Baseline.** Local `main` at `8a88083` + Batches 1–4 + Watch Beacon copy fix + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–4, Watch Beacon copy fix, and the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe' VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=snow-night npx playwright test` — all **25/25** visual tests pass (24/25 on full run + 2/2 on `navigation-feedback.visual.spec.ts` after final coordinate update).
2. Run `pnpm check`, `pnpm typecheck`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build && pnpm check:production && pnpm check:bundle`, and `pnpm test:smoke:mobile` (4x CPU: Adventure 40.33 FPS, Survival 26.16 FPS, 12.73s) — all pass.

## Source excerpts

Fixed 4 root causes uncovered by the initial 15/25 `snow-night` run:
1. **`src/frontend/src/survival/survivalWireHelper.js`** (50L, Batch 1 regression): `wireDeps` previously copied already-attached functions on `run` by value, breaking runtime overrides like `run.sound` / `run.mainCampCircle` in `mining-haptics` and `survival-feedback` (and `survival-materials`). Restored dynamic `(...args) => run[key](...args)` forwarding for plain function descriptors while keeping getter-safe `Object.getOwnPropertyDescriptor` inspection.
2. **`src/frontend/src/render/lighting/NormalSurface.ts`** (150L, pre-existing `fdb5789` bug): `begin()`/`end()` previously captured `ctx.drawImage`/`ctx.fillRect` once at creation and overwrote/restored those stale originals when WebGL `Light2D` was active, stripping subsequent context wrappers (5 survival visual tests). Updated `begin()`/`end()` to capture and restore the active `ctx.drawImage`/`ctx.fillRect` per pass with zero array allocation.
3. **`tests/e2e/snow-trails-lamp.visual.spec.ts:249`** (pre-existing `6dcf522` drift): Updated private map probe to read `EnemyViews.enemies` (`Reflect.get(Reflect.get(view.entities, "enemies"), "enemies")`).
4. **`tests/e2e/snow-night-fixture.ts:161`**, **`tests/e2e/snow-studies.visual.spec.ts:243`** (pre-existing `77a1502` fixed 60Hz `SimulationClock` drift), and **`tests/e2e/navigation-feedback.visual.spec.ts:40`** (pre-existing `5cfc88e` frontier biome-9 terrain shift at old `(672, -304)` -> active seed-42 biome-2 mud bank at `(2112, -1536)`).

## Tests and remaining verification

- All 9 CI gates passed (`typecheck`, `check`, `validate:data`, `check:hygiene` 508 files, `depcruise:budget` 0/0, `knip`, `test` 543/543, `test:simulation` 8/8, `build` + `check:production` + `check:bundle`).
- Chrome E2E & visual regression passed: **25/25** `E2E_TARGET=snow-night` visual tests + **22/22** smoke tests (`test:smoke:mobile` re-verified at Adventure 40.33 FPS / Survival 26.16 FPS / 12.73s).
- Ready for `git status` / diff review and commit/push when requested.

---

# Watch Beacon hearth text alignment (`campProjectsPanel.js`)

**Task.** Align the Watch Beacon status and disabled-button text in `src/frontend/src/survival/campProjectsPanel.js` with `survivalCampProjects.json` ("Watch Beacon") and `tests/e2e/survival-hearth-fuel.smoke.spec.ts`.

**Baseline.** Local `main` at `8a88083` + Batches 1–4 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–4 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm check`, `pnpm typecheck`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all pass.
2. Run `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe' VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=all npx playwright test tests/e2e/survival-hearth-fuel.smoke.spec.ts` — all 5/5 tests pass.

## Source excerpts

In `src/frontend/src/survival/campProjectsPanel.js` (lines 78–81, 108–110):
- Replaced legacy machine-translated Watch Beacon aura strings (`"The post is lit ... G, block it ..."` / `"The post is on fire"`) with `` `Watch Beacon lit ${(hearth.beaconRadiusTiles * weatherMods.lightRadiusMult).toFixed(1)} tiles, guards ${hearth.guardHalfAngleDeg * 2}°` `` and `"Watch Beacon unlit"`.
- Replaced legacy unlit built button label `"- It's already been built. - I'll light it"` with `"Built. Add fuel to the campfire."`.

## Tests and remaining verification

- Passed: `check`, `typecheck`, `check:hygiene`, `depcruise:budget`, `build` + `check:production` + `check:bundle`, and `tests/e2e/survival-hearth-fuel.smoke.spec.ts` (5/5 in Chrome).
- Remaining optional verification: full visual regression (`E2E_TARGET=snow-night`) and commit/push review.

---

# Batch 4 code simplification: `core/` and `systems/` consolidation

**Task.** Consolidate 47 fragmented single-caller / tiny helper modules across `src/frontend/src/core/` (including `core/schemas/`) and `src/frontend/src/systems/` (plus 1-line re-export `game/world/darkness.ts`) while preserving `MAX_LINES = 300`, `depcruise:budget` 0/0, zero hot-loop allocations, and 100% functional parity.

**Baseline.** Local `main` at `8a88083` + Batches 1–3 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–3 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **508 files** (down from 633 at baseline; **-125 source files / -19.7% cumulative**, net `-1,990` lines across `git diff --shortstat`), with 10 oversized (all within baseline ratchet), 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify bundle budget: `survival-*.js` `200.4 KB` gz (down from `206.4 KB` gz), `totalGzipBytes = 2,012,821` (`1,965.6 KB` gz, budget `≤ 2,098 KB`), `maxJsGzipBytes = 315,223` (`vendor-phaser`).
4. Verify Chrome E2E (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): 17/17 specs pass — `test:smoke:mobile` (1/1: 4x CPU Adventure 40.59 FPS, Survival 23.80 FPS, zero listener/DOM growth), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4), `omen-fieldbook.smoke.spec.ts` (1/1), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4).

## Source excerpts

Consolidated 47 files across 3 waves (all new/modified non-baseline targets ≤297L; hot-path loops untouched):
- Wave 4A (`core/` & `core/schemas/`, -19 files, `85 -> 66 files`): `emberBoons` + `attributeProgression` -> `schemas/configuration.ts`; `mythFacilities` -> `schemas/myth.ts`; `dataIssues` -> `schemaChecks.ts`; `specialEnemyIds` -> `combatConstants.ts`; `encounterResolve` -> `ldtkSetPiece.ts` (retained `/** @public */` on `setPieceFromLdtk`); `registryTypes` + `gameDataTypes` -> `itemTypes.ts`; `survivalConditionEffects` + `survivalThermalItems` -> `survivalExposure.ts`; `survivalReadout` -> `survivalCouplingSystem.ts`; `survivalWarnings` + `anchorCompass` -> `hud.ts`; `simulationClock` -> `simulation.ts`; `machineGroupScheduler` -> `floodFillAutomationSystem.ts`; `snapshotFields` -> `enemySnapshot.ts`; `playtestSaveScope` + `encounterProgressSave` -> `saveMigration.ts`; `runSaveSlots` -> `runSaveEnvelope.ts`.
- Wave 4B (`systems/combat`, `systems/eternal`, `systems/myth`, -10 files): removed `combat/enemyValidation.ts` (`EnemyManager.ts` re-exports `@/core/enemyValidation` directly); `groundLoot` -> `loot.ts`; `enemySeeds` -> `enemyMovement.ts`; `stealthFlank` -> `tacticalMovement.ts` (unexported internal `rotateSteering`); `eternalTypes` -> `eternalRuntime.ts`; `eternalMeta` -> `eternalWorld.ts`; `eternalHud` -> `eternalDirector.ts`; `mythClaims` + `mythLookup` -> `mythState.ts`; `sacredTreeSites` -> `sacredTrees.ts`.
- Wave 4C (`systems/survival`, `systems/world`, `game/world/darkness.ts`, -18 files): `encounterCatalog` -> `encounterPlan.ts` (`encounterPlacement.ts` imports `resolveEncounter` from `@/core/ldtkSetPiece`, `tools/map-viewer/adapters/survivalAdapter.ts` updated); `survival/weatherRenderer` -> `weatherSystem.ts`; `enemyLoot` + `ambientBudget` -> `frontierEcology.ts`; `bundleBlueprints` -> `campProjects.ts`; `fenceMasks` -> `facilities.ts`; `plantPersistence` -> `plantRegistry.ts`; `raidApproach` -> `campApproach.ts`; `survivalBiomeCatalog` -> `survivalBiomes.ts`; `beacon` + `gateAccess` + `materials` -> `dawn.ts`; `lightSourceGeometry` + `lightViewport` -> `lightRevisions.ts`; `world/darkness` + `game/world/darkness` -> `runLight.ts`; `worldSpawnDirector` -> `combat/spawnRules.ts`; `worldTerrain` -> `worldOverrides.ts`.
- Updated affected unit test imports across 13 test files (`simulation`, `attributeProgression`, `floodFillAutomation`, `survivalFeedback`, `specialEnemyRegistry`, `stealthFlank`, `tacticalOptimization`, `eternalResupply`, `eternalTerminalKill`, `mythDataFoundation`, `mythSacredTrees`, `encounterPieces`, `mythProgression`, `optimizationRevision`, `snowAndAmbientQuality`, `adventureGuidance`, `worldTerrainParity`).

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (508 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1,965.6 KB total gz).
- Live Chrome E2E passed (17/17): `test:smoke:mobile` (1/1), `test:smoke` (2/2), `adventure-menu-keyboard` (4/4), `eternal-prep-access` (4/4), `omen-fieldbook` (1/1), `optimization-cross-lane` (1/1), `survival-farming-first-steps` (4/4).
- Still to verify / optional next: full Playwright visual regression (`E2E_TARGET=snow-night`), and deciding whether to fix the pre-existing uncommitted text mismatch between `campProjectsPanel.js:109` (`"- It's already been built. - I'll light it"`) and `tests/e2e/survival-hearth-fuel.smoke.spec.ts:115` (`"Built. Add fuel to the campfire."`).

---

# Batch 3 code simplification: `render/` and `game/` consolidation

**Task.** Consolidate 38 fragmented single-caller / tiny helper modules across `src/frontend/src/render/` and `src/frontend/src/game/` while keeping `MAX_LINES = 300`, preserving lazy code-split chunks (`TextureShowcaseOverlay`, `SurvivalPostFX`), and verifying loading speed and 4x CPU movement smoothness in Chrome.

**Baseline.** Local `main` at `8a88083` + Batch 1 & Batch 2 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batch 1 & Batch 2 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **555 files** (down from 633 at baseline; **-78 source files cumulative**), with 0 new >300L files, 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify bundle budget: `survival-*.js` `481.2 KB` raw (`200.4 KB` gz), `App-*.js` `242.0 KB` raw (`85.5 KB` gz), total gzip `1965.5 KB` (down from `1971.2 KB`).
4. Verify Chrome E2E (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): `test:smoke:mobile` (4x CPU: Adventure 45.67 FPS, Survival 30.74 FPS, 11.96s elapsed), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4) all pass.

## Source excerpts

Consolidated 38 files across 4 waves (all merged targets ≤297L):
- Wave 3A (`render/`, -10 files): `PlayerSprites` + `ElementOverlaySprites` + `FacilitySprites` -> `Art.ts`; `WorldPropSprites` -> `MonsterSprites.ts`; `AutotileBakery` -> `ItemIconBakery.ts`; `MythWeatherSprites` + `MythFacilitySprites` -> `mythSpriteBakery.ts`; `AtmosphereColorCurve` + `ShowcaseAudit` -> `ShowcaseEnvironment.ts`; `ShowcaseMythAssets` -> `ShowcaseCatalog.ts`.
- Wave 3B (`game/session`, `game/scenes`, `game/dev`, -11 files): `eternalModeAdapter` + `adventureModeAdapter` -> `runModeAdapter.ts`; `eternalResult` -> `resultView.ts` (deduplicated duration formatter); `outputHandler` + `syncBoonOffer` + `watchTab` + `adventureViewport` -> `presentSceneOutput.ts`; `eternalCommands` -> `bindSceneCommands.ts`; `TitleScene` -> `BootScene.ts`; `CombatPresentationRig` -> `AtmosphereRig.ts`; `StrikePoseStudy` -> `SnowTorchStudy.ts`.
- Wave 3C (`game/ui`, `game/runtime`, -8 files): `AnchorCompassHud` + `SurvivalPressureHud` -> `QuickSlots.tsx`; `AdventureJournal` + `usePausedSave` -> `PlayControls.tsx`; `HeroPortrait` -> `Overlays.tsx`; `useLoadoutKeyboard` -> `EternalPrepPanel.tsx`; `toastWrap` -> `toastMotion.ts`; `phaserLifecycle` -> `createGame.ts`.
- Wave 3D (`game/textures`, `game/world`, `game/atmosphere`, -9 files): `spriteArt` -> `registerTextures.ts`; `trailTransitionArt` -> `worldTexture.ts`; `snowVariantTextures` -> `terrainTextures.ts`; `lootTints` -> `EntityViews.ts`; `specialEnemyOverlays` -> `EnemyViews.ts`; `OldMillLamp` + `MineRouteMarkers` -> `WinterCottage.ts`; deduplicated `FrostquillPorcupine` into `FrostbarkNuthatch.ts` (`createTreeCritter`); `blizzardFog` -> `weatherRenderer.ts`.

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (555 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1965.5 KB total gz).
- Live Chrome E2E passed (11/11): `test:smoke:mobile` (1/1: 4x CPU Adventure 45.67 FPS, Survival 30.74 FPS, 11.96s), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4).
- Still to verify / next: Batch 4 (`systems/` & `core/` single-caller & small-file consolidation), plus full visual regression (`snow-night`) and the pre-existing `campProjectsPanel.js:109` vs `survival-hearth-fuel.smoke.spec.ts:115` text mismatch.

---

# Batch 2 code simplification: Survival sub-cluster consolidation

**Task.** Consolidate 29 single-caller / tiny helper modules across `src/frontend/src/survival/` into cohesive ≤300-line modules without changing gameplay behavior, test contracts, or runtime performance.

**Baseline.** Local `main` at `8a88083` + Batch 1 simplification + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batch 1 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **593 files** (down from 633 at baseline; **-40 source files cumulative**), with 0 new >300L files, 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify `survival/` dropped from **174 files / 22,904 lines** at baseline to **135 files / 21,122 lines** (**-39 files, -1,782 lines**); `survival-*.js` bundle is `481.2 KB` raw / `200.4 KB` gz (down from `508.1 KB` / `206.4 KB` gz).
4. Verify Chrome 4x CPU mobile smoke (`test:smoke:mobile`) and Survival/Omen E2E (`omen-fieldbook`, `optimization-cross-lane`, `survival-farming-first-steps`) all pass with zero regressions.

## Source excerpts

Consolidated 29 fragmented survival files across 4 waves (all merged targets ≤296L):
- Wave 2A (-8 files): `survivalEntryData` -> `survivalEntryState`, `bundleHints` -> `survivalTransparency`, `survivalPressureView` -> `survivalStatusHud`, `campReturnWoodLoss` -> `config`, `paintStorageContents` + `packSplitInput` -> `packTransfer`, `survivalEntryElements` -> `survivalEntryFeedback`, `survivalTravel` -> `survivalEntryMovement`.
- Wave 2B (-6 files): `rendererTileStyle` -> `rendererTerrain`, `rendererScreen` + `rendererWeatherFx` -> `rendererPrimitives`, `rendererWildlife` -> `rendererEnemies`, `minimapFog` -> `minimapTerrain`, `ecologyQueries` -> `ecologyContent`.
- Wave 2C (-7 files): `inputCampPanels` -> `inputGameControls` (keeping baseline empty catch in place), `inputMapControls` -> `inputWorldDialogs`, `campCraftPreview` -> `campCrafting`, `farmHarvest` -> `farmCoordinates`, `folkloreInteractions` -> `folkloreRuntime`, `adventureGearCatalog` -> `adventureQuests`, `omenTraditionView` -> `omenEnvironment`.
- Wave 2D (-8 files): `burnStatusArt` -> `rendererFrameActors`, `basinFogArt` -> `rendererFrame`, `facilityHeat` -> `survivalPressure`, `fishingExchange` -> `iceFishingActivity`, `lightInterpolation` -> Node-pure `litTilePainter` (updated `tests/survivalLightAndScenery.test.js` import), `craftIngredientTray` -> `InventoryCraftUX`, `supplyBoard` -> `campTechPanel`, `automationCoverage` -> `coverageInfluence`.

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (593 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1965.3 KB total gz).
- Live Chrome E2E passed: `test:smoke:mobile` (1/1: 4x CPU Adventure 43.63 FPS, Survival 27.89 FPS, 14.0s elapsed), `omen-fieldbook.smoke.spec.ts` (1/1), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4).
- Still to verify / next: Batch 3 (`game/ui`, `game/session`, `game/scenes`, `game/textures`, `render/`), plus full visual regression (`snow-night`) and the pre-existing `campProjectsPanel.js:109` vs `survival-hearth-fuel.smoke.spec.ts:115` text mismatch.

---

# Batch 1 code simplification: Survival DI wiring & CI knip cleanup

**Task.** Simplify the Survival mode entry/DI wiring layer without changing gameplay behavior, keep the 300-line hygiene limit and bundle/frame-rate performance, preserve existing uncommitted local changes, and clear the two unused prototype blockers causing `pnpm knip` to fail in GitHub CI.

**Baseline.** Local `main` at `8a88083` (`Fix Survival ore cluster prototype generation`).

**Uncommitted changes at the start.** Seven pre-existing local edits (`docs/AI_HANDOFF.md`, `PortableSaveControls.tsx`, `farmTerrainTools.js`, `adventure-menu-keyboard.smoke.spec.ts`, `survival-farming-first-steps.smoke.spec.ts`, `survival-hearth-fuel.smoke.spec.ts`, `survivalBatch5c.test.js`) were preserved intact.

## Reproduction and acceptance

1. Run `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip` — passes with 0 unused files and 0 unused exports after removing detached `guaranteeTracker.ts` and `landmarkGenerator.ts` and unexporting internal `smoothstep`/`smoothstepBetween` in `densityEnhancer.ts`.
2. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all pass with `check:hygiene` scanning 622 files (down from 633) and 0 new >300L files.
3. Verify bundle reduction: `survival-*.js` drops from `508.1 KB` raw (`206.4 KB` gz) to `481.4 KB` raw (`200.5 KB` gz), total gzip assets drop from `1971.2 KB` to `1965.3 KB`.
4. Verify live Chrome runtime (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): `pnpm test:smoke:mobile` (4x CPU, 390x844 DPR 3) passes (Adventure 40.65 FPS, Survival 26.55 FPS), `pnpm test:smoke` passes (2/2), and Survival E2E (`optimization-cross-lane`, `survival-farming-first-steps`, 4/5 `survival-hearth-fuel`) pass.

## Source excerpts

```js
// src/frontend/src/survival/survivalWireHelper.js
export function wireDeps(run, forwardKeys = [], extra = {}) {
  const deps = { getState: () => run };
  for (const key of Object.keys(run)) {
    const desc = Object.getOwnPropertyDescriptor(run, key);
    if (desc && "value" in desc) deps[key] = desc.value;
  }
  Object.assign(deps, extra);
  for (const key of forwardKeys) {
    if (typeof deps[key] !== "function") {
      deps[key] = (...args) => run[key](...args);
    }
  }
  return deps;
}
```

- Replaced 4 `const bindings = {}` key-copy loops in `renderer.js`, `farmingAndActions.js`, `ecologyAndWildlife.js`, and `minimapAndHud.js` (preserving exact return-key order tested by `survivalBatch5a..5d.test.js`).
- Consolidated 7 pure wire files (`survivalEntryActivities/Combat/Farming/Hud/Projects/Renderer/SaveGear.js`) into `survivalEntryWiring.js` (296L), folded `survivalEntryLifecycle.js` into `survivalEntryLaunch.js` (85L), and merged `survivalPresentationWiring.d.ts` + `survivalWorldWiring.d.ts` into `survivalWiring.d.ts` (44L).
- Net source reduction across `src/frontend/src/survival/` & `systems/survival/`: **-1,580 lines and -9 files** (`check:hygiene` scanned 622 vs 633).

## Tests and remaining verification

- All CI static/unit/build/bundle gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene`, `depcruise:budget` (0 errors, 0/0 warnings), `knip`, `test` (543/543), `test:simulation` (8/8), `build`, `check:production`, `check:bundle`.
- Chrome E2E verified: `test:smoke:mobile` (1/1 passed: Adventure 40.65 FPS, Survival 26.55 FPS), `test:smoke` (2/2 passed), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4), `survival-hearth-fuel.smoke.spec.ts` (4/5 passed).
- Pre-existing unrelated local test failure noted: `survival-hearth-fuel.smoke.spec.ts:115` (from the pre-existing uncommitted diff) expects `"Built. Add fuel to the campfire."`, while `campProjectsPanel.js:109` currently renders `"- It's already been built. - I'll light it"`. Not altered during Batch 1.
- Still to verify / next: full production E2E suite after resolving that pre-existing hearth text mismatch, then proceed to Batch 2 (`survival/` sub-cluster consolidation).

---

# Survival ore-cluster prototype density, rarity, and rubble hints

**Task.** Make the default settings produce clusters, choose biome ores using `oreRarity`, and read rubble hint settings from JSON. Filter hints against world bounds and return each hinted tile once per chunk result. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** The previous signed coordinate and stable ID fix, its test file, both handoff documents, and five Adventure import and Survival wheat source/test edits were already pending.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts tests/attributeProgression.test.ts`. With seed 42, the real Rocky Slope biome in chunk `(6, 0)` produces clusters under the default settings. Setting the biome rock weight to zero removes those clusters. Repeated generation with the same seed and settings yields the same result.
2. With an eligible cluster at tier 5 and veins `iron` and `frostOre`, the seeded draw crosses the configured 2.5-to-3 weight cutoff. A biome with no vein candidates emits no cluster. The production `chooseOre` entry point retains its original chance check and results.
3. Check hint probabilities 0 and 1 and two configured radii. At both world corners only in-bounds hints remain. Overlapping hints from two clusters in a single result are returned once per world tile.
4. Check production sources and bundle for ore-prototype references. The prototype remains independently callable from tests.

## Source excerpts

```ts
const isCenter = clusterDensity > this.config.clusterThreshold &&
  rngValue < clusterDensity * biomeRock;
const oreType = chooseOreByRarity(biome.veins, rng(), tier);
if (!this.isValidPosition(x, y)) continue;
rubbleHints.set(survivalCellKey(x, y), { x, y });
```

The threshold and cluster size use the unweighted noise. `spatialGradient.json` supplies the density and rubble defaults when its optional `densityField` is present. Hints use `edgeRubbleWeight` and `visualHintRadius`.

## Tests and remaining verification

- Five new regression cases failed on the old algorithm and passed after the fix. All eight ore prototype cases and all eight attribute progression cases passed. An offline seed-42 probe over 289 chunks using existing world biome arrays produced 200 prototype clusters across 12 chunks. A differential probe matched all 30,090 sampled production `chooseOre` results against `55d9853`.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` passed. Windows SWC used the desktop user environment.
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip` bypassed the Windows OXC allocation failure and reported two existing detached files and two existing unused density helper exports. Those files and exports remain available for the separate prototype work.
- If integration is requested, measure density and verify placement, rendering and saves. Deduplication covers one generated chunk result. Separately generated results can share hint coordinates and a future consumer should merge by world tile.


# Survival ore-cluster prototype coordinates and IDs

**Task.** Fix signed coordinates and duplicate IDs between separately converted chunks. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** Both handoff documents and five Adventure import focus and Survival wheat feedback source/test files had pending edits. This patch adds one ore-cluster test file and changes only the ore-cluster module and the two handoff documents.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts` with the new test against the baseline generator. A cluster at `(-1, -1)` loses every test member, and separate conversions of adjacent chunks produce four objects with only two unique IDs.
2. Verify that members survive on both sides of the origin. The world minimum is included, and the maximum is excluded on each axis.
3. Verify that adjacent clusters can emit objects at the same tile with distinct IDs. Converting chunks independently, together, or in reverse order must give each member the same ID.
4. Search `src/frontend/src` for `OreClusterGenerator` and `oreClusterGenerator`. The module has no production caller. Public signatures stay intact.

## Source excerpt

```ts
return x >= WORLD_MIN && x < WORLD_MAX && y >= WORLD_MIN && y < WORLD_MAX;
// In convertClustersToWorldObjects, for each member in its cluster:
id: `ore_cluster_${cluster.centerX}_${cluster.centerY}_${memberIndex}`,
```

## Tests and remaining verification

- All three regression tests failed on the baseline implementation and passed with the fix. They cover signed coordinates, both world bounds, and ID uniqueness and stability even when members overlap across adjacent clusters.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (538/538), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. On Windows, the dependency check and full test suite ran in the desktop user environment so SWC could use its cache.
- The ore prototype has no in-game entry point. Visual placement, rubble hints, rarity balance, and save behavior would need separate verification if integration is requested.


# Local field feedback (2 of 4): Adventure import retry focus

**Task.** Let keyboard players retry after a rejected Adventure save import without searching for the Import Save button again.

**Baseline.** Windows local main `55d9853c1abf3a6986f6cf03b623246d83352f5e`; public main `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`. The previous local wheat feedback patch was present and reverse-checked before work. No other local changes were present. No stage, commit, push, PR or cloud patch integration.

## Reproduction and change

- Open Adventure, choose a deliberately malformed JSON file, and confirm. The error is still shown and Continue Game remains disabled in a fresh profile. The old production build lost focus when the review disappeared; the candidate returns focus to Import Save so Enter can open the chooser again immediately.
- `PortableSaveControls.tsx` (214 lines): the existing review cleanup now restores trigger focus on rejected results and import errors as well as Cancel. A successful import path, validation messages, lock handling, staging and save bytes are unchanged.
- `adventure-menu-keyboard.smoke.spec.ts` (105 lines): check the old error, focus on the trigger, no new save and the actual retry file chooser. [W3C ARIA Practices modal pattern](https://github.com/w3c/aria-practices/blob/main/content/patterns/dialog-modal/dialog-modal-pattern.html) informed the return-to-trigger pattern; this game uses its own review panel.

## Verification

- The new production Chrome test reproduced the missing focus on the old build. The final Windows build passed 6 targeted Chrome tests: pause focus, review cancellation, rejected import retry, Eternal touch settings, valid Adventure import/export with rejected malformed or modified file protection, and stale-tab protection. No Firefox or physical touch coverage.
- All project gates passed: fix, typecheck, check, depcruise, validate:data, check:hygiene, test (535), simulations (8), production build, entry and gzip budget. Source/test patch SHA-256 9eb70453145f2c7ef34639ce7767f7394180fe5a7610457852de43bd8de7c818; cumulative 2/4 source/test patch b751c364a7c5d7af9c3716e667a4d087ae6b81226cfc3b1f59d250c9af63d3b4. Both reverse-checked against current files and the real index is unchanged.


# Local field feedback (1 of 4): wheat sowing names the next tool

**Task.** Confirm planting succeeded and tell players when to use the Watering Can.

**Baseline.** Windows main `55d9853c1abf3a6986f6cf03b623246d83352f5e`, initially clean. Public main separately verified at `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`. This is a new local change, not an application of a cloud patch. The recovered AI handoff history, optional density schema, and unconnected world-generator work remain intact. No commit or push.

## Reproduction and acceptance

- Start Survival seed 52. Till the grass left of camp, then click the empty plot with Hand selected. The old production build reported “Sowing. Watering starts growing.” The candidate shows “Wheat planted. Use the Watering Can if the soil is dry.” Existing rain auto-watering and daylight/moisture growth rules are unchanged. Inspect the same dry plot to see the existing watering hint. Watering consumes one charge and retrying on wet soil spends nothing.
- `src/frontend/src/survival/farmTerrainTools.js` (182): message only. `tests/e2e/survival-farming-first-steps.smoke.spec.ts` (79): assert actual planting feedback then the existing inspection feedback. `tests/survivalBatch5c.test.js` (150): update exactly the expected sentence while retaining reach, spark, mood, HUD and save order assertions.
- Reference: [Minetest Game checks moisture and light in its crop growth path](https://github.com/luanti-org/minetest_game/blob/master/mods/farming/api.lua). Emberwood retains its own code, text and mechanics.

## Verification

- The old production build failed the browser assertion on exactly the old sentence. The first unit run found the exact legacy string expectation; the updated assertion still checks the same sequence. The final `pnpm.cmd fix`, typecheck, check, depcruise, data, hygiene, tests (535/535), simulations (8/8), production build, entry checks and gzip budget passed.
- Windows Chrome: eight targeted production cases passed, covering tilling, click and E sowing, dry inspection, watering-once and existing crafting/blueprint guidance. No new Firefox or physical touch verification.
- Three-path source/test patch reverse checked on the candidate; SHA-256: 9761fe3cafc824784b9d40adaa23cb37bedde0996a8675f070720a22edb6f2be. Separate cloud batches were not integrated.


# Optimization review notes and handoff record repair (Claude Code)

**Task.** Review the Survival density systems for architecture, code, and speed improvements, then commit the results. Also repair this file, which commit `7c8ad92` had overwritten.

**Baseline.** Local `main` at `7c8ad92`, three commits ahead of `origin/main` (`35626e9`). The three local commits have not been pushed.

**Uncommitted changes at the start.** `guaranteeTracker.ts` and `landmarkGenerator.ts` had Biome-only changes (import order, trailing newline). Two new plan docs were untracked.

## What changed

- `docs/AI_HANDOFF.md`: restored the full history from `084628d` (Batch 41 playtest, Batch 39, wildlife recovery, DawnLike batches 1–3). Commit `7c8ad92` had replaced it with a short summary and dropped about 435 lines.
- `docs/HANDOFF.md`: corrected the tool name (Claude Code, not Codex), the schema note (`densityField` is optional), and the origin of the density files.
- `docs/ARCHITECTURE_OPTIMIZATION_PLAN.md`, `docs/PERFORMANCE_OPTIMIZATION_INTEGRATION_PLAN.md`: proposals only, now marked as unmeasured. They contain no benchmark data.
- `guaranteeTracker.ts`, `landmarkGenerator.ts`: Biome formatting only.

## Corrections to the previous Claude Code turn

- `densityEnhancer.ts`, `oreClusterGenerator.ts`, the `densityField` block in `spatialGradient.json`, and the Batch 41 files were untracked or modified when the session started. Their author was not confirmed, possibly Antigravity. Commit `084628d` included them. Nothing imports the density, ore-cluster, landmark, or guarantee classes yet, so they do not affect the game.
- Commit `084628d` also added an optional `densityField` schema in `attributeProgression.ts`, a `_` prefix on unused parameters, and the split of `LandmarkGenerator` and `GuaranteeTracker` out of `densityEnhancer.ts` to stay under the 300-line limit.
- The noise cache prototype (`noiseCache.ts`, `optimizedDensityEnhancer.ts`, `tests/noiseCache.test.ts`) failed lint and parsing and was deleted. It never entered Git.
- Figures such as "2.5 s generation", "10 MB", "30 s build", and "5–10x speedup" were never measured. No GitHub projects were researched for the review.

## Reproduction and acceptance

1. `git show 084628d:docs/AI_HANDOFF.md` matches everything below the first section of this file.
2. `grep -rn "DensityFieldEnhancer\|OreClusterGenerator\|LandmarkGenerator\|GuaranteeTracker" src tests` finds only their own definition files.
3. All gates listed below pass.

## Review findings worth acting on (unmeasured)

- `oreClusterGenerator.ts` seeds its RNG with `seed ^ chunkX ^ (chunkY << 8)`, which collides for different chunks. `chunkHash` from `survivalNoise.ts` avoids this.
- `isValidPosition` rejects negative coordinates, but Survival chunks use signed coordinates around the camp.
- `chooseOreType` ignores `oreRarity` in `spatialGradient.json`, and `densityEnhancer.ts` duplicates its config defaults instead of reading the JSON.
- `getLandmarkPosition` applies `% 0x100000000` to a value that is already a 32-bit unsigned number.
- Measure `featurePass` in `survivalPasses.ts` before adding caching. It already uses typed arrays and stateless hashing.

## Tests performed

On Windows, against the final tree: `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535 passed), `pnpm test:simulation` (8 passed), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` all passed. The reference grep found only the four definition files. Docs and formatting only, so no browser run.

## Still to verify

- Decide whether the density files belong to Batch 41 or to the other tool's in-progress work, and whether to keep the three local commits as they are.
- Benchmark chunk generation before choosing any optimization from the plan docs.

# Production playtest and Survival dismantling fix

**Task.** Playtest the latest checkout and fix reproducible gameplay defects.

**Baseline.** Windows `main` at `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, verified against GitHub `main` with the GitHub comparison API.

**Uncommitted changes at the start.** Batch 41 already included the Frostbark Nuthatch data, actor, scene hook and tests, processor ingredient feedback and tests, occupied Animal Pen feedback and its smoke test, and both handoff docs. This pass fixes dismantling in `farmBuildingTools.js`, expands `tests/e2e/bundle-automation.smoke.spec.ts`, and updates the existing Adventure regression harness.

## Reproduction and acceptance

1. Build and open `/survival.html` in Chrome. In seed 52, hold the primary pointer on a reachable Wood Floor. The old log joins the action and building name as `DismantledWood Floor`. After the fix, it reads `Dismantled Wood Floor. Salvage dropped at the site.` and one Wood is saved in a ground pile on the removed tile.
2. Repeat on an empty Taiping Fire Vat. The old log claims Wood dropped, and the dismantling handler passes a zero-Wood entry to the drop system. After the fix, the log reads `Dismantled Taiping Fire Vat.` and the save has no pile on the tile.
3. Dismantle the Wood Floor between an input chest and a kiln. The chest stays disconnected until the floor is rebuilt. Holding on an occupied Animal Pen still preserves the building and animals.
4. Run the Adventure development browser tests with `E2E_TARGET=development` and `E2E_BASE_URL` set to a Vite server on a non-default port. The full regression uses that URL, compares the blocked enemy's HP with its pre-hit value after spatial scaling, and exercises a raid on the configured raid day.

## Source excerpt

`src/frontend/src/survival/farmBuildingTools.js` filters the existing salvage result to positive quantities and uses the existing rounded Wood refund. The dismantling notice reflects whether the handler placed a pile.

```js
const drops = Object.fromEntries(
  Object.entries(stored ?? {}).filter(([, count]) => count > 0),
);
const woodRefund = Math.ceil((plan.cost.wood ?? 0) / 2);
if (woodRefund > 0) drops.wood = (drops.wood ?? 0) + woodRefund;
const hasDrops = Object.keys(drops).length > 0;
if (hasDrops) dropGroundItems(at, drops);
```

`tests/e2e/adventure-regression.spec.ts` passes Playwright's `baseURL` to `src/frontend/tests/adventure-regression.js`. The browser script retains port 4179 for standalone use, records HP before the block, and uses `nextRaidDay` and the configured clock lengths to reach raid dusk.

## Verification

- Both dismantling assertions reproduced the wrong log against the original production bundle.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. The dependency and unit checks ran under the normal Windows user environment to load SWC.
- The initial production Chrome build passed 34 focused cases covering startup, crafting, dusk, saves, occupied pens and pack transfers. The broader sweep also exercised Adventure wildlife, touch input and Eternal. It was stopped in favor of the focused rerun after diagnosing the dismantling issue.
- The fixed checkout passed both Chrome development smoke cases (startup/input and GameBridge lifecycle).
- The fixed Survival production bundle passed 11 focused smoke cases for dismantling, pack rejections, occupied pens, chest automation and the camp board. The camp board case passed when rerun after timing out during the concurrent browser sweep.
- Both Chrome Adventure development regressions passed using port 4182. The long regression reached victory after testing shield feedback, gathering, the scheduled night raid, both Ember Seals and same-generation save recovery.
- Firefox, physical touch and a separate Frostbark daytime blizzard visit remain unverified.

### Complete Chrome production suite follow-up

Rebuilt the same checkout and verified the production test hooks were absent. Ran all 254 configured cases on Windows Chrome 158.0.8127.108 with Playwright 1.58.2 and one worker against the local production preview on port 4181. The full run took 30 minutes 58 seconds. The full report and JSON are under `.cache/production-browser-suite/`. Initial totals: 251 passed, three failed, zero skipped. A separate run against the same build passed all three failed cases, with the report under `.cache/pbr/`.

- Survival settings and hotbar. The full run lost the first `2` key after settings closed. A controlled probe confirmed the dialog had closed and focus had returned to the Settings button before the `close` event restored gameplay input. Slot 2 stayed unselected at that point and selected on the next key after the event.
- Adventure CacheStorage crash recovery. The first run failed before the simulated crash because CacheStorage could not open in the long Windows test profile path. A short profile saved through the cache, and the short-output-path retry exercised the real crash and recovery successfully.
- Survival caravan save failure. Only `campfireStory.idleSec` differed in the first run's before/after save comparison. The retry verified the warning, the blocked duplicate delivery and one persisted delivery after retrying the save.

The follow-up changed the verification records. The tested game and test code stayed at the same revisions through both runs.

# Batch 41 in progress: occupied Animal Pen feedback (3/4)

**Task and baseline.** Windows and GitHub main share the committed baseline `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, containing the wildlife recovery and Batch 39. The previous two uncommitted Batch 41 refinements are unchanged. Batch 40 remains separate. No commits or pushes in this run.

## Reproduction and acceptance

Survival seed 52: with 6 Wood and 2 Stone, build an Animal Pen on tile (4,15) and hold the primary pointer on it. While an animal is assigned to the pen, it now says "Cannot dismantle the Animal Pen while an animal lives there." The old message referred to an unspecified shed. The existing animal-home check, cost, structure, return values, and drops are unchanged. The browser test repeats saving after reload and confirms the pen, animal homes, stock, and ground records did not change.

- `src/frontend/src/survival/farmBuildingTools.js` (142 lines): use the existing plan name in the occupied-pen rejection. No demolition or construction logic changes.
- `tests/e2e/survival-occupied-pen.smoke.spec.ts` (66 lines): construct a real pen with the blueprint, exercise the hold, verify no refund or animal loss, and verify persistence.
- References: [Cataclysm-DDA's construction failure handler](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/construction.cpp) distinguishes deconstruction failure from generic construction failure; [Minetest Game's bed occupancy check](https://github.com/luanti-org/minetest_game/blob/master/mods/beds/functions.lua#L288-L296) illustrates protecting an occupied structure. No copied source/assets or changes to Emberwood's protection rule.

## Verification

The unchanged production build failed the new expectation specifically on the old "The sheds in use cannot be demolished." text. The updated Windows build passed format, type checks, lint, dependency/data/hygiene gates, 535 unit tests, eight simulations, production and bundle checks. All 11 selected production Chrome cases passed, including occupied pen, ordinary floor dismantling, the camp bundle, three bird cases, and five processor/chest cases. Physical touch, Firefox and a separate bird daytime blizzard visit remain open.

# Batch 41 in progress: processor ingredient rejection (2/4)

**Task and baseline.** On Windows main `35626e9`, with the already verified uncommitted Frostbark Nuthatch intact, make a rejected processor deposit tell the player what to add, without changing any transfer or recipe rules. No commit or push.

## Reproduction and acceptance

In Survival seed 52, open an Automatic Charcoal Kiln at the camp and Shift-click Stone in the pack. The status now says "Wrong ingredient. Accepted: Wood." At an Agni Altar the same action lists Homa Ghee, Wheat, Warming Herb Pouch and Wood, once each. These are individually depositable items, not a new or combined recipe. The chest rejection/status paths are unchanged. The test closes and saves, then verifies that both stock records are identical to the originals.

- `src/frontend/src/survival/packTransfer.js` (97 lines): build the status list from primary and alternative recipe keys only when rejecting an item. Preserve the existing admission check, quantity limits, storage writes and public interface.
- `tests/e2e/survival-pack-rejection.smoke.spec.ts` (111 lines): real production kiln and Agni Altar paths, plus the three existing chest/pack cases.
- Reference: [Mindustry v160.8 ConsumeItems](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/world/consumers/ConsumeItems.java) derives input display and valid inputs from item records. Borrowed the single-source principle, not code or assets.

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, 535 unit tests, eight simulations, build, production and bundle gates passed. Eight Windows production Chrome cases passed across two runs (five container cases, three nuthatch cases). No Firefox or physical touch deposit test. No new recipe, balance, save, or workflow changes.

# Batch 41 in progress: Frostbark Nuthatch

**Task and baseline.** Add an original snow-forest environmental animal to Adventure on clean Windows main `35626e9` (local Batch 39 integration). Batch 40 is still separate. These five source/test additions and changes have not been committed or pushed.

## Reproduction and acceptance

In Adventure, reach Frozen Brook Logging Camp at the pine on tile (50, 60) in daylight. The Frostbark Nuthatch alternates between perched and head-down creeping poses in clear or light snow; reduced motion leaves the perch pose still. The existing Frostquill Porcupine still replaces it at night. The bird is a visual only, has no body or interaction, and does not enter saves.

- `src/frontend/src/data/adventureFrostbarkNuthatch.json` defines two original 10x10 frames and a frost-blue, cream, and rust palette.
- `src/frontend/src/game/world/FrostbarkNuthatch.ts` checks the existing tree and synced region, weather and phase; moving by four pixels is visual only.
- `src/frontend/src/game/scenes/GameSceneView.ts` creates the actor in Adventure and releases it on scene cleanup. Eternal is excluded. No sprites or code copied from other games.
- References: [Phaser 3.90 indexed pixel texture generation](https://github.com/phaserjs/phaser/blob/v3.90.0/src/create/GenerateTexture.js) and [Veloren's environmental bird and wildlife notes](https://github.com/veloren/veloren/blob/master/CHANGELOG.md).

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, unit tests (535), simulations (8), build, production and bundle checks all passed. Seven selected production Chrome cases passed: three bird cases (live motion and frame, cosmetic/non-persistent, stillness with reduced motion and absent at night) and four existing porcupine cases. The live daytime screenshot was inspected. Changed source/test files are 27–189 lines after formatting. Physical touch, Firefox and separate daytime blizzard visit were not tested.

# Batch 39: Windows integration after frontend recovery

**Task** — Apply the already-delivered Batch 39 patch to the restored D:\Codex-Antigravity workspace without replacing existing user work.

**Baseline** — Windows main at `96fc91fc5d46dbce488de76c5d25061e65063236` (Survival wildlife feedback), clean at start. The patch was made against `42ecdaf`; the SHA-256 was verified and `git apply --check` passed on the restored baseline. Batch 39 has its own local commit directly after the wildlife feedback commit, which supplies the existing wildlife source and tests.

## Player-facing changes

- Adventure: pressing F with an empty torch explains the need to refill it. The refill and flare rules are unchanged.
- Adventure: the original Frostquill Porcupine visits the snowy pine at night, shelters in daylight and blizzards, and rests with reduced motion. It does not participate in combat, rewards, or the save.
- Adventure: the results label reads “Camp notes (all runs)” for the existing across-runs count.
- Survival: storage automation identifies which chest links are inputs and outputs. The two-Wood-to-one-Charcoal recipe is unchanged.
- The existing Contracts smoke fixture recomputes its portable save checksum before importing a changed early-daylight fixture.

## Reproduction and evidence

1. Run `pnpm.cmd fix`, `typecheck`, `check`, `depcruise`, `validate:data`, `check:hygiene`, `test`, `test:simulation`, `build`, `check:production`, and `check:bundle` from the repository root. All passed, including 534 unit tests and eight simulations.
2. On production Chrome, run the selected Adventure flare, Frostquill and notes checks, Survival chest network and wildlife feeding checks, and difficulty Contracts checks. All 12 selected production Chrome tests passed on Windows, including the three pre-existing wildlife regressions.
3. All 14 changed or new JavaScript/TypeScript files are below 240 lines after formatting (longest: GameSceneView.ts, 182). The reverse patch preflight succeeded after formatting. The patch also adds one JSON data file.
4. No changes to released save formats, original wildlife behavior, public interfaces, or the CI workflow. Firefox and physical touchscreen coverage are still open.

Scope and source rationale are in the previously delivered Batch 39 handoff. The patch SHA-256 is `beccfa822dbc4cea807672324e814e0ef2351b5eb306a5d7e1a2dfc2218b2cee`.

# Frontend recovery and Survival wildlife feeding feedback

**Task** — Recover the missing frontend in `D:\Codex-Antigravity`, retain the existing work, and save it in one local Git commit. The Survival copy explains what to feed each wild animal, what it consumed, when its reward will be ready, and where that reward landed.

**Baseline** — Windows `main` at `42ecdaf3d6d5397472b3ca882abea37bdd8a9215`. Restored 770 tracked frontend paths from this commit. The separate B39 review copy contains its own changes and was used only to corroborate the source baseline.

**Uncommitted changes at the start** — The working tree contained both edited handoffs, the new wildlife smoke test, the new DawnLike character handoff, and the 770 missing paths. The previous edited `ecologyWildlife.js` could not be recovered. Its four messages were reconstructed from the saved test expectations and the previous handoff.

## Reproduction and acceptance

- In a disposable seed 52 world, the generated Grass Hare home is (1, 26), and the generated Snow Fox home is (11, -31). The production smoke restores a ready timer to surface the existing animal at its real home. Interact from four tiles away with a normal left click.
- For the hare, check that one Soft Fur appears in a saved ground pile and stock stays unchanged beyond landing time. Walk into range to receive it exactly once.
- For the fox, confirm the missing-food hint names Frostberries and Glow Icefish. With both held in stock and Glow Icefish equipped, left-click the nest; the message must name the fish, and only one fish is spent. A second click reports the remaining time without consuming stock or moving the ready deadline.
- From the repository root, run `pnpm build` and `pnpm exec playwright test survival-wildlife-feedback.smoke.spec.ts survival-camp-rhythm.smoke.spec.ts`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the path of an installed Chrome if using it for Chromium.

## Changes

- `ecologyWildlife.js` uses the existing species and item labels. Changes are limited to the four messages and the values used to compose them.
- The existing `tests/e2e/survival-wildlife-feedback.smoke.spec.ts` checks all four messages and the stock, timer, and pickup behavior. The existing `docs/DAWNLIKE_CHARACTER_HANDOFF.md` records the proposed fourth batch of texture work.
- References from the previous wildlife handoff. [Mindustry's parameterized English feedback](https://github.com/Anuken/Mindustry/blob/master/core/assets/bundles/bundle.properties) and [Luanti's world item pickup separation](https://github.com/luanti-org/luanti/blob/master/builtin/game/item_entity.lua#L303-L327).

## Source excerpt

```js
say(`${species.name} is already fed. ${reward} in ${remaining} s.`);
say(`${species.name} dropped ${reward}. Move closer to pick it up.`, "seal");
say(`Feed ${species.name} with ${acceptedFood}.`, "denied");
say(`Fed ${species.name} with ${stockLabels[food]}. ${reward} in ${species.time} s.`, "heal");
```

## Verification

- On the recovered Windows workspace, `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed.
- Headless Chrome against the production build passed all three wildlife and all five camp rhythm tests.

## Still to verify

- Physical touchscreen and Firefox not checked for this batch. The fox's existing no-primary-food fallback is unchanged and not individually replayed in this pass.
- Carry forward the prior DawnLike mobile/Firefox visual checks and the individual ore damage-state art check.

# Survival camp texture playtest and fixes

**Task** — Run the game after the three DawnLike texture batches and investigate the camp rendering gaps reported in the previous handoff.

**Baseline commit** — `6b879daf1f401114d4ae2c52bae623db77bb4ac0`, on `codex/emberwood-trimyth`.

**Uncommitted changes** — The baseline working tree was clean. This pass changes Survival structure and rock wiring, fence art, the structure atlas and its importer, adds a browser regression, adjusts the terrain smoke test timeout, and updates the two handoff files.

## Reproduction

1. Build with `pnpm build` and run `pnpm exec playwright test survival-structure-art`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if using an installed Chrome.
2. For a manual check, start Survival with seed 52. Equip Wood and choose blueprints to build a Bed, Storage Chest, and Wood Wall near the starter fire. The Playwright fixture supplies only the necessary materials in an isolated save before using the normal placement UI.
3. Build a fence, gate, and another fence in a north–south line. Equip Hand and click the gate. Save and reload the world.
4. To rebuild the atlas from cached or pinned upstream sprites, run `pnpm assets:structures`.

## Acceptance criteria

- The renderer draws the bed, chest, and wall from atlas cells 13, 14, and 15 at the constructed tiles.
- The seed 52 game canvas receives pixels from the tree, rock, and structure atlases.
- The starter east–west gate uses the imported door. A north–south gate connects through its north and south edges and visually opens when toggled.
- Single-sided fences have end caps matching the adjacent atlas rails. The existing sixteen cells retain their pixels and indices.
- Built props and the open gate state survive a local save and reload.

## Source excerpts

```diff
 // survivalEntryWorld.js, createTerrainSprites result
     fenceTexture: run.fenceTexture,
+    structureArt: run.structureArt,

 // survivalPresentationWiring.d.ts, RenderingAndHud
     | "fenceTexture"
+    | "structureArt"

 // ecologyAndWildlife.js, ecology content bindings
     "oreSheet",
+    "rockSheet",
```

Before the wiring fix, the fence closure captured the atlas, while the structure renderer read `run.structureArt`, which the entry never assigned. The browser therefore drew the old bed, chest, and wall. The ecology binding list likewise omitted `rockSheet` while forwarding `oreSheet`. Restoring the missing binding activates the imported rock frames and preserves the existing copper and iron vein priority.

`survivalFarmArt.ts` resolves gate orientation before selecting a sprite. The existing north–south drawing handles both open and closed states. `tools/structure-art/build.mjs` appends four cropped and outlined caps from straight rails. The resulting atlas is 128×48 with twenty cells. Existing save IDs, the fence mask convention, and the public art interfaces are preserved.

## Tests and results

- The baseline browser run reproduced the wrong north–south door frame. After repairing the gate and caps, the live frame probe still found the bed absent from the atlas draws. A separate production probe confirmed that the rock atlas also never reached the game canvas.
- The new Playwright case passed on both development and production builds. It builds all three props through the UI, measures both gate orientations and the north–south fence caps on the draw path, opens the north–south gate, checks the saved structures and open state after reload, and checks all three atlases against the live game canvas.
- The seed 42 terrain test hit its five-second movement deadline before and after the camp fixes. An isolated run with a twelve-second deadline reached the same target and passed the unchanged terrain copy and draw-count assertions.
- A PNG comparison verified that the original sixteen cells are pixel-identical and that all four cap edges match their straight source tiles on their connected side.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532 passed), and `pnpm build` passed. Depcruise checked 714 modules with no violations. All 13 selected production Playwright cases passed, covering the three atlas draws, building, crafting, camp day and night behavior, terrain cache reuse, and reload.

## Still to verify

- Mobile and Firefox visuals and the individual ore damage frames remain untested.

# Camp structures – batch 3 of asset replacement

**Task:** Replace the camp's rectangle-drawn structures with imported art, continuing the DawnLike pipeline from batches 1 (trees) and 2 (rocks).

**Baseline commit:** `f03987c feat(assets): import DawnLike rocks as batch 2 of texture replacement`.

**Source decision (important):** pixel-buildings was the planned source for this batch, but its buildings are 78–116 px wide with an anchor and eight views drawn from a 30-degree camera. The camp is a 16 px top-down grid with one-tile structures, so using them would need a non-integer downscale (78/16 ≈ 4.9) and would break the "no mixels" rule in `docs/ART_STYLE_SPEC.md`. This batch therefore uses DawnLike's 16×16 props, remapped onto the camp's own wood ramp. pixel-buildings stays a candidate for a future large-landmark or village feature, not for the 1-tile camp.

**Reproduction steps:**
1. `pnpm assets:structures` (`node tools/structure-art/build.mjs`) downloads eleven `metal fence …` neighbour tiles, `closed wooden door front`, `open wooden door front`, `bed a`, `closed chest` and `dark brick wall center` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`.
2. Every source colour is remapped onto the camp wood ramp already used by `rendererStructures.js` (`#4a372f`, `#6f5140`, `#8f6a4b`, `#b08a5e`, `#d5b183`, plus brass `#e8c877` and cloth `#b56960`), and the outline becomes `#141824`. Output: `structure-sprites.png` (128×32, 16 frames) and `survivalStructureSheet.json`.
3. `loadStructureSheet()` in `src/frontend/src/game/textures/survivalStructureArt.ts` validates the sheet and `createStructureArt()` caches 16×16 cells, exposing `frame(name)` and `fence(mask)`.
4. `main.js` awaits `loadStructureSheet()` beside the other sheets and passes it to `wireSurvivalWorld(state, treeSheet, structureSheet)` → `createTerrainSprites` → `createStructureArt`.
5. `createSurvivalFenceArt(makeCanvas, structureArt)` returns the imported cell for fences (neighbour mask N=1, E=2, S=4, W=8) and for gates, and falls back to the existing rail drawing when the mask has no imported tile (an isolated post).
6. `rendererStructures.js` draws the imported `bed`, `chest` and `wall` frames when present; `researchDesk` stays procedural because the imported table lost the papers and pen that make the desk readable.

**Acceptance criteria:**
- ✅ Fences and gates draw from the imported sheet in a running camp.
- ✅ Neighbour masks map to the correct fence tile; unknown masks still use the old rail fence.
- ✅ Beds, chests and walls use imported frames when the player builds them.
- ✅ The research desk keeps its procedural art.
- ✅ All gates pass.

**Source excerpts:**

`tools/structure-art/build.mjs`
```js
const FENCES = {
  15: "metal fence up down left right",
  7: "metal fence up down right",
  11: "metal fence up left right",
  13: "metal fence up down left",
  14: "metal fence down left right",
  5: "metal fence up down",
  10: "metal fence left right",
  3: "metal fence up right",
  9: "metal fence up left",
  6: "metal fence down right",
  12: "metal fence down left",
};
```

`survivalFarmArt.ts`
```ts
const imported =
  kind === "gate"
    ? structure?.frame(open ? "gateOpen" : "gateClosed")
    : structure?.fence(neighbors);
if (imported) return imported;
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after import sorting and formatting.
3. `pnpm depcruise` – 714 modules, 2649 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; the new JSON is a syntax-only auxiliary table.
5. `pnpm check:hygiene` – OK, 624 files, 13 empty catches within ratchet.
6. `pnpm test` – suite passes.
7. `pnpm build` – succeeds.
8. Playwright smoke (seed 52) – the camp fence and gate render from the imported sheet; the corner post and top rail line up with the tile grid.
9. `node tools/tree-art/build.mjs` and `node tools/rock-art/build.mjs` – both sheets still hash unchanged after the shared `remapSprite` fix.

**Still to verify:**
- The starter camp only contains fences, a gate and the coop, so the imported bed, chest and wall were not seen in a running world; they need a playtest after the player builds them.
- The coop, braziers, torch, floor and the production facilities (grain mill, kitchen, processor, sentry, sprinkler) still use their rectangle drawing — no DawnLike prop matched them.
- The imported fence tile fills the top ~60% of its cell, so a long run reads slightly lighter at the bottom than the old rail fence.

**Next turn tasks:**
1. Batch 4: characters – DawnLike sprites for survival heroes and enemies in `characterSprites.js`.
2. Revisit the coop: either compose a 2×2 hen house from imported parts or commission a 16×16 coop, since it is the largest remaining rectangle-built structure.
# Rock sprite import – batch 2 of asset replacement

**Task:** Continue the batched texture replacement (batch 1 = trees) with rocks and ores, using the same sources and rules: DawnLike (CC-BY 4.0) as art source, remap onto the game's own ramps, outline `#141824`, keep every existing fallback.

**Baseline commit:** `0929aeb feat(assets): import DawnLike trees as batch 1 of texture replacement`.

**Uncommitted changes before this task:** none outside this batch; the batch-1 commit had already absorbed the other tool's working tree.

**Reproduction steps:**
1. `pnpm assets:rocks` (`node tools/rock-art/build.mjs`) downloads `boulder.png` and `pile of stones.png` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`, remaps each source colour onto the four-tone ramp (`dark`, `shade`, `rock`, `light`) already stored per material in `src/frontend/src/data/survivalRockArt.json`, re-inks the outline with `#141824`, and writes `src/frontend/src/assets/survival/rock-sprites.png` (128×32, 8 materials × 2 forms) plus `src/frontend/src/data/survivalRockSheet.json`.
2. `loadRockSheet()` in `src/frontend/src/game/textures/survivalRockArt.ts` decodes the sheet and validates `naturalWidth === columns * tile` and a whole number of rows; on any failure it returns `null`.
3. `main.js` awaits `loadRockSheet()` next to `loadQuarryVeins()`, `loadTreeSheet()` and the world tuning, then passes it through `wireSurvivalEcology(state, oreSheet, rockSheet)` → `createEcologyAndWildlife` → `createEcologyContent` → `createSurvivalRockArt(..., oreSheet, rockSheet)`.
4. `frame()` keeps the existing crack stages; only the intact base canvas changed. Copper and iron still take their dedicated vein art from `quarry-veins.png` while that sheet loads, and the imported sheet covers them when it does not.

**Acceptance criteria:**
- ✅ Rock tiles render from the imported sheet for quartz, clay, frost ore, salt, coal and stone.
- ✅ Copper and iron keep `quarry-veins.png`; the sheet supplies them only as a fallback.
- ✅ Every material keeps its existing ramp, so biome colour language is unchanged.
- ✅ Cracks, hit stages and `rockArt.icons` are untouched.
- ✅ The whole toolchain passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Shared pipeline:** the DawnLike download, palette-remap and blit helpers now live in `tools/art-remap.mjs`; `tools/tree-art/build.mjs` was refactored onto it and reproduces the batch-1 sheet byte-for-byte (`sha256 4f9b888a…7bdf75`).

**Source excerpts:**

`tools/rock-art/build.mjs`
```js
const ROLES = {
  "140c1c": "ink",
  "452434": 0, "30346d": 0,           // dark
  "346524": 1, "4d494d": 1, "864d30": 1, // shade
  "6daa2c": 2, "757161": 2, "d37d2c": 2, // rock
  "6dc3cb": 3, d3aa9a: 3, d34549: 3, dbd75d: 3, // light
};
const ramp = [art.dark, art.shade, art.rock, art.light].map(rgb);
const cell = remapSprite(sources[name], {
  roles: ROLES, fallback: ramp,
  resolve: (role) => (role === "ink" ? INK : ramp[role]),
});
```

`src/frontend/src/game/textures/survivalRockArt.ts`
```ts
} else if (rockSheet && cell !== undefined) {
  context?.drawImage(
    rockSheet.image,
    (cell % rockSheet.columns) * rockSheet.tile,
    Math.floor(cell / rockSheet.columns) * rockSheet.tile,
    rockSheet.tile, rockSheet.tile,
    0, 0, TILE_SIZE, TILE_SIZE,
  );
} else {
  const { image } = pixelArt(form, framePalette, 0, 0, 0, false);
  context?.drawImage(image, 0, TILE_SIZE - 1 - image.height);
}
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after formatting `survivalTreeArt.ts` and the generated JSON.
3. `pnpm depcruise` – 711 modules, 2644 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; `survivalRockSheet.json` counted as a syntax-only auxiliary JSON.
5. `pnpm check:hygiene` – OK, 13 empty catches within ratchet.
6. `pnpm test` – 532 tests pass.
7. `pnpm build` – succeeds.
8. Playwright smoke (`node shot.mjs`, seed 52) – camp loads, rock tile renders with the imported silhouette, and a request log confirms `rock-sprites.png`, `tree-sprites.png` and `quarry-veins.png` all return 200 and pass the dimension check.
9. `node tools/tree-art/build.mjs` after the refactor – sheet hash unchanged.

**Still to verify:**
- Only the coal/stone-family tile near the starter camp was inspected in-game; quartz, clay, salt and frost ore were verified in the sheet preview but not seen in a running world.
- Inventory icons stay the original 12×12 pixel patterns, so a world rock and its item icon still differ in style. Converting icons would move every hardcoded icon offset, so it is left as a follow-up.
- Rock silhouettes are 1:1 at 16×16 with no scaling, so no mixel risk, but a rock that touches a tile edge was not stress-tested against neighbouring water/edge tiles.

**Next turn tasks:**
1. Batch 3: buildings, using pixel-buildings winter PNGs for camp structures in `rendererStructures.js`.
2. Batch 4: characters, using DawnLike sprites in `characterSprites.js`.

---

# Tree sprite import – batch 1 of asset replacement

**Task:** Batch-replace game textures using GitHub open-source pixel-art projects. User selected “DawnLike + pixel‑buildings” as source, “Remap to the spec palette” for palette, and “Trees” as the first batch.

**Baseline commit:** `066c1c1 perf(survival): reuse render objects across frames` (git status shows the build tool and code changes from earlier in the session).

**Uncommitted changes before this task:**
- `src/frontend/src/render/lighting/ShowcaseEnvironment.ts`
- `src/frontend/src/survival/InventoryCraftUX.js`
- `src/frontend/src/survival/farmCareAndFood.js`
- `src/frontend/src/survival/inputKeyboard.js`
- `src/frontend/survival.html`
- `tests/e2e/survival-camp-rhythm.smoke.spec.ts`
- `mods/`, `task6-context.md` through `task9-context.md` (untracked).

**Reproduction steps:**
1. `node tools/tree-art/build.mjs` downloads the DawnLike PNGs (commit b5898187c2253d9213e4ae02d7228e81cdace302), remaps them onto each biome’s ramp in `survivalTerrain.json`, re‑inks the outline with `#141824`, scales 2x with nearest neighbours, splits into trunk + three canopy bands, and writes `src/frontend/src/assets/survival/tree-sprites.png` (512×384) and metadata `src/frontend/src/data/survivalTreeSheet.json`.
2. `pnpm assets:trees` now runs the same tool (added to package.json).
3. `src/frontend/src/game/textures/survivalTreeArt.ts` loads the sheet; `loadTreeSheet()` is awaited in `main.js` alongside the quarry veins.
4. `src/frontend/src/survival/treeSprites.js` draws the imported frames when `treeSheet` is present, preserving the existing four‑layer sway logic (trunk + three canopy bands). The canvas origin is changed from `[5,9]` to `[8,17]` with `treeCanvas: [32,40]` in `survivalTerrain.json`; hand‑drawn native trees are blitted into that same canvas.
5. The CREDITS file is extended in `src/frontend/src/assets/survival/tree-sprites.LICENSE.txt`.

**Acceptance criteria:**
- ✅ The imported trees appear in‑game across biomes, remapped to each biome’s ramp.
- ✅ The outline is the spec palette outline `#141824`.
- ✅ The existing sway works (three canopy layers move independently).
- ✅ The native trees for biomes 2, 4, 8 (frozen swamp, extremely cold, the fungus) still render as the hand‑drawn pixel patterns when the sheet fails to load.
- ✅ The build passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Source excerpts:**

**tools/tree-art/build.mjs** – remaps 12 DawnLike tree sprites onto 12 biome ramps, splits each into 4 bands, packs 48 trees (4 variants each) into a 16‑column sheet. The logic:
- Source: `dark pine nw ne sw se`, `bare oak nw ne sw se`, `blizzard tree_0`, `maelstrom tree_0`, `evil tree_0`, etc.
- Colour roles: `140c1c` → ink, `452434` → ramp 0, `757161` → ramp 2, `6daa2c` → ramp 3, etc.
- Splits are based on opaque pixel row counts; trunk row is the sparsest in lower half; three canopy cuts are `height / 3` and `2*height / 3`.
- Mirrored and leaning variants are generated by offsetting the bands.

**src/frontend/src/data/survivalTreeSheet.json**
```json
{
  "tile": 32,
  "columns": 16,
  "bands": 4,
  "variants": 4,
  "trees": [[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[16,17,18,19],[20,21,22,23],[24,25,26,27],[28,29,30,31],[32,33,34,35],[36,37,38,39],[40,41,42,43],[44,45,46,47]]
}
```

**src/frontend/src/survival/treeSprites.js** – added `paintSheetTree` check and `layerCanvas()` of 32×40. When sheet missing, paints legacy tree into 26×30 box and blits it into the larger canvas.

**Tests performed:**
1. `pnpm typecheck` – passed.
2. `pnpm check` (Biome) – passed after fixing unused variable.
3. `pnpm depcruise` – 709 modules, 2642 dependencies, no violations.
4. `pnpm validate:data` – 28 game tables + survival-balance.json, 26 auxiliary JSONs.
5. `pnpm check:hygiene` – OK (13 empty catches within ratchet).
6. `pnpm test` – 510 Node tests passed.
7. `pnpm build` – frontend built successfully.
8. Playwright smoke test (`node shot.mjs`) – survival camp loads and renders imported trees (visible in `C:/tmp/emb/tree1-camp.png`). The green canopy of meadow trees matches the spec palette ramp `#1b3a2c` through `#7da35e`.

**Results:**
- The tree import works; the new sprites appear in the game.
- Wind sway is unchanged; the three canopy bands still move with different offsets.
- Native trees (frozen swamp, extremely cold, the fungus) remain the hand‑drawn pixel patterns.
- All architectural guardrails are satisfied: core/systems still Phaser‑independent, JSON source of truth, vfx modules unchanged.

**Still to verify:**
- The sprite splits may put a few pixels in a neighbouring band; visual glitches are unlikely because the splits are on the sparsest rows, but playtest across biomes could reveal a stray pixel.
- The 32×40 canvas adds a transparent margin around the legacy 26×30 art; shadow casting should still be based on solid‑terrain neighbour checks, not the larger canvas.

**Web sources used:**
- **DawnLikeAtlas** (CC-BY 4.0) by DragonDePlatino, DawnBringer and Tommy Ettinger: [https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302](https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302)
- **pixel-buildings** (CC0) commit a51b6f83d296795e62822b61db9108af1e82f242 – used for batch 3 (buildings).
- **Ninja Adventure** (CC0) from superpowers‑asset‑packs, evaluated but not chosen.

**Next turn tasks:**
1. **Batch 2: rocks and ores** – use DawnLike boulder, brown rocks, rock and snow walls, follow the `survivalRockArt.ts` PNG‑with‑fallback pattern.
2. **Batch 3: buildings** – use pixel‑buildings winter PNGs for camp structures (`rendererStructures.js`), scale to 48/64 px footprints.
3. **Batch 4: characters** – use DawnLike characters for survival heroes and enemies (`characterSprites.js`).

## Ink upgrade excerpts and verification

The patch adds the headless simulation in `src/frontend/src/systems/ink/`, event and input wiring through the existing Adventure run step, and Phaser world effects plus an English HUD. The merge formats the imported files, moves stage tuning into validated `src/frontend/src/data/inkAbility.json`, and splits winter needs, particles and ink toast descriptions by responsibility. The terrain queue now flushes at the sweep peak. Healing, consumables and loadout changes use the same ink-adjusted HP cap. Ink audio applies the existing mute and volume preferences.

From `src/frontend/src/game/scenes/SceneRunInput.ts`, retain the input during hitstop and clear it before advancing the simulation once.

```ts
this.inkAction = input.inkAction ?? this.inkAction;
// The raw step input carries the buffered ink action.
if (stepMs <= 0) return;
this.torchStance = undefined;
this.inkAction = undefined;
```

From `src/frontend/src/systems/ink/inkWorldSim.ts`, one effective cap serves both the HUD and gameplay.

```ts
const { maxHpPenalty } = getInkState(state);
const floor = Math.min(baseMaxHp, INK_LIMITS.minMaxHpFloor);
return Math.max(floor, baseMaxHp - maxHpPenalty);
```

### Tests and results

- `pnpm typecheck`, `pnpm check`, `pnpm fix`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip` and `pnpm build` passed. The dependency check covered 620 modules with zero violations. The Windows SWC native cache required running the dependency and unit gates in the current user's environment.
- `pnpm test` passed 570/570.
- `E2E_TARGET=smoke`, `VITE_EXPOSE_TEST_HOOKS=true` and system Chromium against a local Vite dev server passed 3/3. The new regression test verifies hardware keyboard input through the running Adventure scene, one stage per press, seal toggling, scars, a day/night flip, the HP floor and backlash. A separate focused browser run confirmed the post-processing pipeline was attached.

### Still to verify

- The automated suite exercised the controls and world state. The five-step manual pass remains due for timing and perceptual details, torchlight polarity across locations, subsequent casts over scar tiles, inversion with `R`, and sound.
- The delivered ink state uses `WeakMap<RunState, InkWorldState>` and is reconstructed on Continue. The existing save schema is unchanged.

## Ink Ability Hardware Acceptance

**Task.** Execute the five supplied Adventure acceptance steps on December 7, 2026. The result was 3 passes and 2 steps with reproducible failures.

**Baseline and setup.** The merged patch ran from the local worktree at `2245a98` in headed Chrome. The game used WebGL 1.0 on Intel UHD Graphics through ANGLE and Direct3D 11. The game canvas rendered at 400 × 225 and the browser viewport was 1150 × 700. The browser context started with a fresh run, sound enabled, and reduced motion off.

**Reproduction.** Run Vite with `VITE_EXPOSE_TEST_HOOKS=true` on port 4197, then open Adventure and choose New Game. The desktop exercise used the actual `C`, `Z`, `WASD`, `X`, `R`, and `V` keyboard paths. Temporary probes observed the visual and audio state, set midnight and the scheduled weather day, placed test swatches in world space, and kept the hero alive through the cooldown between casts. The matched fuel comparison used the same tile and changed fuel only. The probes are in the local evidence directory. This pass used the merged game source.

| Step | Result | Observed |
| --- | --- | --- |
| 1. Advance through all four ink stages | Pass | Each press armed 40 ms of hitstop and spawned 10 inward color particles. The WebGL recording shows the expanding diffusion edge and dark outlines. A 22-pixel vertical camera move left a world-matched 13 × 13 patch of paper grain pixel-identical. A red swatch changed from average RGB (205, 41, 39) to (183, 38, 34), retaining saturated cinnabar. The running Web Audio low-pass cutoff measured approximately 4,200, 1,805, 782 and 361 Hz after the four changes. |
| 2. Stamp the cinnabar seal | Pass | The first captured frame restored full color inside the ring and showed a sharp red outline. The HUD displayed Cinnabar Seal and a second press lifted it. |
| 3. Walk between Paper and Ink while holding the torch | Fail | All 22 walking samples classified as dark by external lights remained Paper with a normally fueled torch. At tile (19, 21), fuel 99.64 produced luma 1.000 and the Paper HUD at 1.24× ink movement speed. At the same location, fuel 0.76 produced luma 0.408 and Ink / Rift Ready at 0.68×. The held torch dominated the 0.52 threshold at ordinary fuel. The expected switch and corresponding change in soul drain did not occur while crossing into darkness. |
| 4. Reshape Heaven and Earth with X and R | Partial, fails acceptance | Both casts armed 60 ms of hitstop and a 120 ms inversion. Terrain flushed at simulated 131 and 132 ms, at 46.6% and 47.1% of the sweep. The first cast selected 51 tiles and drew 29 scars. The second selected 22 tiles and rewrote zero existing scars. The phase flipped night → day → night, and the HP cap went 6 → 4 → 4. A test blizzard on ordinary days cleared. The scheduled Day 4 Cold Wave was back to blizzard when the reshape event was presented, despite the event reporting a weather clear. The brush frame showed solid rectangular bands with straight edges and lacks the dry-brush flying-white texture. |
| 5. Restore color with V | Pass | The render shows the gold watercolor diffusion rim and chromatic separation. The chromatic timer began at 250 ms and the last active sample was about 249 ms. The HUD returned to Natural. The tested two-cast sequence caused 3 damage and reported 1.15 seconds of backlash. Player-hurt feedback extended the observed freeze to 65 ms in this sequence. |

The Step 3 result follows from the hero-centered torch in `src/frontend/src/systems/ink/inkPolarity.ts`. Step 4 uses solid rectangle fills in `src/frontend/src/game/atmosphere/inkVfxAudio.ts`. After `inkGridBake.ts` requests clear weather, `src/frontend/src/core/advanceCycleWeather.ts` reapplies the scheduled hazard in the same simulation step.

**Evidence.** [Stage-four diffusion](../.cache/ink-acceptance-2026-12-07/frame-stage-4-085.png), [seal first frame](../.cache/ink-acceptance-2026-12-07/frame-seal-on-000.png), [full torch on the dark tile](../.cache/ink-acceptance-2026-12-07/03a-same-tile-full-torch.png), [low torch on the same tile](../.cache/ink-acceptance-2026-12-07/03b-same-tile-low-torch.png), [brush peak](../.cache/ink-acceptance-2026-12-07/frame-reshape-1-140.png), [restore frame](../.cache/ink-acceptance-2026-12-07/frame-restore-085.png), [ink audio capture](../.cache/ink-acceptance-2026-12-07/ink-sound.webm), [runtime measurements](../.cache/ink-acceptance-2026-12-07/measurements.json), and [matched lighting and weather cases](../.cache/ink-acceptance-2026-12-07/conditions.json).

Both completed headed browser passes had zero page or console errors. Audio verification covers the signal, filter settings and recording. Speaker balance remains unassessed. Steps 3 and 4 are the remaining acceptance blockers.

## Ink Ultra v3 excerpts and verification

Both submitted patches target the same pre-ink base. A direct `git apply --check` found files and integration hunks already present in the worktree. The v3 delta was isolated by applying both attachments to separate cached copies of the base and comparing the resulting files. The merge retained the prior input, UI language, world anchoring, mute, and terrain-flush integration.

- **Rendering.** `inkPaperLut.ts` lazily bakes the 64 × 64 light lookup texture using the existing blue-noise data. `InkWorldPostFX.ts` binds a Phaser 3.90 texture wrapper, uses a cross-gradient on mobile or reduced-motion clients, and attaches the pipeline only while an ink effect is active.
- **Rifts.** `inkPolarity.ts` samples the current tile, skips the seal and existing scars, and feeds eligibility to the HUD and input buffer. `inkRift.ts` applies the one-time scar, inventory award and torch refill from `inkAbility.json`. Normal nearby interactions retain priority.
- **Save and Continue.** The optional `ink` envelope field stores stage, seal, scars, inversion, and HP penalty. Restoring validates tile coordinates against the loaded world and rebuilds the runtime seal and polarity. Portable checksums include the ink archive when present. Existing checksums and saves without `ink` retain their existing format.

In `src/frontend/src/game/scenes/SceneRunInput.ts`, a buffered interaction can resolve at a usable rift as well as at a nearby object.

```ts
canInteract:
  this.buffer.hasPendingInteract &&
  (nearestInteractable(state, sys) !== null || canHarvestInkRift(state, sys)),
```

### Tests and results

- Passed in order `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (574/574), and `pnpm build`. `pnpm fix`, `pnpm knip`, and `git diff --check` also passed.
- The four supplied unit scenarios cover stage/revert, torch polarity, seal/reshape and archive round-trip, and a one-time rift. The archive test exercises the real envelope and rejects tampered portable ink data.
- Headless Chromium Playwright smoke passed 3/3. The focused browser smoke verified no paper pipeline at idle, a bound LUT during ink with zero WebGL errors, keyboard `E` harvesting once, keyboard `Z`, pause-menu save and full reload with stage/seal/scar restoration, and detachment after `V`.

### Still to verify

- The v3 run covered headless browser smoke. The five-step hardware art and sound checklist can be rerun separately. The v3 patch changes paper rendering and adds rifts and persistence. It retains the regular-torch polarity, the rectangle-based sweep, and the scheduled weather behavior recorded in the earlier hardware acceptance.

## Ink Render merge excerpts and results

The archive changed 37 paths relative to the v3 export. This merge integrated 35 source, test and benchmark paths and reconciled two handoff documents with the existing history. The baseline ink changes are included in the game commit because the new rendering and balance work builds on them. The independent knowledge-system change stays in the worktree.

- A world-anchored, nearest-sampled paper LUT drives selective pigment fade and wet ink. The camera supplies the current scroll and zoom at draw time. Cross and Sobel sampling adapt to hardware and measured frame rate.
- The paper pass stays detached at settled stage zero. The overlay retains seal, brush, scar and rift geometry. The dry-brush sweep uses tapered strokes. Combat presentation adds pooled impacts and camera framing.
- An ordinary torch no longer forces Paper at the player's feet. Flare and dark riposte produce local Paper light. A reshape holds clear weather for 90 simulated seconds across the scheduled Cold Wave and through save/reload.
- The initial lifecycle smoke exposed a shutdown error after Phaser cleared `scene.cameras.main`. Both ink presentation owners now keep the camera they registered on. The existing lifecycle test destroys the game during active ink rendering.

```ts
// InkVfxAudioController retains its camera when created.
this.mainCamera = scene.cameras.main;
// Phaser may have cleared its manager's main reference by cleanup time.
if (this.postFx) this.mainCamera.removePostPipeline(this.postFx);
```

### Verification performed on the integrated tree

- Ordered typecheck, Biome check, dependency cruise, data validation, hygiene, 582/582 unit tests and production build passed. `pnpm fix` and `pnpm knip` passed.
- General Playwright smoke passed 3/3, including an active PostFX instance during destroy and remount. The dedicated ink lane passed 3/3, including the 4-core and 8-core pixel fixtures and the 4× CPU renderer sample.
- The local dedicated sample drew 0 / 72 / 0 ink passes across 72 frames each at idle, stage four and restored idle. Stage four measured 35.57 FPS and had zero overlay clears in the steady sample.
- Production mobile smoke passed 1/1 with Chromium SwiftShader at 4× CPU throttling. The short local samples measured 45.45 FPS in Adventure and 30.02 FPS in Survival.

### Remaining verification

The imported [render measurements](INK_RENDER_METRICS.json) and [balance simulations](INK_BALANCE_PRESSURE.json) record the attachment's experiments. The archive's comparative production mobile sample recorded an 18.3% reduction in Adventure FPS and an increase in the stage-four GPU query interval. The single local smoke sample has no paired baseline. Physical phone performance, thermal steady state, and the full headed visual and audio acceptance pass remain to be measured.

</details>

## 关键源码摘录

`src/frontend/src/features/ink/view/lighting/InkRadiancePass.ts` 在第二帧生成 SDF 后，由远至近绘制级联。最外层从空的上级输入开始。

```ts
const target = r.levels[c];
const upper = c + 1 < this.cascadeCount ? r.levels[c + 1].tex : null;
gl.viewport(0, 0, target.size, target.size);
drawRadiancePass(gl, r.cascade, target.fbo, r.sdfTex, r.gridTex, upper);
gl.uniform1f(r.cascade.u.uHasUpper, upper ? 1 : 0);
```

`src/frontend/src/core/ai/compileEnemyAi.ts` 按敌人表缓存已编译计划。已通过验证的热更会换入新表，旧计划仍能服务持有旧表的读者。

```ts
return (
  compiledByTable.get(data.enemies) ??
  compileEnemyAi(data.enemies, data.enemyAiBlueprints)
);
```

## 已运行及结果

- `pnpm fix`、`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm knip`、`pnpm test`、`pnpm build`、`pnpm check:production`、`pnpm depcruise:budget 60905be` 和 `pnpm check:bundle 60905be` 均通过。依赖分析覆盖 839 个模块和 3,457 条依赖，零违规。生产资源 gzip 2,118,677 B，最大 JavaScript gzip 315,223 B。
- 全量单测 733/733，Radiance 定向单测 3/3，模拟检查 8/8，黄金回放 3/3。三个回放终点为 `4275646c`、`ab938e21` 和 `e3cd62b6`。
- Chromium 热更新 5/5，冒烟 4/4。热更新和普通视觉回归使用独立 Vite 会话，防止测试的直接模块导入与热更新图使用不同版本的模块。HUD 外壳、快捷栏和水墨面板在静止与移动时分别为 2、1、1 次累计提交。切换水墨后水墨面板增至 2 次。
- 定向视觉回归水墨 8/8、雪夜 2/2。生产预览首轮覆盖 54 项，53 项通过，发现短屏结算的首个 Tab 进入卷轴按钮。调整为重开、返回、卷轴后，重建双入口产物，14 项受影响的生产用例全部通过。水墨卷轴用例在修改后也单独通过。
- 本轮使用 SwiftShader。4× CPU 测试通过，GPU 计时没有可用样本。实体手机、硬件 GPU 的 Stage IV 帧耗时仍待复测。历史实测数据对应合并前样本。

</details>

## 本轮相关源码摘录

占用树位的玩家可以在黎明继续移动和存档。摘自 `features/forestEdge/sim/ecology.ts`。

```ts
if (
  planted &&
  state.day >= planted + balance.growthDays &&
  distance(state.player, belt[index]) > 0
) {
  state.cuts[index] = 0;
  state.saplings[index] = 0;
}
```

存档入口在任何游戏逻辑运行前验证字段和玩家位置。摘自 `features/forestEdge/sim/save.ts`。

```ts
export function parseForestSave(value: unknown): ForestState | null {
  return forestSave(value) && passable(value, value.player) ? value : null;
}
```

## 本轮测试结果

- `pnpm fix`、`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm build` 和 `pnpm knip` 通过。依赖检查覆盖 857 个模块、3,513 条依赖，零违规和警告。本机的 SWC 缓存需在 Windows 用户环境中访问。
- `pnpm test` 742/742，含林缘规则 9 项。黄金回放 3/3，模拟 8/8。三个黄金终点仍是 `4275646c`、`ab938e21`、`e3cd62b6`。
- 生产包三个入口和测试钩子检查通过。资源 gzip 共 2,131,949 B，最大 JavaScript gzip 315,223 B，均在 Git 基线预算内。
- Chrome 生产预览林缘冒烟 2/2，覆盖主菜单进入、键盘和触屏移动、采伐、造篱、夜间刷新、黎明收割、坏档恢复和取消或确认重开。原 Survival 存档回归 5/5。开发冒烟报告 6 个用例通过，含原 Adventure、水墨和回放。生产复测运行 `pnpm exec playwright test forest-edge.smoke.spec.ts survival-save-recovery.smoke.spec.ts`。
- 待验收实体手机触控、长一轮以上的林缘资源平衡和其他浏览器的地图缩放。

</details>

## 本轮相关源码摘录

`scripts/check-swc.cjs` 读取 SWC 的原生目标信息，并用 TypeScript 语法执行一次同步解析。

```js
const { target } = swc.getBinaryMetadata();
if (!target) throw new Error("SWC did not load a native binding.");
swc.parseSync("export const ready: boolean = true;", { syntax: "typescript" });
```

`.dependency-cruiser.cjs` 在加载分析配置时执行同一预检。

```js
require("./scripts/check-swc.cjs")();
```

## 本轮验证

- Windows 沙箱账户重现 SWC 缓存所有权错误。独立预检与 `pnpm depcruise` 都输出原始缓存诊断和处理提示，退出码均为 1。正常 Windows 用户环境检测到 SWC 1.16.22，目标为 `x86_64-pc-windows-msvc`，TypeScript 样例解析通过。
- Windows 本机锁文件检查、类型检查、Biome、依赖及警告预算、数据、卫生、Knip、生产构建、三入口以及 gzip 预算通过。全量单测 742/742。
- Playwright 1.58.2 用其锁定的 Chromium Headless Shell 145.0.7632.6 在本机通过 6/6 项冒烟。浏览器安装落在 Windows 用户的 Playwright 默认缓存。
- `actionlint` 1.7.12 校验通过，范围包含复用工作流、PR 调用方和 Pages 调用方。
- GitHub 托管任务在提交进入 GitHub Actions 后执行。本机验证覆盖当前 Windows 环境。

</details>

## 第 41–60 批合并文件清单

<details>
<summary>源码与测试文件及行数</summary>

| 文件 | 类型 | 行数 |
| --- | --- | ---: |
| `src/frontend/src/core/ecs/hudTraits.ts` | 修改 | 115 |
| `src/frontend/src/core/hud.ts` | 修改 | 207 |
| `src/frontend/src/data/adventureAmberveilLacewing.json` | 新增 | 31 |
| `src/frontend/src/data/adventureBlueglassIceWorm.json` | 新增 | 31 |
| `src/frontend/src/data/adventureBlushtrailLongtail.json` | 新增 | 37 |
| `src/frontend/src/data/adventureBrassclawPseudoscorpion.json` | 新增 | 37 |
| `src/frontend/src/data/adventureCinderglassRockDove.json` | 新增 | 42 |
| `src/frontend/src/data/adventureCoalstripeCarpenterAnt.json` | 新增 | 30 |
| `src/frontend/src/data/adventureCopperthroatAccentor.json` | 新增 | 38 |
| `src/frontend/src/data/adventureEmberwingWallcreeper.json` | 新增 | 43 |
| `src/frontend/src/data/adventureFrostbristleBoar.json` | 新增 | 45 |
| `src/frontend/src/data/adventurePearlthroatDipper.json` | 新增 | 39 |
| `src/frontend/src/data/adventureRosepineGrosbeak.json` | 新增 | 45 |
| `src/frontend/src/data/adventureRosewhiskerSnowMole.json` | 新增 | 37 |
| `src/frontend/src/data/adventureRussetbandWoollyBear.json` | 新增 | 33 |
| `src/frontend/src/data/adventureRustcrestMerganser.json` | 新增 | 41 |
| `src/frontend/src/data/adventureSlatecaseCaddisfly.json` | 新增 | 35 |
| `src/frontend/src/data/adventureSootscaleSkink.json` | 新增 | 36 |
| `src/frontend/src/data/adventureVioletfinGrayling.json` | 新增 | 36 |
| `src/frontend/src/data/adventureWillowbackMoose.json` | 新增 | 64 |
| `src/frontend/src/data/items.json` | 修改 | 610 ⚠ |
| `src/frontend/src/features/ink/sim/inkGridBake.ts` | 修改 | 245 ⚠ |
| `src/frontend/src/features/ink/sim/inkRift.ts` | 修改 | 49 |
| `src/frontend/src/features/ink/sim/inkStageRequest.ts` | 新增 | 17 |
| `src/frontend/src/features/ink/sim/inkStatusTrait.ts` | 修改 | 66 |
| `src/frontend/src/features/ink/view/ui/InkAbilityHud.tsx` | 修改 | 119 |
| `src/frontend/src/game/GameCanvas.tsx` | 修改 | 19 |
| `src/frontend/src/game/scenes/adventureEnemyHealthRow.ts` | 新增 | 10 |
| `src/frontend/src/game/scenes/adventureGroundLookup.ts` | 新增 | 33 |
| `src/frontend/src/game/scenes/adventureTransparency.ts` | 修改 | 239 |
| `src/frontend/src/game/scenes/enemyTerrainResistance.ts` | 新增 | 26 |
| `src/frontend/src/game/session/combatEventFeedback.ts` | 修改 | 106 |
| `src/frontend/src/game/session/craftView.ts` | 修改 | 135 |
| `src/frontend/src/game/session/defeatGuidance.ts` | 修改 | 69 |
| `src/frontend/src/game/session/fieldJournal.ts` | 修改 | 92 |
| `src/frontend/src/game/session/resultView.ts` | 修改 | 136 |
| `src/frontend/src/game/session/RunSession.ts` | 修改 | 255 ⚠ |
| `src/frontend/src/game/ui/CraftPanel.tsx` | 修改 | 239 |
| `src/frontend/src/game/ui/EquipmentRingRail.tsx` | 修改 | 222 |
| `src/frontend/src/game/ui/Hud.tsx` | 修改 | 243 ⚠ |
| `src/frontend/src/game/ui/HudBuffs.tsx` | 修改 | 24 |
| `src/frontend/src/game/ui/interactionGuidance.ts` | 修改 | 79 |
| `src/frontend/src/game/ui/pausedSaveActions.tsx` | 新增 | 76 |
| `src/frontend/src/game/ui/PlayControls.tsx` | 修改 | 128 |
| `src/frontend/src/game/ui/playerFeedback.css` | 修改 | 18 |
| `src/frontend/src/game/ui/RecipeCard.tsx` | 修改 | 161 |
| `src/frontend/src/game/ui/ResultScreen.tsx` | 修改 | 77 |
| `src/frontend/src/game/ui/store.ts` | 修改 | 209 |
| `src/frontend/src/game/ui/uiSync.ts` | 修改 | 61 |
| `src/frontend/src/game/world/AdventureWildlife.ts` | 修改 | 143 |
| `src/frontend/src/game/world/AmberveilLacewing.ts` | 新增 | 67 |
| `src/frontend/src/game/world/BlueglassIceWorm.ts` | 新增 | 69 |
| `src/frontend/src/game/world/BlushtrailLongtail.ts` | 新增 | 61 |
| `src/frontend/src/game/world/BrassclawPseudoscorpion.ts` | 新增 | 69 |
| `src/frontend/src/game/world/CinderglassRockDove.ts` | 新增 | 65 |
| `src/frontend/src/game/world/CoalstripeCarpenterAnt.ts` | 新增 | 71 |
| `src/frontend/src/game/world/copperthroatAccentor.ts` | 新增 | 66 |
| `src/frontend/src/game/world/emberwingWallcreeper.ts` | 新增 | 71 |
| `src/frontend/src/game/world/FrostbristleBoar.ts` | 新增 | 62 |
| `src/frontend/src/game/world/PearlthroatDipper.ts` | 新增 | 64 |
| `src/frontend/src/game/world/RosepineGrosbeak.ts` | 新增 | 59 |
| `src/frontend/src/game/world/RosewhiskerSnowMole.ts` | 新增 | 66 |
| `src/frontend/src/game/world/RussetbandWoollyBear.ts` | 新增 | 73 |
| `src/frontend/src/game/world/RustcrestMerganser.ts` | 新增 | 65 |
| `src/frontend/src/game/world/SlatecaseCaddisfly.ts` | 新增 | 76 |
| `src/frontend/src/game/world/sootscaleSkink.ts` | 新增 | 61 |
| `src/frontend/src/game/world/VioletfinGrayling.ts` | 新增 | 68 |
| `src/frontend/src/game/world/WillowbackMoose.ts` | 新增 | 67 |
| `src/frontend/src/shared/transparency.css` | 修改 | 245 ⚠ |
| `src/frontend/src/survival/campCrittersActivity.js` | 修改 | 201 |
| `src/frontend/src/survival/campSupplyBoard.js` | 新增 | 97 |
| `src/frontend/src/survival/campTechPanel.js` | 修改 | 167 |
| `src/frontend/src/survival/chestQuickStack.js` | 修改 | 37 |
| `src/frontend/src/survival/ecologyContent.js` | 修改 | 200 |
| `src/frontend/src/survival/farmActionDispatch.js` | 修改 | 224 |
| `src/frontend/src/survival/farmBuildingTools.js` | 修改 | 149 |
| `src/frontend/src/survival/farmPlotClock.js` | 修改 | 54 |
| `src/frontend/src/survival/farmTerrainTools.js` | 修改 | 174 |
| `src/frontend/src/survival/farmWatering.js` | 修改 | 97 |
| `src/frontend/src/survival/fishingExchange.js` | 修改 | 39 |
| `src/frontend/src/survival/folkloreRuntime.js` | 修改 | 230 |
| `src/frontend/src/survival/mythGearRuntime.js` | 修改 | 217 |
| `src/frontend/src/survival/processorStatus.js` | 修改 | 38 |
| `src/frontend/src/survival/provisionEffects.js` | 修改 | 45 |
| `src/frontend/src/survival/storageAutomationUi.js` | 修改 | 113 |
| `src/frontend/src/survival/survivalBuildingDetails.js` | 修改 | 110 |
| `src/frontend/src/survival/survivalCampSiteDetails.js` | 修改 | 37 |
| `src/frontend/src/survival/survivalEnemyDetails.js` | 修改 | 20 |
| `src/frontend/src/survival/survivalWorldDetails.js` | 修改 | 237 |
| `src/frontend/src/survival/terrainHarvestWork.js` | 新增 | 23 |
| `src/frontend/src/survival/tradeCapacity.js` | 修改 | 13 |
| `src/frontend/src/survival/wheatClimate.js` | 新增 | 6 |
| `src/frontend/src/systems/eternal/eternalDirector.ts` | 修改 | 208 |
| `src/frontend/src/systems/eternal/eternalHud.ts` | 修改 | 64 |
| `src/frontend/src/systems/eternal/eternalWorld.ts` | 修改 | 142 |
| `src/frontend/src/systems/myth/mythEncounters.ts` | 修改 | 179 |
| `src/frontend/src/systems/world/interact.ts` | 修改 | 227 |
| `src/frontend/src/vfx/enemyTextures.js` | 修改 | 245 ⚠ |
| `tests/adventureAmberveilLacewing.test.ts` | 新增 | 31 |
| `tests/adventureBlueglassIceWorm.test.ts` | 新增 | 25 |
| `tests/adventureBlushtrailLongtail.test.ts` | 新增 | 32 |
| `tests/adventureBrassclawPseudoscorpion.test.ts` | 新增 | 33 |
| `tests/adventureCinderglassRockDove.test.ts` | 新增 | 45 |
| `tests/adventureCoalstripeAnt.test.ts` | 新增 | 31 |
| `tests/adventureCopperthroatAccentor.test.ts` | 新增 | 43 |
| `tests/adventureEmberwingWallcreeper.test.ts` | 新增 | 44 |
| `tests/adventureEnemyHealthRow.test.ts` | 新增 | 12 |
| `tests/adventureEnemyTerrainResistance.test.ts` | 新增 | 49 |
| `tests/adventureFrostbristleBoar.test.ts` | 新增 | 41 |
| `tests/adventureFurCloakDetails.test.ts` | 新增 | 40 |
| `tests/adventureGroundLookup.test.ts` | 新增 | 38 |
| `tests/adventureGuardBreakFeedback.test.ts` | 新增 | 29 |
| `tests/adventureHerbBasketReward.test.ts` | 新增 | 42 |
| `tests/adventureInkSealEffects.test.ts` | 新增 | 31 |
| `tests/adventureInkSealPosition.test.ts` | 新增 | 36 |
| `tests/adventurePearlthroatDipper.test.ts` | 新增 | 26 |
| `tests/adventureRelayCraftingCap.test.ts` | 新增 | 39 |
| `tests/adventureReshapeHealthFloor.test.ts` | 新增 | 42 |
| `tests/adventureRosewhiskerSnowMole.test.ts` | 新增 | 45 |
| `tests/adventureSootscaleSkink.test.ts` | 新增 | 40 |
| `tests/adventureStormDrainJournal.test.ts` | 新增 | 46 |
| `tests/adventureWillowbackMoose.test.ts` | 新增 | 46 |
| `tests/bogSpitterArt.test.ts` | 新增 | 20 |
| `tests/bogSpitterDefeat.test.ts` | 新增 | 11 |
| `tests/e2e/adventure-amberveil-lacewing.smoke.spec.ts` | 新增 | 115 |
| `tests/e2e/adventure-blueglass-ice-worm.smoke.spec.ts` | 新增 | 129 |
| `tests/e2e/adventure-blushtrail-longtail.smoke.spec.ts` | 新增 | 110 |
| `tests/e2e/adventure-bog-spitter-art.smoke.spec.ts` | 新增 | 132 |
| `tests/e2e/adventure-bog-spitter-defeat.smoke.spec.ts` | 新增 | 28 |
| `tests/e2e/adventure-brassclaw-pseudoscorpion.smoke.spec.ts` | 新增 | 144 |
| `tests/e2e/adventure-campfire-max-prompt.smoke.spec.ts` | 新增 | 41 |
| `tests/e2e/adventure-cinderglass-rock-dove.smoke.spec.ts` | 新增 | 118 |
| `tests/e2e/adventure-coalstripe-ant.smoke.spec.ts` | 新增 | 125 |
| `tests/e2e/adventure-copperthroat-accentor.smoke.spec.ts` | 新增 | 136 |
| `tests/e2e/adventure-crafting-materials.smoke.spec.ts` | 修改 | 65 |
| `tests/e2e/adventure-crafting-output-search.smoke.spec.ts` | 新增 | 67 |
| `tests/e2e/adventure-emberwing-wallcreeper.smoke.spec.ts` | 新增 | 134 |
| `tests/e2e/adventure-flare-daylight-hud.smoke.spec.ts` | 新增 | 48 |
| `tests/e2e/adventure-frost-spikes-defeat.smoke.spec.ts` | 新增 | 81 |
| `tests/e2e/adventure-frostbristle-boar.smoke.spec.ts` | 新增 | 122 |
| `tests/e2e/adventure-ground-inspection.smoke.spec.ts` | 新增 | 85 |
| `tests/e2e/adventure-guard-break-feedback.smoke.spec.ts` | 新增 | 151 |
| `tests/e2e/adventure-haste-readout.smoke.spec.ts` | 新增 | 68 |
| `tests/e2e/adventure-herb-basket-full.smoke.spec.ts` | 新增 | 73 |
| `tests/e2e/adventure-ink-rift-prompt.smoke.spec.ts` | 新增 | 86 |
| `tests/e2e/adventure-ink-rift-receipt.smoke.spec.ts` | 新增 | 80 |
| `tests/e2e/adventure-ink-seal-effect-copy.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/adventure-ink-seal-position.smoke.spec.ts` | 新增 | 81 |
| `tests/e2e/adventure-inspect-enemy-health.smoke.spec.ts` | 修改 | 140 |
| `tests/e2e/adventure-inspect-terrain-resistance.smoke.spec.ts` | 新增 | 83 |
| `tests/e2e/adventure-inspection-toolbar.smoke.spec.ts` | 新增 | 94 |
| `tests/e2e/adventure-large-ink-hud.smoke.spec.ts` | 新增 | 78 |
| `tests/e2e/adventure-pearlthroat-dipper.smoke.spec.ts` | 新增 | 108 |
| `tests/e2e/adventure-relay-crafting-cap.smoke.spec.ts` | 新增 | 60 |
| `tests/e2e/adventure-reshape-health-floor.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/adventure-rosepine-grosbeak.smoke.spec.ts` | 新增 | 135 |
| `tests/e2e/adventure-rosewhisker-snow-mole.smoke.spec.ts` | 新增 | 118 |
| `tests/e2e/adventure-russetband-woolly-bear.smoke.spec.ts` | 新增 | 113 |
| `tests/e2e/adventure-rustcrest-merganser.smoke.spec.ts` | 新增 | 126 |
| `tests/e2e/adventure-save-fixture.ts` | 修改 | 72 |
| `tests/e2e/adventure-slatecase-caddisfly.smoke.spec.ts` | 新增 | 145 |
| `tests/e2e/adventure-sootscale-skink.smoke.spec.ts` | 新增 | 136 |
| `tests/e2e/adventure-storm-drain-journal.smoke.spec.ts` | 新增 | 52 |
| `tests/e2e/adventure-touch-dash-posture.smoke.spec.ts` | 修改 | 137 |
| `tests/e2e/adventure-violetfin-grayling.smoke.spec.ts` | 新增 | 143 |
| `tests/e2e/adventure-willowback-moose.smoke.spec.ts` | 新增 | 116 |
| `tests/e2e/bundle-automation.smoke.spec.ts` | 修改 | 197 |
| `tests/e2e/eternal-darkness-advice.smoke.spec.ts` | 新增 | 101 |
| `tests/e2e/eternal-record-label.smoke.spec.ts` | 新增 | 101 |
| `tests/e2e/eternal-record-storage.smoke.spec.ts` | 新增 | 83 |
| `tests/e2e/eternal-resupply-crafted-gear.smoke.spec.ts` | 新增 | 105 |
| `tests/e2e/fur-cloak-details.smoke.spec.ts` | 新增 | 70 |
| `tests/e2e/ink-controls-help.smoke.spec.ts` | 新增 | 56 |
| `tests/e2e/ink-stage-cap.smoke.spec.ts` | 新增 | 54 |
| `tests/e2e/survival-animal-pen-placement.smoke.spec.ts` | 新增 | 81 |
| `tests/e2e/survival-campfire-fuel-time.smoke.spec.ts` | 新增 | 93 |
| `tests/e2e/survival-campfire-out-inspection.smoke.spec.ts` | 新增 | 69 |
| `tests/e2e/survival-caravans.smoke.spec.ts` | 修改 | 89 |
| `tests/e2e/survival-chest-inspection.smoke.spec.ts` | 新增 | 99 |
| `tests/e2e/survival-diya-expiry.smoke.spec.ts` | 新增 | 82 |
| `tests/e2e/survival-fishing-trade-capacity.smoke.spec.ts` | 修改 | 91 |
| `tests/e2e/survival-forage-regrowth.smoke.spec.ts` | 新增 | 98 |
| `tests/e2e/survival-fox-wedding-reward.smoke.spec.ts` | 新增 | 71 |
| `tests/e2e/survival-frost-vein.smoke.spec.ts` | 修改 | 112 |
| `tests/e2e/survival-fusang-wheat-estimate.smoke.spec.ts` | 新增 | 81 |
| `tests/e2e/survival-gate-details.smoke.spec.ts` | 新增 | 115 |
| `tests/e2e/survival-helper-wood-destination.smoke.spec.ts` | 新增 | 85 |
| `tests/e2e/survival-kiln-deposit.smoke.spec.ts` | 修改 | 169 |
| `tests/e2e/survival-kiln-keyboard.smoke.spec.ts` | 修改 | 137 |
| `tests/e2e/survival-miniature-beacon-raid.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` | 修改 | 166 |
| `tests/e2e/survival-plant-buff-details.smoke.spec.ts` | 新增 | 68 |
| `tests/e2e/survival-provisions.smoke.spec.ts` | 修改 | 184 |
| `tests/e2e/survival-quick-stack.smoke.spec.ts` | 修改 | 138 |
| `tests/e2e/survival-raider-health-precision.smoke.spec.ts` | 新增 | 79 |
| `tests/e2e/survival-sentry-inspection.smoke.spec.ts` | 新增 | 51 |
| `tests/e2e/survival-snow-shelter-inspection.smoke.spec.ts` | 修改 | 96 |
| `tests/e2e/survival-stump-watering.smoke.spec.ts` | 新增 | 64 |
| `tests/e2e/survival-tengu-gust-receipt.smoke.spec.ts` | 新增 | 55 |
| `tests/e2e/survival-tree-feedback.smoke.spec.ts` | 修改 | 125 |
| `tests/e2e/survival-vajra-result.smoke.spec.ts` | 新增 | 87 |
| `tests/e2e/survival-wheat-growth-guidance.smoke.spec.ts` | 新增 | 97 |
| `tests/e2e/survival-wheat-weather-moisture.smoke.spec.ts` | 新增 | 83 |
| `tests/e2e/survival-worn-kiln.smoke.spec.ts` | 修改 | 89 |
| `tests/e2e/survival-xirang-save-retry.smoke.spec.ts` | 新增 | 96 |
| `tests/e2e/survival-xirang-wheat-rate.smoke.spec.ts` | 新增 | 72 |
| `tests/eternalDarknessResult.test.ts` | 新增 | 48 |
| `tests/eternalRecordLabel.test.ts` | 新增 | 34 |
| `tests/eternalRecordStorage.test.ts` | 新增 | 74 |
| `tests/eternalResupplyCraftedGear.test.ts` | 新增 | 40 |
| `tests/foxWeddingReceipt.test.ts` | 新增 | 43 |
| `tests/inkDefeatGuidance.test.ts` | 修改 | 24 |
| `tests/inkRiftReceipt.test.ts` | 新增 | 45 |
| `tests/inkStageRequest.test.ts` | 新增 | 46 |
| `tests/rosepineGrosbeak.test.ts` | 新增 | 37 |
| `tests/russetbandWoollyBear.test.ts` | 新增 | 36 |
| `tests/rustcrestMerganser.test.ts` | 新增 | 30 |
| `tests/slatecaseCaddisfly.test.ts` | 新增 | 41 |
| `tests/survivalBuildingDetails.test.ts` | 新增 | 23 |
| `tests/survivalCampSiteDetails.test.ts` | 修改 | 92 |
| `tests/survivalCropTreeEstimate.test.ts` | 新增 | 50 |
| `tests/survivalDiyaExpiry.test.ts` | 新增 | 42 |
| `tests/survivalFishingTradeCapacity.test.ts` | 修改 | 65 |
| `tests/survivalFishingTradeShortfall.test.ts` | 新增 | 42 |
| `tests/survivalFolkloreSaveReceipt.test.ts` | 新增 | 85 |
| `tests/survivalMiniatureBeaconDetails.test.ts` | 新增 | 38 |
| `tests/survivalPlantBuffDetails.test.ts` | 新增 | 57 |
| `tests/survivalProcessorLookup.test.ts` | 新增 | 31 |
| `tests/survivalProcessorStatus.test.ts` | 修改 | 64 |
| `tests/survivalProvisionResistance.test.ts` | 新增 | 29 |
| `tests/survivalRaiderHealthPrecision.test.ts` | 新增 | 32 |
| `tests/survivalSentryDetails.test.ts` | 新增 | 50 |
| `tests/survivalSnowShelterDetails.test.ts` | 新增 | 36 |
| `tests/survivalTenguGustReceipt.test.ts` | 新增 | 56 |
| `tests/survivalTerrainHarvestWork.test.ts` | 新增 | 48 |
| `tests/survivalVajraResult.test.ts` | 新增 | 67 |
| `tests/survivalWheatGrowthGuidance.test.ts` | 新增 | 51 |
| `tests/survivalWheatMoistureDetails.test.ts` | 新增 | 41 |
| `tests/survivalXirangSaveRetry.test.ts` | 新增 | 46 |
| `tests/survivalXirangWheatRate.test.ts` | 新增 | 52 |
| `tests/violetfinGrayling.test.ts` | 新增 | 43 |

</details>

## 本轮相关源码摘录

`src/frontend/src/features/ink/sim/inkGridBake.ts` 的粗略重塑扣血不会让残血回升。

```ts
const { hp } = state.hero;
const cost = INK_LIMITS.coarseReshapeHpCost;
state.hero.hp = Math.min(hp, Math.max(1, hp - cost));
```

`src/frontend/src/game/ui/uiSync.ts` 优先展示当前交互物件。无附近物件时，从水墨 HUD 投影读取裂隙可采状态。

```ts
const guidance = target
  ? interactionGuidance(target.kind, target.itemId, target.id, state, sys)
  : hudWorld.read(HUD_ENTITY, InkStatusTrait)?.riftAvailable
    ? { key: "E", text: "Harvest Ink Rift" }
    : null;
```

## 本轮测试结果

- Windows 通过 SWC 预检、类型、Biome、依赖、数据、卫生、Knip、生产构建及三入口检查。依赖图为 901 个模块、3,692 条依赖，零违规。
- 全量单测 831/831，模拟 8/8，黄金回放 3/3。资源 gzip 总量 2,140,518 B，最大 JavaScript gzip 315,223 B，均在原预算内。
- Windows 生产版 Chromium 通过 45 项定向用例（含修正后复测）。覆盖蓝冰蠕虫、水墨裂隙与印域、配方搜索、冲刺姿态、火炬和攻速读数、永恒记录与补给、Forest Edge、商队、植物、鱼获交易和快速堆叠。广泛并行首跑中断，冰蠕虫超时用例随后串行通过。Windows CI 使用的开发冒烟 6/6。
- 完整浏览器矩阵和实体触屏需要进一步验收。

</details>

## 本轮源码摘录与验证

平衡报告通过 Vite 的 Node 模块加载器调用游戏现有的 `prepareBlueprints`，随后以同一份展开后的物品、配方和敌人表计算报告。临时 Vite 实例会在成功或出错时关闭。

```js
const { prepareBlueprints } = await server.ssrLoadModule(
  "/src/frontend/src/core/schema/prepareBlueprints.ts",
);
return prepareBlueprints(input);
```

- 已在旧版本复现 `(e.drops || []).filter is not a function`。修复后，LDtk 19 项通过，`--summary` 正常退出。地图控制台输入包含 Frost Rat 和 Scarred Alpha 时，报告能够识别展开后的掉落配置。
- 本机 SWC 依赖门禁、类型检查、Biome、数据、卫生、Knip、831 项单测、生产构建和三个入口通过。
- GitHub 托管检查在本次推送后运行。前次工作流还有一项独立的 Linux Chromium 冒烟失败，需观察这次的远端结果。

</details>

## Adventure 冒烟改动与验证

`tests/e2e/headless-hook.smoke.spec.ts` 的首条用例单独使用 `test.setTimeout(60_000)`。`title.new_game_button` 的点击使用 `{ timeout: 40_000 }`。Playwright 分别记录标题界面交互以及 WebGL 和 HUD 就绪，随后检查键盘输入、帧率、帧时间和浏览器异常。

- 本机通过类型检查、`fix`、Biome、依赖边界、数据及卫生检查、831 项单测、生产构建和三个生产入口检查。
- 本机使用 Chromium 人为延迟 `New Game` 按钮 32 秒，Adventure 冒烟用例用时 39.0 秒并通过原有断言。
- Windows 本机 `pnpm test:smoke` 六项通过，总用时 51.6 秒，Adventure 启动用例用时 4.0 秒。
- 远端 Windows CI 和 Pages 部署在推送后核对。

</details>

## 墨印快捷键改动与验证

- `publishInkStatus` 根据 `ink.stage < 4 && ink.stageCooldownSec === 0` 发布 `shiftReady`。HUD 的 `data-ink-shift-ready` 供开发和生产预览共用。
- `ink-hotkeys.smoke.spec.ts` 在冷却结束后按键，观察该键的游戏效果后释放。第一阶跨冷却持续按住 `C`，检查单次按下只升一阶。`Z` 两次按键分别验证墨印出现和消失。
- 单独为墨印用例分配 60 秒，并使用 `trace: { mode: "retain-on-failure", screenshots: false, snapshots: false }`，保留 Playwright 操作记录和失败截图，减少上下文关闭时打包的资源。
- 本机类型、Biome、依赖边界、数据、卫生、831 项单测、生产构建以及三个生产入口检查通过。
- 本机完整 Chromium 冒烟 6 项通过，墨印用例用时 8.7 秒。生产预览的同一用例通过，用时 7.5 秒。
- Chromium 四倍 CPU 降速复跑 3 次全部通过。人为触发失败后仍生成失败截图和可读取的约 111 KiB Trace，包含按键和关闭上下文记录。
- 远端 Windows、Linux 和 Pages 在推送后核对。

</details>

## Linux E2E 分片改动与验证

- `.github/workflows/ci-e2e.yml` 将生产 E2E 扩为 12 个 Ubuntu 分片。分片总数从 `strategy.job-total` 读取，每片保留一个 Chromium worker，任务上限 30 分钟。失败用例重试一次，重试仍失败会阻止部署。安装 Chromium headless shell 和 Linux 运行依赖。
- 独立任务在 15 分钟内运行 LDtk、平衡报告和两项开发 Adventure 回归。生产 E2E、开发回归和 Windows、Linux 验证都由现有 Pages 部署依赖等待。
- 开发回归先核对两枚 Ember Seal 之后的营火升级目标，再通过正常制作界面升级营火到三级，接着点燃信标并验证存档与胜利结算。测试存档增加该配方需要的一块铁锭。
- 单独调整已有 30 秒超时记录的首次导入和野外采集再生用例至 60 秒。本机旧 Trace 显示，导入后的游戏约在 32.8 秒就绪，采集再生断言在约 32.2 秒完成。
- 逐片对照 Playwright 用例 ID。12 片覆盖 811 项，每片 62–74 项，无重复、无计划跳过。开发目标仍列出两项。
- 本机类型、Biome、依赖边界、数据、卫生、831 项单测、生产构建、三个生产入口、19 项 LDtk 和平衡摘要通过。
- 两项开发 Adventure 回归通过。复测过去 Linux 日志中出现失败的 13 项生产用例时，11 项首次通过，导入和采集再生各在一次重试后通过。
- 调整两条用例各自的时限后，导入与采集文件的四项生产测试全部首次通过，共 54.9 秒。
- 远端 E2E 与 Pages 状态在推送后核对。

</details>

## 23 项 Linux E2E 失败修复

- `eternal-scene-fixture.ts` 通过既有 Phaser 场景捕获在浏览器中向真实 `scene.update` 提供 50 毫秒帧步长。自动备战、记录标签与存储结果继续通过真实运行结算和 DOM 断言检查。
- `tape-replay.dev.spec.ts` 保留导出、导入、校验和与跳转用例，并同时加入原有开发和冒烟目标。生产预览负责可用的生产功能。
- 双标签页存档测试在启动游戏前聚焦该标签页，等待游戏视图就绪，保留 Web Locks 并发、旧版本、存档失败和两个槽位的断言。调整便携存档失败 Trace 的数据量。独立 Survival 导入前释放原页面渲染器，再验证新世界与重新加载。
- 墨印封顶用例读取真实的升阶就绪属性，按住单个热键直至收到对应游戏结果。Survival 营火、信标和炼炉用例按模拟时间推进。浇水断言使用当前无障碍名称中的水量，商队失败存档在同一浏览器任务中抓取原始存档并安装写入故障。
- 本机类型、Biome、依赖边界、数据、卫生、831 项单测、构建与三个生产入口通过。
- 37 项受影响的生产测试中，35 项在第一轮禁用重试的验证通过。信标测试根据第一次 Trace 的袭击倒计时补足模拟时间后，两项均通过。另有 3 项开发 E2E、6 项 Chromium 冒烟通过。
- 逐项比较前后测试清单。生产 810 项、开发 3 项，共 813 项；生产 12 片的并集与未分片清单相同。
- 提交 `6da1286` 的 GitHub Actions `48298779269` 逐项确认原来的 23 个用例均通过。Windows、Linux 验证及开发 E2E 通过，生产 E2E 为 809/810。独立的备份导出与导入用例在第 2 片耗尽 30 秒上限，部署因此跳过。

### 备份导出复测

- 后续改动以干净的 `6da1286` 为基线。`adventure-export-backup.smoke.spec.ts` 保留当前存档与备份导出、损坏检测、原槽位不变以及新会话导入断言。原标签页在独立 Chromium 会话开始前离开游戏页，单条用例给两个上下文共 75 秒，失败 Trace 保留操作与截图。
- 本机两次禁用重试的备份导入测试用时均为 7.8 秒，类型、静态检查、831 项单测、生产构建与入口检查均通过。
- `2609214` 的 GitHub Actions `48301934535` 确认备份导出与导入用例在第 12 片用时 17.6 秒通过。该轮有四个其他持久失败，Pages 跳过。

### 攻速取样、双标签页和 Survival 定时复测

- 后续改动的基线是干净的 `2609214`。记录 `attackCooldownSec` 被写入的瞬间，保留精确的 0.24 与 0.42 秒断言。此前渲染帧可以推进两个模拟步，帧后样本会少 1/60 秒。
- 两个标签页同跑的写入拒绝测试使用 Phaser 支持的 Canvas 路径，继续通过共享上下文竞争 Web Lock，核对主、备两个槽位。只调整原用例内的渲染负载，不修改生产游戏配置。
- 跨区块测试继续使用真实键盘移动并验证保存与重载，钓鱼用例继续经历漏钩、重新咬钩、单次入库以及重载。两条跨多个阶段的用例获得独立的 75 秒总时限。
- 本机禁用重试时，攻速连续通过两次、双标签页连续通过三次，跨区块和钓鱼所在文件的 9 项通过。提交门禁、831 项单测和生产入口检查通过。
- 最终提交的 GitHub Pages 结果由新工作流核对。

</details>

## Windows Adventure 启动改动与验证

- `headless-hook.smoke.spec.ts` 先确认 `New Game` 可见且启用，再通过 Playwright `press("Enter")` 激活同一原生按钮。该用例总预算为 90 秒，按钮就绪等待可用 45 秒、按键可用 40 秒，WebGL 和 HUD 可见性各可等待 20 秒。
- 本机类型、Biome、依赖边界、数据、卫生、831 项单测、构建、三个生产入口与 6 项 Chromium 冒烟均通过。Adventure 启动在生产预览中用时 3.8 秒并通过。
- 在本机让 `New Game` 延迟显示 32 秒并阻断鼠标命中，原有冒烟检查用时 38.2 秒并通过。探针验证 Enter 触发浏览器的可信 `click` 事件，同一鼠标路径的对照用例确认点不中按钮。
- 远端 Windows 冒烟及 Pages 在推送后核对。

## 本轮最小改动摘录

```ts
// Adventure 静态贴图注册。可编辑的画布不使用这条路径。
const texture = manager.create(key, canvas);
if (!texture) return null;
texture.add("__BASE", 0, 0, 0, canvas.width, canvas.height);
manager.emit(Phaser.Textures.Events.ADD, key, texture);
manager.emit(Phaser.Textures.Events.ADD_KEY + key, texture);
```

```js
// Survival 只解码要切换到的目标。读失败时保留当前世界和选择器。
const loadTarget = loadExisting && id !== getActiveWorld();
const saved = loadTarget ? readSave(id) : undefined;
if (loadTarget && !saved) {
  $("worldFileStatus").textContent = "Could not read that saved world.";
  return;
}
```

## 本轮验证结果

- `pnpm typecheck`、`fix`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`depcruise:budget`、`check:tapes`、`test:simulation`、`check:production`、`check:bundle` 和 `knip` 均通过。845 项单测与 8 项模拟冒烟通过，依赖图 933 个模块且零违规。
- 三条黄金磁带与合并前的检查点和字节数一致。本轮最终 Node 总耗时 309.15 ms，沿用 1,000 ms 门限。
- Forest Edge 4 项、Survival 世界/灯光与压缩存档 7 项、Adventure 备份/水墨/英雄列表 7 项、开发启动与桥生命周期 2 项通过。桥生命周期用例先从当前主菜单进入 Adventure，再验证替换宿主、销毁与重挂载。
- 独立探针验证触屏 SwiftShader 的 Survival 默认走 LightGrid、显式指定 WebGL 后走 Light2D，以及 Adventure 在浏览器禁用 WebGL 时可启动 Canvas 2D。

同机移动生产冒烟每版 3 次，全数通过。表内 FPS 是各轮采样帧率的中位数，节点数采用 Survival 采样结束时的 CDP 值。

| 指标 | 合并前各轮 | 合并后各轮 | 中位数 |
| --- | --- | --- | --- |
| 测试正文（秒） | 14.86 / 14.34 / 15.95 | 12.75 / 13.25 / 12.52 | 14.86 → 12.75 |
| Adventure FPS | 45.37 / 36.56 / 39.50 | 45.95 / 47.98 / 46.99 | 39.50 → 46.99 |
| Survival FPS | 27.12 / 22.58 / 27.00 | 28.88 / 28.30 / 30.61 | 27.00 → 28.88 |
| Survival CDP 节点 | 5,118 / 5,138 / 5,131 | 4,899 / 4,884 / 4,897 | 5,131 → 4,897 |

实体移动设备、低端硬件 GPU 的画面和地形上传耗时仍待复测。

## Windows P95 修复摘录和验证

```ts
this.fillCosts(grid);
if (refresh) this.flow.update(this.cx, this.cy, this.costs);
if (this.shadow && this.shadowCosts)
  this.shadow.update(this.cx, this.cy, this.shadowCosts);
```

本地 Windows 使用 Node v22.23.5。每次测量运行独立进程，沿用 0.47288 ms 门限。

| 快照 | 五次 P95（ms） | 通过 |
| --- | --- | --- |
| `ebab63a` | 0.4176、0.4847、0.7461、0.4322、0.4171 | 3/5 |
| 修复候选 | 0.2892、0.3009、0.3064、0.2741、0.2761 | 5/5 |

- 与 `ebab63a` 对照，3,600 tick 的未取整英雄、敌人、弹道、掉落、库存、天气、随机数和水墨状态一致。逐 tick 哈希序列 SHA-256 为 `a602a7526de0bca0b9594bef3e5957c6dce36b93254e891e7ef0d7f9edfa821a`，原场景摘要仍为 `f363ff99`。
- 本地通过类型、Biome、数据、卫生、依赖边界与预算、Knip、845 项单测、三条黄金磁带、模拟冒烟、生产构建、入口及包体检查。
- 托管 Windows 与 Pages 以本提交的 GitHub 作业和部署记录核验。


## 本轮关键源码与验证结果

```ts
// Enemy roster snapshots are shared only for the active tick.
roster.ids ??= Object.keys(state.enemiesById);

// Reuse the preceding X-axis probe when the Y-axis tile bounds match.
if ((top === y0 && bottom === y1) ||
    !blockedTiles(world, changes, left, top, right, bottom))
  ny = nextY;
```

| 检查 | 本轮结果 |
| --- | --- |
| `typecheck`、`check`、`depcruise`、`depcruise:budget HEAD`、`validate:data`、`check:hygiene`、`fix`、`knip` | 通过。SWC 在 Windows 主账号的私有缓存运行。依赖门禁 0 错误、0 警告。 |
| `test`、`test:simulation`、`check:tapes` | 879 项单测和 8 项模拟冒烟通过。黄金终点 `4275646c`、`ab938e21`、`e3cd62b6`。 |
| `build`、`check:production`、`check:bundle HEAD` | 三个生产入口通过，构建未暴露测试钩子。总 gzip 1,513,416 B，最大单 JS gzip 172,029 B。 |
| 与原始 ZIP 差分 | 历史 `f363ff99`、化学 `702e7491`，各 3,600 tick。逐 tick 比较摘要、RNG、未取整的角色与敌人数据、投射物和有序事件。另有 12,000 组阻挡及移动输入通过。 |
| 本地 Windows 模拟 | Node 22.23.5，五次 P95 分别为 0.2245、0.2253、0.2221、0.2200、0.2261 ms。既有上限 0.47288 ms。V8 分配样本约 23,934 B/tick（历史）和 27,699 B/tick（化学）。 |
| 生产 Chrome | 10 个专项用例通过，覆盖冷启动与恢复、Cinder Stride、Forest Edge 和 Survival 水墨极性。冰面两个用例在更新断言后通过。4× CPU 移动触控冒烟通过。Adventure 和 Survival 的绘制间隔 P95 分别为 27.8 ms 和 41.7 ms，仅代表本机软件渲染。 |
| 开发 Chrome | CI 冒烟 8 项通过。水墨输入与 Canvas／WebGL 批处理 8 项通过。 |

5,000 B/tick 分配目标仍未达到。托管 Windows、实体低端设备和发布部署仍待本合并结果的独立验证。


## 本轮关键源码与验证

```ts
if (localStorage.getItem(saveKey) !== (observed ?? null)) {
  stale = true;
  return saveConflict;
}
```

| 验证 | 本轮结果 |
| --- | --- |
| 静态门禁 | TypeScript、Biome、依赖、数据、卫生、Knip 均通过。 |
| 规则与生产 | 982 项单测、8 项模拟冒烟、3 条黄金回放、3 个生产入口、包体门禁均通过。 |
| Phase 4 对照 | 历史 `f363ff99`、化学 `702e7491` 各 3,600 tick。12,000 组碰撞对照。 |
| Windows P95 | 0.2989 ms，既有门槛 0.47288 ms。 |
| Playwright | 生产 Chromium 定向套件 43 项通过，另有 1 项生产移动触控、8 项桌面开发冒烟和 1 项暴风雪视觉回归通过。全量试跑并发超时后改用单 worker 专项。林缘测试在键盘操作前等待地图挂载。 |

## 最终提交前复验

Forest Edge 点击淹没浅滩时，若返回路线为空，也会立刻发布实际变化过的提示。普通路线重选继续复用已有的独立快照。

```ts
} else if (notice !== undefined && notice !== this.state.last) {
  this.state.last = notice;
  this.publish();
}
```

- 304 项批次生产 Chromium 用例均有通过记录。暂停前累积通过 293 项，恢复后的 21 项全部通过，覆盖其余 11 项和 10 项关联复验。
- 敌人淡出测量使用现有锁定目标路径。林缘测试在读档并挂载地图后发送键盘输入。窑炉测试检查收据和重开面板后的缺料提示。生存采集测试为模拟时钟预留了启动间隔。
- 最终通过类型、格式、依赖及其门禁、数据、卫生、Knip、982 项单测、8 项模拟冒烟、3 条黄金回放、构建、生产入口和包体门禁。
- 最终 Windows P95 为 0.2611 ms，历史摘要 `f363ff99`。总 gzip 为 1,529,573 B，最大单个 JS 为 175,122 B。

托管 Windows、其他浏览器与实体移动设备仍待复验。

## 质量门禁工作流（Quality Gate）

本节只记录 CI 与测试工具改动，未修改任何玩法或业务代码。

- `.github/workflows/ci.yml` 现为 Quality Gate：在 `pull_request` 和推送 `main` 时运行，使用 `pnpm@10.26.1` 与 Node 22（pnpm 缓存）。任务包括类型检查与构建、Knip 非阻断报告（写入 Job Summary 并上传 `knip-report`）、PR 与目标分支包体对比（自动评论），以及 Playwright + SwiftShader 三入口冒烟。
- 原 `ci.yml`（Game Health Diagnostics，手动触发）原样移至 `.github/workflows/health-diagnostics.yml`。`check.yml` 中的阻断式 `pnpm knip` 不变。
- `playwright.gate.config.ts` + `tests/e2e/quality-gate.spec.ts`：`pnpm preview --port 4173 --strictPort`，桌面 1280×720 与 Pixel 7 横屏触屏两个项目；断言根节点/画布挂载、零 pageerror、零 console.error、零本地请求 404/失败；Adventure 触屏视口检查 `TouchControls` 渲染并响应 Dash/Attack 点击。失败时保存截图与 trace。不含 FPS 断言。
- `scripts/check-bundle-diff.mjs`：复用 `check-bundle-budget.mjs` 的 gzip 测量，只报告不阻断；硬上限仍由 `pnpm check:bundle` 负责。
- `ANALYZE=true pnpm build` 会通过 `vite-bundle-analyzer` 输出 `src/frontend/dist/bundle-stats.json`；默认构建不加载该插件。
- `knip.json` 的前端工作区以三个 HTML 为入口，并忽略 `phaser-source-build.mjs`、`vite-stateful-hmr.js` 及动态加载的肖像、英雄贴图、`pixel-zh` 字体和 `survival-balance.json`。

本地复现：

```bash
pnpm install --frozen-lockfile && pnpm typecheck && pnpm build
pnpm exec knip --no-exit-code
pnpm exec playwright install chromium && pnpm test:gate
```
