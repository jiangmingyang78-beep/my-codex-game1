# 包 7 · 六分片长尾调查和配对验收

基线为 [main 9ede854](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/9ede8542af5664acdb53cf3583e112cf21fe0139)，工作树 ci7，分支 ci/pack-7-paired-analysis。本次保留原生分片。严禁把以下三次不同 SHA 的 PR 观测当作配对结果。

## 证据和口径

下载了以下三次第 1 次尝试的全部 21 个 timing ZIP，逐个核验 GitHub SHA-256。每次含六个生产片和一个独立视觉片。各片均为 Playwright 1.58.2 noble、Linux x64、4 核、单 worker，测试全部通过且无重试。

| Quality Gate | 对应 PR | 测试合并 SHA 前缀 | 生产 ID | 视觉 | 最慢生产片 | Playwright 秒 |
|---|---|---|---:|---:|---|---:|
| [#106](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49554113249) | #47 | 0a2fbd57 | 1040 | 2 | 5 | 1577.1 |
| [#107](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49561255765) | #48 | 3f95c233 | 1040 | 2 | 3 | 2045.0 |
| [#112](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49655998706) | #51 | a0b4391e | 1048 | 2 | 3 | 1553.0 |

[逐文件表 1–3](ci-specs-1-3.csv) 和 [逐文件表 4–6](ci-specs-4-6.csv) 按 #112 分片归档。每个文件取其全部测试 duration 毫秒之和，不含文件间间隙。空值表示该版没有此文件。两次早期运行的 450 个文件和 ID 对应关系相同。#112 全部保留，新增 world-transitions 的 8 个 ID，耗时 49.579 秒。报告 ID 仅与报告 ID 比较，发现 ID 另由真实 Playwright 选择验证。

后续通过 GitHub REST 的 runs/{id}/jobs 取得完整时间戳，替换首版的日志估计。下表依次为等待 / 准备 / 作业总秒数。等待从 plan.completed_at 到作业 started_at，准备从 started_at 到 reporter.start，作业总耗时从 started_at 到 completed_at，包含准备和上传，不含等待。整次工作流 32:41 和 39:30 来自任务给出的读数。

| 片 | #106 | #107 | #112 | #107 比 #106 变慢文件数 | 文件用时比中位数 |
|---|---:|---:|---:|---:|---:|
| 1 | 56 / 47.6 / 1439 | 41 / 46.1 / 1425 | 2 / 41.8 / 1191 | 29/69 | 0.992 |
| 2 | 2 / 47.5 / 1537 | 3 / 51.3 / 1578 | 3 / 86.5 / 1416 | 65/80 | 1.024 |
| 3 | 2 / 45.2 / 1452 | 55 / 44.7 / 2096 | 2 / 46.7 / 1604 | 60/60 | 1.473 |
| 4 | 2 / 42.7 / 1283 | 55 / 46.7 / 1279 | 2 / 47.1 / 1432 | 39/93 | 0.998 |
| 5 | 2 / 49.9 / 1635 | 19 / 48.1 / 1492 | 3 / 40.6 / 1503 | 2/77 | 0.908 |
| 6 | 2 / 54.4 / 1353 | 45 / 49.4 / 1488 | 3 / 49.5 / 1337 | 68/71 | 1.104 |

#107 第 3 片等待多 53 秒，准备少 0.5 秒，作业多 644 秒，其中 Playwright 从 1398.1 秒增至 2045.0 秒。第 4 片同样多等 53 秒，作业少 4 秒。

第 3 片从 Xeon 6975P-C 换为 EPYC 7763。测试合计增加 639.864 秒，其中最慢文件 eternal-loadout-keyboard 增加 35.638 秒，只解释 5.6%。第 5 片从 EPYC 9V74 换为 Xeon 6975P-C，77 个文件中 75 个变快。第 4 片同样晚启动，执行却几乎不变。数据支持整片速度波动，无法仅凭 CPU 名称判定因果。#112 第 3 片在 EPYC 9V74 上回落到 1553 秒，可作旁证，清单已变更。

## 拆分优先级

下列均为 tests/e2e 下的 .smoke.spec.ts 文件。这里只提出拆分方案，未改测试身份。

| 文件 | #106 / #107 / #112 秒 | 下一步 |
|---|---|---|
| survival-fishing-feedback | 108.86 / 100.97 / 101.82 | 首选抽出三种写入失败恢复场景，独立约 54 / 51 / 51 秒。触控配置保留在原 describe 内，共用冰洞准备函数。 |
| survival-sleep-and-hearth | 93.67 / 106.05 / 94.40 | 分为夜间土壤和治疗、袭扰与黎明、炉边和床铺检查。按当前声明顺序首 6、接着 3、最后 6 例。 |
| survival-miniature-beacon-raid | 89.17 / 82.13 / 81.58 | 两个边界场景在 #107 分别 41.3 和 40.8 秒。共享搭建函数，分开范围内外的入口，保留 12 秒模拟和预算断言。 |
| myth-survival-loop | 87.47 / 88.54 / 98.24 | 单个水缸灭火与祭坛联动用例占 64.4 / 65.4 / 72.9 秒。先对首次落雷、重启、14 秒推进和重载分别打点。保留同一存档的因果链。 |
| eternal-loadout-keyboard | 57.40 / 93.03 / 70.21 | 按备战和补给焦点各 4 例分组，#107 补给约 50.5 秒。先复测机器波动。 |

Playwright 1.58.2 的 filterForShard 按累计测试数量划定区间，按组首用例落点分配整个组。这里 fullyParallel=false，不能用文件序号取模预测。相邻的新文件可能仍在同一片。拆前拆后都要跑真实 --list --shard=i/6，核查落点、标题映射、总数和视觉隔离。移动文件会改变 ID，勿在本批配对中途拆文件或更新权重。

## 复现和验收

用 Node 22.12+ 和仓库锁定依赖。从仓库根执行以下命令。历史目录须为空，只有 timing JSON。避免上传原始报告或日志。

```sh
for id in 49554113249 49561255765 49655998706; do
  gh run download "$id" -R jiangmingyang78-beep/my-codex-game1 -p 'timing-*-1' -D ".cache/history7/$id"
done
node scripts/ci/balancing/compare-specs.mjs .cache/history7 > .cache/specs.csv
node --test tests/ciPaired.test.js tests/ciTimeline.test.js tests/ciBalancing.test.js tests/browserMatrix.test.js
node scripts/ci/balancing/run-plan.mjs 6 paired
```

本地 21 项测试通过。Node 22.23.5 真实发现清单的原生分片为 178、175、173、175、175、172，候选为 174、186、176、166、174、172。均覆盖 1048，另有独立视觉 2。候选缺失权重文件占 0.67%。以上仅为发现预检。

## 托管实验记录

[手动 #18](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49738163771) 使用 9ede854、paired、6、首次尝试。两臂共用 standalone-game-1（16970649883），候选清单 shard-plan-1（16970929353）。核对 13 份计时 ZIP 的 SHA-256 和全部 ID。两臂各执行 1048 个不同生产 ID，均包含原始 1040，零重试。视觉 2/2 和开发版 Adventure 通过。12 个生产作业起点相差 1 秒。表中单位为 Actions 作业秒。

| 组 | 片 1 到 6 | 最大值 | 总和 | 通过 |
|---|---|---:|---:|---:|
| 原生 | 1453、1982、1395、1261、1514、1285 | 1982 | 8890 | 1047/1048 |
| 候选 | 1407、1418、1459、1299、1411、1292 | 1459 | 8286 | 1048/1048 |

[原生第 2 片](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49738163771/job/153220815329) 的 adventure-ink-outline-idle.smoke.spec.ts 第 109 行超时。失败报告 16972444277 的 trace 显示最后一次 C 与 V 相隔约 26 ms，12 秒轮询后 HUD 仍为 3 · Snuffed Crimson。active 为 4，hidden、transition、idle 均为 0。原生耗时 24.858 秒，候选第 6 片同一 ID 通过，耗时 9.592 秒。建议另行记录 V 事件到模拟消费的帧号与阶段变化，先确认还色再检查描边。不能仅凭 trace 推断输入丢失或 CPU 因果。

9ede854 批次发起 1 对，失败 1 对，合格 **0/10**。保留失败，未重跑，未计为提速证据。[#17](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49706447111) 为 12 片定时运行，单独排除。

## 主线变化

#18 运行中 [#53](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/53) 合入。新 main 97d11cb 与 [Quality Gate #115](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49732600277) 的 PR 头提交 2ca90c1 具有相同 Git 树 4ef0b01c45c20ed45a7849623bcaff0ac6629801。核对 #115 的 7 份计时包，1056 个生产 ID、2 个视觉 ID 均通过，原始 ID 仅保留 **1039/1040**。forest-edge.smoke.spec.ts 第 4 行从首页链接改为直达 /forest-edge.html，旧 ID b54dd2c966e294728e76-0a361a0b37beb3c88136 换成 b54dd2c966e294728e76-c71bfc122a4cdfbaa3c5。直达不能证明首页链接仍可用。

原始门槛未达。非 main 的运行强制回退原生，无法在旧分支继续采集。脚本锁定旧 SHA，拒绝对变化后的 main 发起同批实验。不同 SHA 的报告不得合并统计。

## 执行约束

- 在有 Actions 读写权限的 gh 环境运行 `node scripts/ci/balancing/run-pairs.mjs dispatch`。按顺序调用 main 的 ci-e2e.yml，每次 paired、6 片，完成并校验后才启动下一对。主线变更即停。每对复用该次唯一的 standalone-game-1 产物和一个 shard-plan-1。固定 SHA 的工作流锁定单 worker、零重试和共享 dist ID。
- 只读复核使用 `node scripts/ci/balancing/run-pairs.mjs review RUN_ID ...`，输入完整实验批次，不得剔除失败。脚本只下载计时包，按 REST started_at 与 completed_at 计算每臂最大值、和及独立等待。每次明细和调度账本保存在 .cache/ci-pairs-加完整 SHA 的目录。
- 遇到 pending 标记先核对 Actions，再将该标记替换为对应运行 ID，绝不自动重复触发。失败、取消、重跑、缺片、原生回退、重复 ID、覆盖不符都停止验收。先调查并记录原因，不能删除失败样本凑数。
- 至少 10 个不同 run，每对同 SHA 同产物。两组最大值各取中位数后比较，要求降低至少 10%。两组生产工时总和各取中位数后比较，增幅至多 5%。成功也需另行决策，不自动切换。
- 未调整报告压缩、上传、计时、失败诊断、Push 去重或 Pages。成功上传只按存储成本看待。保留 Pages 串行和打包、部署前两次 main 校验。撤回本分支不影响运行中的任何作业。
