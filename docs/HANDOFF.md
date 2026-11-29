# Codex 交接 · Emberwood v5.0.0 发布

## 1. 工具与改动

Codex 以 `dd3938a` 为基线准备 V5.0.0。文件行数达到 240 时标记 ⚠。

- `README.md` (93)
- `package.json` (39)
- `src/frontend/package.json` (94)
- `docs/AI_HANDOFF.md` (636 ⚠)
- `docs/HANDOFF.md` (28)

## 2. 已验证

- `pnpm typecheck`、`pnpm fix`、`pnpm build`、`git diff --check` 和 309 项单测通过。
- Chrome 生产构建验证 Adventure、Eternal、Survival 入口及余烬契约导出、导入、结算和重开。冒险标题和生存页眉都显示 `v5.0.0`。

## 3. 待验与风险

- 五契约全开的长局平衡、真机触屏与 Safari 仍待实测。

## 4. 接口与约束

- Phaser 3.90.0、VFX 公共接口、存档格式和历史迁移沿用当前源码。两个游戏页眉从 `src/frontend/package.json` 读取版本。

## 5. 下一轮

- 复核 GitHub Pages 的 V5 构建，安排五契约长局及真机试玩。
