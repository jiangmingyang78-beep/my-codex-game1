# Tool & Changed Files

Codex · 2026-12-15 · 基线 `1e7dcf0`，分支 `fix/ink-stage-altar-e2e`。
- `tests/e2e/ink-stage-cap.smoke.spec.ts` 55 行。按住 C 时每 50 ms 检查同一精确标签是否可见，保留 5 秒期限，另验第四阶禁止升阶。
- `tests/e2e/myth-automation.smoke.spec.ts` 153 行。仅祭坛检查场景在载入前暂停页面时钟，用 32 ms 步长推进真实帧，验证 11.75 秒与 12 秒的工作状态及 F1 光环。
- 未改游戏、配置、存档、断言期限或重试次数。

## Previous CI work

Codex · 2026-12-14 · 验证 PR 与 Pages，修复短暂姿态漏检。基线 `eda5f75`。见 [AI_HANDOFF.md](AI_HANDOFF.md)。
- `.github/workflows/` 的 check.yml 183 行、ci.yml 143 行、ci-pr.yml 58 行、ci-e2e.yml 167 行、opt-stack-gate.yml 125 行、deploy-pages.yml 182 行。
- scripts/plan-browser-matrix.mjs 63 行，tests/browserMatrix.test.js 33 行。
- tests/e2e/ 下 adventure-ink-defeat.smoke.spec.ts 54 行、bundle-automation.smoke.spec.ts 200 行。保留死因、掉落数量和重连断言。
- tests/e2e/adventure-cairncollar-thrush.smoke.spec.ts 152 行，改为同一渲染帧检查和截图。已撤回临时注释。交接见 docs/AI_HANDOFF.md。

# Verified Items

- Pages 49391072186 第 8 片的失败追踪中，水墨断言结束时 DOM 已显示第四阶。祭坛 19 次存档从 3.75 前进到 11.25 秒，尚未达到 12 秒。
- 在独立副本中延迟第四次 C 后的渲染帧约 4.55 秒、限制生存帧率，两项在原版均失败，修复后 3 轮 6/6 通过。拦截第四次 C、冻结祭坛最后一轮生产均按预期失败。
- typecheck、两份用例单独 tsc、check、depcruise、validate:data、check:hygiene、knip、check:tapes 3/3、test 1013/1013、build、check:production 通过。
- 新构建在生产配置下对两个完整文件执行 3 轮，18/18 通过。pnpm test:smoke 8/8 通过。

## Previous checks

- PR #33 首轮依赖图与包体评论已生成，1 个测试失败正确阻断验收。修复后七项本地检查、画眉 4 项及额外 4 次动作验证通过，强制静态反向对照如期失败。
- main 推送 49310341233、手动发布 49320404823 各 26/26 成功。手动发布的 12 个生产分片、视觉、触屏及打包使用同一产物，线上三个入口均返回 200。

- actionlint 1.7.12、typecheck、check、depcruise、validate:data、check:hygiene、test（999/999）、build、check:production、check:tapes（3/3）和 knip 通过。
- 生产清单共 1,038 项，主分支分 12 片，相关 PR 分 6 片。另有 2 项只读视觉快照，6 项独立桌面与触屏测试。此前 Windows Chrome 两片冒烟 7/7 通过。
- 复核真实工作流脚本的成功、失败、跳过、取消、缺少产物、跨运行和过期提交场景，修正 API 管道失败传播。

# Unverified & Known Risks

- 本次为本地 Chromium 147 与 SwiftShader。尚未复验本分支的远端 PR、完整生产分片与 Pages。
- Pages 使用根域托管。非根路径会阻止发布，切换子路径须先适配测试入口。失败重跑依赖同次运行仍有效的产物。

# Locked Interfaces & Constraints

- main 仅 deploy-pages.yml 接收推送。先验收 Linux、Windows、性能、触屏、开发及完整生产和视觉验证，再打包通过检查的相同产物。性能历史也延后写入。
- 保留 105% 成对基准阈值、Windows P95、预算、每片 1 worker、生产零重试、快照基线、全部游戏与存档接口。旧 SHA 不得发布。

# Next Turn Tasks

1. 按修复提交核对 PR 六片与 Accept verified build。
2. 核对真实 schedule 的独立构建、12 片、视觉和开发回归，记录主分支提交。
