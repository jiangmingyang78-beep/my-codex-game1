# Tool & Changed Files

Codex 修复 `394e2bf` 上的 Linux E2E 分片超时。[详细交接](AI_HANDOFF.md)

- `.github/workflows/ci-e2e.yml`（86 行）
- `src/frontend/tests/adventure-regression.js`（395 行，≥240）
- `adventure-import-focus.smoke.spec.ts`（117 行）、`survival-forage-regrowth.smoke.spec.ts`（97 行）
- `docs/AI_HANDOFF.md`（3195 行，≥240）和 `docs/HANDOFF.md`（27 行）

# Verified Items

- 类型、Biome、依赖边界、数据、卫生、831 项单测、生产构建与三个入口检查通过。
- 19 项 LDtk、平衡摘要、两项开发 Adventure 回归通过。
- 12 片并集等于 811 项完整生产清单，每项分配一次，各片 62–74 项。

# Unverified & Known Risks

- 12 个 Linux 分片的实际耗时、失败重试及 Pages 由推送后的工作流验证。

# Locked Interfaces & Constraints

- 各生产分片单 worker、任务预算 30 分钟，单个失败用例可重试一次。LDtk、平衡数据与开发回归为独立必过任务。
- 开发 Adventure 通过三级营火制作操作进入最终信标验证。

# Next Turn Tasks

1. 核对本次提交的 12 片生产 E2E、开发回归和 Pages 部署结果。
