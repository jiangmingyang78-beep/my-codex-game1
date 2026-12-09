# Tool & Changed Files

Codex 把 Forest Edge 采伐与生态原型合并到 `e8c54ab`，在 Emberwood 标题页加入独立远征入口。[完整交接](AI_HANDOFF.md)

- `src/frontend/forest-edge.html`（12 行），`src/frontend/vite.config.js`（74 行）
- `src/frontend/src/data/forestEdge.json`（160 行）
- `features/forestEdge/sim/` 的 `commands.ts`（233 行）、`ecology.ts`（233 行）、`save.ts`（103 行）、`state.ts`（57 行）、`terrain.ts`（107 行）
- `features/forestEdge/view/` 的 `ForestEdge.tsx`（207 行）、`ForestMap.tsx`（65 行）、`session.ts`（209 行）、`useForestControls.ts`（96 行）、`entry.tsx`（5 行）
- `features/forestEdge/view/` 的 `drawGround.ts`（98 行）、`mapDetails.ts`（97 行）、`mapPainter.ts`（132 行）、`mapProps.ts`（168 行）、`pixelArt.ts`（22 行）、`forestEdge.css`（168 行）
- `game/ui/TitleScreen.tsx`（339 行，≥240），`game/ui/TitleModeOptions.tsx`（51 行）
- `tests/forestEdge.test.ts`（179 行），`tests/e2e/forest-edge.smoke.spec.ts`（72 行）
- `playwright.config.ts`（88 行），`scripts/check-production-build.mjs`（18 行）
- `docs/ARCHITECTURE_REVIEW.md`（244 行，≥240），`docs/MVP_CHECKLIST.md`（339 行，≥240），`docs/AI_HANDOFF.md`（2743 行，≥240），`docs/HANDOFF.md`（33 行）

# Verified Items

- 类型、Biome、依赖、数据、卫生、Knip、三个入口构建和 gzip 预算通过。全量单测 742/742，模拟 8/8，黄金回放 3/3。
- 生产 Chrome 林缘冒烟 2/2，覆盖键盘、鼠标、触屏、造篱、夜间存读档、收割、重开和 390 像素宽视口。原 Survival 存档回归 5/5，开发冒烟 6 个用例通过。

# Unverified & Known Risks

- 林缘触屏已在 Chromium 的 390 像素视口模拟。实体手机、其他浏览器和长线资源平衡待验证。

# Locked Interfaces & Constraints

- 保持 Phaser 3.90.0、客户端存档、VFX 公开接口和 Tape v1。
- `forest-edge.html` 使用 `emberwood:forest-edge:v1`。位移目标和待执行伐木命令只在会话内保存。
- 规则层可在 Node 运行，读写浏览器存档和 Phaser 绘制集中在 `view/`。

# Next Turn Tasks

1. 在实体手机上跑一轮三种采伐方案。
2. 试玩连续多日后的食物、补栽和菜地恢复节奏。
