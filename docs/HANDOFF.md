# Tool & Changed Files

Codex · 修复 Windows Chromium 的 Adventure 启动与回放冒烟超时，基线 `2d38766`。

- `src/frontend/vite.config.js` 101 行。
- `tests/e2e/game-bridge.lifecycle.spec.ts` 127 行。
- `tests/e2e/headless-hook.smoke.spec.ts` 77 行。
- `tests/e2e/tape-replay.dev.spec.ts` 42 行。
- `docs/HANDOFF.md` 26 行。

# Verified Items

- 本地 Windows Chrome 运行 `pnpm test:smoke`，8 项全部通过。覆盖 GameBridge 重挂载与销毁、Adventure 输入和 DEV 回放导出、导入及跳转。
- Vite 预热限定在 `E2E_TARGET=smoke`，保留主分支的 bundle analyzer 配置。

# Unverified & Known Risks

- 提交时 GitHub 托管 `windows-2025` 尚待复验。原失败见 [main Windows 日志](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/48846065976/job/150198680113)。

# Locked Interfaces & Constraints

- 保留 Phaser 3.90.0、游戏与存档接口、回放摘要断言及 CI 工作流。

# Next Turn Tasks

1. 检查本修复提交的 Windows `Headless smoke` 和生产检查结果。
