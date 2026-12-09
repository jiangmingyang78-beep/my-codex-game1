# Tool & Changed Files

Codex 将第 41–60 批合并到 `3a9a6fe` 的工作树。完整的源码与测试行数见 [详细交接](AI_HANDOFF.md)。

- `core/hud.ts`（207 行），`core/ecs/hudTraits.ts`（115 行）
- `features/ink/sim/inkGridBake.ts`（245 行，≥240），`inkStatusTrait.ts`（66 行），`inkStageRequest.ts`（17 行）
- `features/ink/view/ui/InkAbilityHud.tsx`（119 行），`game/ui/uiSync.ts`（61 行）
- `systems/eternal/eternalHud.ts`（64 行），`survival/survivalWorldDetails.js`（237 行），`vfx/enemyTextures.js`（245 行，≥240）
- `docs/ARCHITECTURE_REVIEW.md`（250 行，≥240），`docs/MVP_CHECKLIST.md`（347 行，≥240），`docs/AI_HANDOFF.md`（3089 行，≥240），`docs/HANDOFF.md`（29 行）

# Verified Items

- 归档 42 项校验和与合并树散列匹配。14 处冲突已处理，保留 A5、Forest Edge 和 Windows CI。
- 类型、Biome、依赖、数据、卫生、Knip、生产构建、三个入口和 gzip 预算通过。单测 831/831，模拟 8/8，黄金回放 3/3。
- Windows 生产 Chromium 串行通过 45 项定向用例（含修正后复测），开发冒烟 6/6。

# Unverified & Known Risks

- 完整 Playwright 和实体手机需要进一步验收。并行首跑的冰蠕虫超时已在串行复测中通过。

# Locked Interfaces & Constraints

- 保持 Phaser 3.90.0、客户端存档、Tape v1、VFX 公开接口和现有 Windows 门禁。
- 水墨读数、攻速与冲刺状态继续通过现有 HUD Traits 投影。F1 的地形抗性使用模拟层的属性。

# Next Turn Tasks

1. 分批执行归档其余的浏览器用例。
2. 在实体手机验收小屏印域与暂停控制页。
