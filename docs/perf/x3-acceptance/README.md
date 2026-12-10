# X3 收尾验收原始数据

## 模拟对照

- [24 份完整运行报告](paired-runs.json) 含每次测量的顺序、环境、覆盖、堆、阶段耗时及峰值 tick 序号。
- [逐 tick 压缩原始记录](paired-ticks.ndjson.gz) 包含 24 条 NDJSON，每条有按执行顺序排列的 3,600 个 `orderedTickMs`。使用 gzip 解压即可分析。源文件 SHA-256 见运行报告。
- [配对统计](paired-summary.json) 分别保存各组中位与区间、逐对 X3 减 X1 的差值和方向计数。组中位之差与配对差中位分别计算。

每组在独立 Node 进程执行。奇数组先 X1 后 X3，偶数组反过来。X1 对照用 Git `6e3bf4a` 的 14 个被 X3 修改的模拟模块重建，并补回 X1 已抽出的 `aliveEnemyCount`。两组共用相同基准输入、运行时、阶段计时器和 3,600 tick 预热。全量运行都得到 `f363ff99`。探针以独立的 profiler 跑次记录阶段耗时。

## 地形与纹理上传

- [主采样](terrain-upload-runs.json) 包含三种环境、每种八次 Adventure 首次启动，含其中四次 Eternal 首次启动。
- [Eternal GPU 补采](terrain-upload-eternal-timers.json) 包含每种环境的四次 Eternal Timer Query，以及进入 Eternal 前的 Adventure 启动记录。
- [汇总](terrain-summary.json) 使用主采样的 Adventure 启动与两轮的 Eternal 启动。每个环境和模式各有八次启动，四次用于计时查询，四次用于同步完成测量。
- [Canvas 读回补采](terrain-readback-runs.json) 每个环境三次，在 Adventure Boot 地形注册时单独计时同一 Canvas 的 `getImageData`。测量到该调用返回，保留缓冲尺寸、字节数与同次 GPU 计时。

同一 Windows 主机运行 Chrome 158.0.8127.108。桌面组使用 Intel UHD ANGLE D3D11。低端代理组使用 390×844、DPR 3、Chrome DevTools Protocol 的 4× CPU 降速，分别配 Intel UHD D3D11 和 SwiftShader 软件渲染。真实低端设备待接入。

Vite 生产构建只在单独输出目录加入探针。CPU 分片标记在注册纹理前结束。探针按同一 Canvas 引用匹配 Phaser 的 `texImage2D` 或 `texSubImage2D`。JavaScript 提交耗时和通过 disjoint 检查的 GPU Timer Query 在同一次测量中采集。同步完成另用独立启动，上传前清空队列，执行上传并等待 `gl.finish()` 返回。最后一片与纹理注册的合计另行记录，包含 Canvas 读回和 WebGL 工作。

## 红线核验

验收门槛为 0.47288 ms，命令为 `node --expose-gc scripts/bench-sim.mjs --check --no-profile`。[本地隔离快照的五次原始门禁](snapshot-gate-local.json) 包含退出码和精确报告。托管 `windows-2025` 使用快照 `4d920cfe` 在两个运行器上共执行十次，全部超限。[GitHub Actions 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48385494069)

- 第 1 轮 AMD EPYC 9V74。[原始作业日志](windows-hosted/attempt-1/job-log.txt) · [原始 JSON ZIP](windows-hosted/attempt-1/original-artifact.zip) · [作业元数据](windows-hosted/attempt-1/run-metadata.json)
- 第 2 轮 Intel Xeon Platinum 8573C。[原始作业日志](windows-hosted/attempt-2/job-log.txt) · [原始 JSON ZIP](windows-hosted/attempt-2/original-artifact.zip) · [作业元数据](windows-hosted/attempt-2/run-metadata.json)
- 每个 ZIP 同目录下的 `results/` 含解包的 `runner.json` 和 `x3-win-1.json` 至 `x3-win-5.json`。[核验汇总](windows-hosted/summary.json) · [验收后的远端引用](windows-hosted/remote-refs.txt)

## 托管 Windows 同机配对剖析

每个 `windows-2025` 作业内的所有版本使用同一台 VM、Node v22.23.5、锁定依赖、种子 42 和原有 3,600 tick 预热及计时场景。原 X3 为 `4d920cfe`。重建 X1 时从 `6e3bf4a` 还原 14 个模拟模块，补入拆出的 `aliveEnemyCount`。优化版对照还会从原 X3 还原后续修改的公共模块。每个版本独立启动 Node。首轮两版本反转执行顺序，复验三版本覆盖六种顺序。

单独的运行采集 V8 CPU 调用栈、堆分配采样与阶段计时。每个原始 `*-cpu.json.gz` 和 `*-allocation.json.gz` 都有对应的 `*-bundle.mjs.gz` 可定位行号。`ticks.ndjson.gz` 保存全部按执行顺序排列的逐 tick 时间。正式红线使用既有 `bench-sim.mjs --check --no-profile` 重跑五次。

| 轮次 | 作业日志 | 原始 ZIP | 解包报告 | 作业 |
| --- | --- | --- | --- | --- |
| 优化前 | [日志](windows-paired/before/windows-perf.log) | [ZIP](windows-paired/before/artifact.zip) | [配对 JSON](windows-paired/before/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48387452617/job/148601692464) |
| 优化后 | [日志](windows-paired/after/windows-perf.log) | [ZIP](windows-paired/after/artifact.zip) | [配对 JSON](windows-paired/after/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48388367194/job/148604988230) |
| 托管复测 | [日志](windows-paired/repeat/windows-perf.log) | [ZIP](windows-paired/repeat/artifact.zip) | [配对 JSON](windows-paired/repeat/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48388367194/job/148606645972) |
| EPYC 7763 边界复测 | [日志](windows-paired/final/windows-perf.log) | [ZIP](windows-paired/final/artifact.zip) | [配对 JSON](windows-paired/final/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48389233685/job/148608112294) |
| Xeon 8573C 验收 | [日志](windows-paired/acceptance/windows-perf.log) | [ZIP](windows-paired/acceptance/artifact.zip) | [配对 JSON](windows-paired/acceptance/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48390314115/job/148612024418) |
| EPYC 7763 再验收 | [日志](windows-paired/acceptance-repeat/windows-perf.log) | [ZIP](windows-paired/acceptance-repeat/artifact.zip) | [配对 JSON](windows-paired/acceptance-repeat/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48390314115/job/148614040562) |
| EPYC 9V74 验收 | [日志](windows-paired/latest/windows-perf.log) | [ZIP](windows-paired/latest/artifact.zip) | [配对 JSON](windows-paired/latest/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48391811729/job/148617441903) |
| EPYC 9V45 最终复验 | [日志](windows-paired/latest-repeat/windows-perf.log) | [ZIP](windows-paired/latest-repeat/artifact.zip) | [配对 JSON](windows-paired/latest-repeat/raw/paired-summary.json) | [Windows 作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48391811729/job/148619089978) |

各轮目录中的 `artifact-metadata.json` 保存 GitHub 工件 ID 和 SHA-256。汇总由已校验的 ZIP 生成，并逐项核对作业日志、逐 tick P95/P99、退出码、覆盖摘要和黄金磁带的状态哈希。[配对指标与核验汇总](windows-paired/summary.json) · [远端引用](windows-paired/remote-refs.txt)

低端真机上的地形分片与单次 GPU 上传待测。[先前的软件渲染代理数据](terrain-summary.json)
