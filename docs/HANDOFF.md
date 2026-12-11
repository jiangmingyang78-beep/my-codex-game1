# Tool & Changed Files

Codex · 用独立构建稳定 Windows Chromium 冒烟，基线 `2d38766`。

- `playwright.config.ts` 93 行。
- `src/frontend/vite.smoke.config.js` 15 行。
- `src/frontend/tests/smokeBridge.ts` 4 行。
- `tests/e2e/game-bridge.lifecycle.spec.ts` 120 行。
- `tests/e2e/headless-hook.smoke.spec.ts` 77 行。
- `tests/e2e/tape-replay.dev.spec.ts` 42 行。
- `docs/HANDOFF.md` 30 行。

# Verified Items

- Windows Chrome 冒烟 8/8，覆盖 Adventure 启动、GameBridge、DEV 回放和 Forest Edge。
- 992 项单测通过。类型、格式、依赖、数据、卫生、Knip、生产构建和三入口检查通过。

# Unverified & Known Risks

- 提交时仍待 GitHub 托管 Windows 的 PR 与 push 运行复验。
- 初版在 push 运行逐模块加载时超时。失败 trace 记录 457 与 686 条网络请求，最长约 105 秒。[运行日志](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48851748852/job/150218735187)

# Locked Interfaces & Constraints

- 冒烟构建使用独立输出目录和 DEV 钩子。GameBridge 测试从 manifest 导入与游戏共享的模块。
- 保留生产构建、Phaser 3.90.0、存档、CI 工作流和现有测试断言。

# Next Turn Tasks

1. 核对托管 Windows 的两次冒烟结果。
