# Emberwood CI 触发与命令矩阵

以 main `fe2cef0374533607a4a96e044ef020f957946846` 为基线，行号对应本次修订后的[工作流](../.github/workflows)。
结合 [Pages 验证](ci-pages.md) 和 [推送去重](ci-push-dedup.md) 阅读。

## PR 浏览器选择

| 变更范围 | 无标签 | 带 `full-e2e` |
| --- | --- | --- |
| `src/frontend/src/` 下的 `survival/**`、`adapters/**`、`timeline/**`，或任意层级的 `*.html` | 运行 | 运行 |
| 其他命中 `browser` 的改动，如测试或工作流 | 跳过 | 运行 |
| 两个过滤器均明确为 false，如仅修改文档 | 跳过 | 跳过 |
| 至少 3,000 个文件或缺少迁移过滤结果 | 运行 | 运行 |

任一路径命中迁移范围即运行。过滤作业失败会阻断验收。单独添加标签不触发默认 PR 事件。
非 PR 事件继续运行完整矩阵，Pages 仍检查版本是否过期。入口与触屏冒烟独立运行。
PR 矩阵含六个生产分片和独立视觉检查，开发态 Adventure 仍只在非 PR 运行。

## 入口与调用方

表中“调用”指 workflow_call，“手动”指 workflow_dispatch。— 表示无该直接入口。
可复用工作流继承调用方事件。

| 工作流及行号 | pull_request | push | 调用 | schedule | 手动 | 其他事件或调用方 |
| --- | --- | --- | --- | --- | --- | --- |
| [ci.yml](../.github/workflows/ci.yml) 3–23 | 是 | — | 是 | — | — | merge_group.checks_requested，另由 deploy-pages.yml 48–56 调用 |
| [check.yml](../.github/workflows/check.yml) 3–14 | — | — | 是 | — | — | ci.yml 123–129、ci-pr.yml 39–47 |
| [ci-e2e.yml](../.github/workflows/ci-e2e.yml) 3–28 | — | — | 是 | 每日 07:23 UTC | 是 | ci.yml 152–161 |
| [opt-stack-gate.yml](../.github/workflows/opt-stack-gate.yml) 3–15 | — | — | 是 | — | — | ci.yml 139–150 |
| [ci-pr.yml](../.github/workflows/ci-pr.yml) 3–7 | 是 | 非 main 分支 | — | — | 是 | 独立入口，无调用方 |
| [deploy-pages.yml](../.github/workflows/deploy-pages.yml) 3–6、16–17 | — | main | — | — | 是 | 独立入口，仅未删除的 main 进入 configure |
| [health-diagnostics.yml](../.github/workflows/health-diagnostics.yml) 3–4 | — | — | — | — | 是 | 独立诊断 |
| [approve-visual-snapshots.yml](../.github/workflows/approve-visual-snapshots.yml) 3–13 | — | — | — | — | — | issue_comment.created，需 PR 评论与指定作者关系 |

## 作业与执行内容

下表“安装”均为 `pnpm install --frozen-lockfile`，“装浏览器”为
`pnpm exec playwright install --only-shell chromium`。命令按正常成功路径列出。
表内的短文件名均与入口表一一对应。

