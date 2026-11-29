# Codex 交接 · CI 冒烟用例稳定性修复

## 1. 工具与改动

- 从 `main` 的 `54471af` 建立 `opt/fix-smoke-regressions`。改动位于 `tests/e2e/browser-fixture.ts`（106 行）、`tests/e2e/portable-save.smoke.spec.ts`（374 行 ⚠）、`tests/e2e/feedback-comfort.smoke.spec.ts`（84 行）、`docs/AI_HANDOFF.md`（655 行 ⚠）和 `docs/HANDOFF.md`（23 行）。
- 原工作区保留 Survival 拆分。PR #2 保持打开。

## 2. 已验证

- `pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm build` 和 309 项单测通过。Windows Chromium 145 生产冒烟 10/10 通过。
- GitHub 的 `main` 同一基线有两项便携存档冒烟失败，另外两项在该次运行通过。详见 `docs/AI_HANDOFF.md` 的比对。

## 3. 待验与风险

- 修复 PR 首次 Ubuntu Chromium 运行中，两项存档并发测试和一项导入测试超出 5 秒 HUD 等待，失败截图均已显示游戏画面。游戏就绪等待调整为 15 秒，远端结果待复核。

## 4. 接口与约束

- Canvas 配置只作用于便携存档 Playwright 套件。保留主备槽和并发写入断言，以及实际伤害与反馈开关断言。

## 5. 下一轮

- 核对独立修复 PR 的健康检查后，再处理 PR #2。
