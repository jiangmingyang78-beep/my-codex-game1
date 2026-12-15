# Actions 耗时与生产分片基准

在仓库根目录用 Node 22.12+ 运行。工具只读取本仓库的 Actions 数据，在 `--out` 目录生成 `timeline.json` 和 `timeline.md`（v1，默认目录 `ci-timeline`）。它不参与任何检查或发布。

## 在线读取

使用已登录、支持 `gh api --paginate --slurp` 的 GitHub CLI 和 Actions 读取权限。省略 `--attempt` 时使用最新尝试。指定尝试时，工具获取这一次的运行元数据，并分页读取从第一次到指定次的 jobs 及内嵌 steps。

```sh
node scripts/ci/timeline/index.mjs --run-id 49486120876 --attempt 1 --out .cache/timeline/94
```

若 #38 的计时产物尚未过期，可以另行下载。使用空目录，仅取 `timing-*`，不要下载浏览器报告、日志或 trace。产物过期时仍能用上面的命令统计作业时间。

```sh
id=49486120876
dir=$(mktemp -d)
gh run download "$id" -R jiangmingyang78-beep/my-codex-game1 -p 'timing-*' -D "$dir"
node scripts/ci/timeline/index.mjs --run-id "$id" --attempt 1 --timings "$dir" --out .cache/timeline/94
```

## 离线回放

无需网络、gh 或安装项目依赖。固定夹具来自 [Quality Gate #94](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49486120876) 第一次尝试的 REST 元数据和 #38 计时文件。夹具人工拆成两页，仅保留 production-1 的步骤以及各片计时的必需字段，以测试缺项。

```sh
node scripts/ci/timeline/index.mjs \
  --input tests/fixtures/ci-timeline/quality-94.json \
  --timings tests/fixtures/ci-timeline/timings-94.json \
  --out .cache/timeline/offline
node --test tests/ciTimeline.test.js
```

- `--input` 接受 `{run, pages: [{jobs}, ...]}` 或 `{run, jobs}` JSON。run 为目标 attempt 的 REST 对象，jobs 保留 id、run_id、run_attempt、head_sha、name、conclusion、started_at、completed_at、steps。重跑回放应同时提供先前尝试的作业。附加的 `--run-id` 和 `--attempt` 会校验输入身份。
- `--timings` 接受单个 v1 报告、数组或包含 JSON 的目录（递归）。按 run、attempt、SHA、分片名定位唯一 job ID。PR 的 API head 与执行 SHA 分列，后者取当次 `referenced_workflows` 中一致的 `refs/pull/N/merge` SHA。缺失或冲突时不使用该 PR 的报告。其余事件用 head SHA。
- 每次运行单独生成文件。不要把原始 API 响应或私有报告提交到仓库。

## 局部重跑

GitHub 可能给沿用的作业分配新 ID 和尝试编号，保留原起止时间。本轮开始前已经结束的作业不计入本轮。跨尝试遇到名称、起止时间和结果都一致的执行记录时，保留最早的尝试归属。缺少前轮作业时不推断其 ID。

[Pages #48 第 2 次尝试](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49523125112/attempts/2) 实际只重跑 production-9，耗时 996 秒。另 11 个生产片与视觉片沿用首轮成功结果。13 份最新计时报告中仅 1 份来自第 2 次尝试。

## 读数

1. 首次总耗时从 created_at 算到已结束运行的 updated_at。重跑从对应 run_started_at 起算。当前 jobs 和生产统计只含本次尝试，`carriedShards` 单列未重跑的成功片。`latestReports` 按片保留截至该次的最新可用报告，旧报告不进入本次启动差。
2. 从最后完成的作业向前追溯结束最晚的实际依赖。同秒并列时仅显示一条路径。图覆盖双平台、并行发现、优化、冒烟、浏览器矩阵、Adventure、验收和 Pages，也识别旧版内联发现和可选的两个 main 检查点。新增或更名的作业仍列起止时间，须按工作流同步更新 `workflow.mjs` 才能推断依赖。
3. Ready 为从触发到前置完成的秒数。Wait 为最后一个前置完成到作业启动的差值（启动等待估算），不能据此推断配额原因。无前置时从触发算起。步骤只累计已识别、未跳过的阶段，排除 Post 步骤。缺项或反向时间写作 unknown，REST 同秒起止可为 0。
4. 生产累计秒为本次未跳过的 production-N 作业时长之和，包含初始化、测试和上传。视觉片独立。启动差分别取作业 started_at 和 #38 的 Playwright start 极差。少于两片或有缺项时该差值为 unknown。失败含超时，取消另计。部署须有 actions/deploy-pages 成功证据，deploy 作业或部署步骤跳过均记为 skipped。

## 下一批对照样本

以下为真实历史运行第 1 次尝试的回放，单位为秒，所有列均按单次计算。表中已完成的各组生产失败和取消均为 0。后续按触发类别、工作流、测试范围和分片数分别追加完整样本，局部重跑、取消和跳过发布另列。手动和定时暂无对照，保留 unknown。

| 触发与运行 | 生产片 | 总耗时 | 累计 | 作业启动差 | 测试启动差 | 最慢 | 平均 | Pages |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| PR [#85](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49471868308) | 6 | 2433 | 9151 | 0 | 14.425 | 2111 | 1525.17 | — |
| PR [#86](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49473803250) | 6 | 2515 | 9602 | 1 | 13.449 | 2233 | 1600.33 | — |
| PR [#89](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49479233894) | 6 | 2222 | 8800 | 0 | 10.457 | 1859 | 1466.67 | — |
| PR [#92](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485136029) | 6 | 2309 | 9660 | 1 | 9.418 | 2064 | 1610 | — |
| PR [#93](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485822227) | 6 | 2411 | 8787 | 59 | 60.129 | 2065 | 1464.5 | — |
| PR [#94](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49486120876) | 6 | 2637 | 8778 | 512 | 503.067 | 2031 | 1463 | — |
| main [#39](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49391005124) | 12 | 1412 | 10101 | 1 | unknown | 1126 | 841.75 | skipped |
| main [#43](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49489374854) | 12 | 1661 | 10159 | 51 | unknown | 1245 | 846.58 | skipped |
| main [#46](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49493357217) | 12 | 1416 | 9366 | 1 | 10.244 | 1049 | 780.5 | deployed |
| 手动 | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |
| 定时 | unknown | unknown | unknown | unknown | unknown | unknown | unknown | — |

#94 的路径为 Windows → plan → production-1 → visual-and-e2e → Accept verified build。该片在 plan 完成后 273 秒启动，作业历时 2031 秒，其中 Playwright 步骤占 1985 秒。完整运行 43 分 57 秒，生产作业累计 146 分 18 秒。

回滚仅需移除 `scripts/ci/timeline/`、对应测试和夹具以及本文。