| 工作流与行号 | job ID | 条件和主要命令 |
| --- | --- | --- |
| ci.yml 33–71 | changes | dorny/paths-filter 先标记迁移路径，同时检查前端、E2E、Playwright 配置、矩阵脚本、CI 脚本、依赖清单和工作流，输出 browser 并写摘要。 |
| ci.yml 73–96、131–137 | before-verify、before-matrix | 仅启用探针的 main 首次推送。两次用 `timeout 20s gh api` 查 main，若已落后则标记 superseded，无法确认则继续。后者依赖 verify 与 browser-plan。 |
| ci.yml 98–121 | browser-plan | 选中浏览器且早期探针允许时安装，运行 `node scripts/plan-browser-matrix.mjs "$PARTS"`。PR 分 6 片，其他事件 12 片。 |
| ci.yml 123–129 | verify | 早期探针允许时调用 check.yml，共享构建，传入比较基线。不依赖路径过滤。 |
| ci.yml 139–161 | optimization、browser | 前者调用 opt-stack-gate.yml，后者调用 ci-e2e.yml。均要求验证成功、dist 非空且晚期探针允许。后者另需选中浏览器且计划成功。 |
| ci.yml 163–197 | smoke | 与 optimization 同一条件。安装、下载 dist、装浏览器，运行 `pnpm test:gate`，失败时保留报告。 |
| ci.yml 199–264 | accept | 未取消时用 Bash 校验事件、探针、各作业结果、浏览器 verified 和两个制品 ID。只接受预期跳过，已过期版本不输出发布许可。 |
| check.yml 20–71 | check（Ubuntu，前段） | 安装后依次 `pnpm check:swc`、`pnpm typecheck`、`pnpm check`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm depcruise:budget "$BASE_SHA"`、`pnpm exec knip --reporter markdown` 经 tee 写报告、`node scripts/check-golden-tapes.mjs`、`pnpm test`。 |
| check.yml 72–134 | check（续） | `pnpm build`、`pnpm check:production`、`pnpm check:bundle "$BASE_SHA"`、装浏览器、`pnpm test:smoke`、`pnpm test:smoke:mobile`。上传诊断材料，share-build 开启时共享 dist。 |
| check.yml 12–14、135–184 | check-windows | 每次进入 check.yml 都在 windows-2025 运行，无独立 if。安装、`pnpm check:swc`、`pnpm typecheck`、`pnpm depcruise`、`node --expose-gc scripts/bench-sim.mjs --check --no-profile`、`pnpm build`、`pnpm check:production`、装浏览器、`pnpm test:smoke`。成功才输出 passed，影响 dist。 |
| ci-pr.yml 17–37 | detect | 非 main 分支推送运行 `node scripts/ci/push-dedup/run-check.mjs`。 |
| ci-pr.yml 39–47 | health | PR 跳过。手动调用 check.yml。分支推送仅在 CI_PUSH_DEDUP=enabled、探测成功且判定 skip 时去重，探测失败仍验证，取消除外。 |
| ci-pr.yml 49–86 | dependencies | 同仓非 Dependabot PR 用 `git diff --name-only "$BASE_SHA" HEAD -- src/frontend/src` 检查变动。有变动才配置环境并由报告动作执行 `pnpm exec depcruise src/frontend/src`。 |
| ci-e2e.yml 35–109 | plan | 调用时用 jq 核验 dist、分片和视觉项，复用计划。独立运行时安装、`pnpm build && pnpm check:production`、上传 dist，执行 `node scripts/plan-browser-matrix.mjs "$PARTS"` 或 `node scripts/ci/balancing/run-plan.mjs "$PARTS" "$MODE"`。默认 native 12 片，手动可选 6 或 12，非 main 回退 native。 |
| ci-e2e.yml 111–192 | browser-tests | Playwright 1.58.2 容器每项安装并取制品。`pnpm exec playwright test` 配合 --shard、--test-list 或 --update-snapshots=none，使用 --forbid-only --workers=1 --retries=0，矩阵不提前取消。列表模式另跑 `node scripts/ci/balancing/run-plan.mjs check "$DIGEST"`。 |
| ci-e2e.yml 193–228 | adventure | 仅非 PR。安装、`node tests/run-ldtk-test.mjs`、`node tools/balance-report.mjs --summary`、装浏览器、`E2E_TARGET=development pnpm test:e2e`。 |
| ci-e2e.yml 229–268 | visual-and-e2e | Bash 要求 plan 与矩阵成功，adventure 在 PR 跳过、其他成功。计划成功且未取消时即使测试失败也运行 `node scripts/ci/summarize-browser-matrix.mjs`。 |
| opt-stack-gate.yml 20–73 | measure | 安装并取候选 dist。检出并核对基线 SHA，在 .bench-reference 安装并 `pnpm build`。执行 `node scripts/export-bench-json.mjs .bench-reference bench-baseline.json > bench-results.json`，再用 `node scripts/check-bundle-diff.mjs` 分别 measure 两个 assets 目录并 compare，上传结果。 |
| opt-stack-gate.yml 74–130 | perf-and-bundle-gate | Python 校验指标对应、单位、有限正值并写摘要，停用相对百分比门槛。同仓非 Dependabot PR 通过 github-script 更新或创建报告评论，输出 benchmarks ID。 |
| deploy-pages.yml 16–56 | configure、quality | configure-pages 后确定前一提交，必要时用 `git rev-parse HEAD^1`。quality 传基线和探针开关给 ci.yml。 |
| deploy-pages.yml 59–142 | release | main 已验证且未过期时用 gh api 核对最新提交，下载并重新打包 Pages 制品。仅推送时用 `git ls-remote` 查 gh-pages，若缺失则初始化历史，交由 benchmark-action 发布。 |
| deploy-pages.yml 143–190 | deploy | 要求有效发布名和验证结果。gh api 轮询制品并再次核对 main，只有仍为当前版本才调用 actions/deploy-pages。 |
| health-diagnostics.yml 10–47 | health | `bash tools/ci-check.sh --fast`，失败时输出环境摘要或传诊断。见[脚本](../tools/ci-check.sh) 56–74、101–103，执行安装、`pnpm --dir src/frontend build`、`pnpm check:production`、装浏览器和 `pnpm test:gate --forbid-only --retries=0`。 |
| approve-visual-snapshots.yml 10–43 | authorize | OWNER、MEMBER 或 COLLABORATOR 使用独立一行 /approve-snapshots。grep、gh api、jq 和 `git check-ref-format` 核对开放的同仓 PR、分支与 SHA，排除 main 和 gh-pages。 |
| approve-visual-snapshots.yml 45–88 | update-snapshots | 经授权检出固定版本，安装、`pnpm build`、`E2E_TARGET=visual-snapshots pnpm exec playwright test --update-snapshots`。复核 HEAD，仅暂存指定 PNG，有差异才提交并按核准 SHA 用 --force-with-lease 推送。 |

## 同一事件中的重复命令

| 事件与次数 | 重复位置与原因 |
| --- | --- |
| 每次共享验证，两次 | check.yml 28–96、142–171 在两种 OS 都执行安装、check:swc、typecheck、build、check:production、装浏览器、test:smoke。Linux 的 depcruise:budget 和 Windows 的 depcruise 参数及用途不同。 |
| 正常完成的 PR、合并队列或 Pages 验证 | ci.yml 163–187 入口作业再安装、装浏览器。opt-stack-gate.yml 26–62 候选与基线各安装一次，基线再 build，两次 measure 使用不同输入。 |
| 选中浏览器的事件 | ci.yml 108–121 计划安装一次，ci-e2e.yml 111–173 每个生产分片和独立视觉项各安装、运行 Playwright 一次。非 PR 另有 adventure 安装及装浏览器（193–217）。独立定时或手动运行改由 ci-e2e.yml 60–101 安装并构建一次。 |
| main 首次推送且顺利发布 | ci.yml 74–96、131–137 和 deploy-pages.yml 78–87、166–185 多次查询 main，分别保护启动、矩阵、打包和部署。 |

分支推送和随后 PR 更新可能验证同一份代码，但属于两个事件。PR 的 ci-pr.yml 39–47 不运行 health，
ci.yml 123–129 仍运行 verify。不要把两者统计为一次 PR 内两次调用 check.yml。
