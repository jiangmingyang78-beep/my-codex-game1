# Codex 交接 · 单文件优化 CI 门禁

## 1. 工具与改动

- `opt/setup-ci` 基于 `54471af`。新增 `.github/workflows/check.yml`（34 行），更新 `docs/AI_HANDOFF.md`（660 行 ⚠）和 `docs/HANDOFF.md`（23 行）。
- Survival 拆分位于原工作区。门禁分支使用独立 worktree。

## 2. 已验证

- 锁定离线安装、`pnpm typecheck`、`pnpm fix`、`pnpm check`、309 项单测和 `pnpm build` 通过。隔离测试确认跨模块类型错误和缺失命名导出都使对应命令退出非零。

## 3. 待验与风险

- 等待 `opt/setup-ci` 推送和目标为 `main` 的 PR 对应的 GitHub Actions 结果。分支保护仍待配置。
- V5 五契约全开的长局平衡、真机触屏与 Safari 仍待实测。

## 4. 接口与约束

- `Typecheck, tests, and build` 是新门禁的稳定检查名。现有 `Game Health Check` 继续提供浏览器回归与 Pages 构建产物。

## 5. 下一轮

- 确认两种触发均通过后，将新检查设为 `main` 的必需检查并启用 PR 保护。
