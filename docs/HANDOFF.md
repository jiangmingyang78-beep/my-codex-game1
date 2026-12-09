# Tool & Changed Files

Codex 修复 `2940a38` 上的 Windows 和 Linux 墨印快捷键冒烟。[详细交接](AI_HANDOFF.md)

- `inkStatusTrait.ts`（69 行）和 `InkAbilityHud.tsx`（120 行）
- `playwright.config.ts`（88 行）、`headless-hook.smoke.spec.ts`（105 行）和 `ink-hotkeys.smoke.spec.ts`（72 行）
- `docs/AI_HANDOFF.md`（3168 行，≥240）和 `docs/HANDOFF.md`（25 行）

# Verified Items

- 类型、Biome、依赖边界、数据、卫生、831 项单测、生产构建与三个入口检查通过。
- Windows 本机 Chromium 冒烟 6 项通过。生产预览的墨印用例通过。

# Unverified & Known Risks

- Windows、Linux 托管运行器与 Pages 结果由推送后的工作流验证。

# Locked Interfaces & Constraints

- HUD 只读属性 `data-ink-shift-ready` 跟随模拟升阶冷却。冒烟通过真实键盘事件检查 `C/Z/X/V`。
- 墨印用例保留失败截图和操作 Trace，使用 60 秒独立预算。

# Next Turn Tasks

1. 核对本次提交的 Windows、Linux 墨印冒烟与 Pages 部署结果。
