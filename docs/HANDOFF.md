# Tool & Changed Files

Codex · 2026-12-14 · 统一质量验证与 Pages 发布。基线 `2e3827a`（#28）。见 [AI_HANDOFF.md](AI_HANDOFF.md)。
- `.github/workflows/` 的 check.yml 183 行、ci.yml 143 行、ci-pr.yml 58 行、ci-e2e.yml 167 行、opt-stack-gate.yml 125 行、deploy-pages.yml 182 行。
- scripts/plan-browser-matrix.mjs 63 行，tests/browserMatrix.test.js 33 行。
- tests/e2e/ 下 adventure-ink-defeat.smoke.spec.ts 54 行、bundle-automation.smoke.spec.ts 200 行。保留死因、掉落数量和重连断言。

# Verified Items

- actionlint 1.7.12、typecheck、check、depcruise、validate:data、check:hygiene、test（999/999）、build、check:production、check:tapes（3/3）和 knip 通过。
- 生产清单共 1,038 项，主分支分 12 片，相关 PR 分 6 片。另有 2 项只读视觉快照，6 项独立桌面与触屏测试。此前 Windows Chrome 两片冒烟 7/7 通过。
- 复核真实工作流脚本的成功、失败、跳过、取消、缺少产物、跨运行和过期提交场景，修正 API 管道失败传播。

# Unverified & Known Risks

- 提交前未在 GitHub 验证此版调度。以提交 SHA 对应的 GitHub Actions 结果为准。定时、手动、PR 与合并队列是不同入口。
- Pages 使用根域托管。非根路径会阻止发布，切换子路径须先适配测试入口。失败重跑依赖同次运行仍有效的产物。

# Locked Interfaces & Constraints

- main 仅 deploy-pages.yml 接收推送。先验收 Linux、Windows、性能、触屏、开发及完整生产和视觉验证，再打包通过检查的相同产物。性能历史也延后写入。
- 保留 105% 成对基准阈值、Windows P95、预算、每片 1 worker、生产零重试、快照基线、全部游戏与存档接口。旧 SHA 不得发布。

# Next Turn Tasks

1. 按提交查看 Deploy game to GitHub Pages 的全部任务和部署记录。
2. 首次 PR 时核对变化过滤、体积评论和浏览器分片。
