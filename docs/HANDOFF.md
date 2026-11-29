# Codex 交接 · Adventure 首领与快捷栏超时

## 1. 工具与改动

- 从 `54471af` 建立 `opt/fix-adventure-timeouts`。改动为 `src/frontend/tests/adventure-regression.js`（376 行 ⚠）、`tests/e2e/quick-slots-checkpoint.smoke.spec.ts`（66 行）、`docs/AI_HANDOFF.md`（654 行 ⚠）和 `docs/HANDOFF.md`（23 行）。
- PR #2、#3 保持打开。Survival 拆分独立保存在原工作区。

## 2. 已验证

- `pnpm typecheck`、`pnpm fix`、`pnpm build` 和 309 项单测通过。
- 干净 `main` 测试代码在 Windows Chromium 145 上两轮完整冒险回归和三轮短屏快捷栏测试通过。修复版开发回归 2/2、生产快捷栏套件 4/4。

## 3. 待验与风险

- Ubuntu 基线复跑 `46294162393` 与修复 PR 的完整健康检查待复核。

## 4. 接口与约束

- 首领回归只接受本次布置后的实际游戏与 VFX 事件。60 秒总预算限于 `Short Adventure hotbar`，覆盖 `context` 创建阶段。

## 5. 下一轮

- 对照两轮 Ubuntu 的首领和快捷栏结果，再评估三个独立 PR。
