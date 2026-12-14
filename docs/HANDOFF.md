# Tool & Changed Files

Codex · 同步 #28 独立生存模式优化。上层基线 `38c2bcad`，源码相对 `src/frontend/src/`。

- `survival/adventureQuests.js` 213 行。
- `survival/campCritterSite.js` 159 行。
- `survival/campCrittersActivity.js` 208 行。
- `survival/campProjectsPanel.js` 184 行。
- `survival/campTechAndCraft.js` 100 行。
- `survival/colorAndPixelArt.js` 186 行。
- `survival/combat.js` 171 行。
- `survival/combatEnemyAi.js` 214 行。
- `survival/combatInteract.js` 175 行。
- `survival/combatStrikes.js` 281 行（达到 240 行警戒线）。
- `survival/ecologyGroundItems.js` 136 行。
- `survival/ecologyPlantSeeding.js` 221 行。
- `survival/heldKeys.js` 29 行。
- `survival/iceFishingActivity.js` 236 行。
- `survival/inputKeyboard.js` 157 行。
- `survival/inputQuickSlots.js` 167 行。
- `survival/lightingPostFx.js` 209 行。
- `survival/particleEmitters.js` 205 行。
- `survival/rendererPrimitives.js` 275 行（达到 240 行警戒线）。
- `survival/treeSprites.js` 202 行。
- `tests/survivalHeldKeys.test.ts` 37 行。
- `core/simulation.ts` 178 行。
- `tests/campDonationButtons.test.ts` 59 行。
- `tests/e2e/blueprint-hmr.dev.spec.ts` 57 行。
- `tests/e2e/hmr-fixture.ts` 24 行。
- `tests/e2e/stateful-hmr.dev.spec.ts` 249 行（达到 240 行警戒线）。
- `tests/e2e/trait-ui-and-ai.dev.spec.ts` 157 行。
- `tests/traitWorldAndAi.test.ts` 235 行。
- `survival/inputGameControls.js` 208 行、`survival/inputWorldDialogs.js` 273 行（达到 240 行警戒线）。
- `tests/survivalDialogResume.test.ts` 53 行。
- `docs/HANDOFF.md` 58 行。

# Verified Items

- 上层和本层改动仅在交接文档重叠。保留本层原提交 `beea60a2` 的源文件与测试。
- 原分支已记录多指与键盘输入、取消、失焦、外部重置共享按键集通过隔离验证。
- `Emberwood-PR28-HMR-HUD-7files.patch` 已通过 git apply --check，应用后 7 个 Git 对象的哈希前缀均与补丁一致。
- 在 5931e02 上延迟派发 close 可复现数字键失效和窑炉读档 [1,0,0]。修复后延迟场景 2/2、关窗重开单测 2/2、黄金回放 3/3 通过。

# Unverified & Known Risks

- 5931e02 的开发版 HMR 5/5 通过。关窗修复后由 GitHub 复验 Windows P95、配对性能、生产版 E2E 与截图。

# Locked Interfaces & Constraints

- 设置和背包按钮关闭时同步恢复 play，原生 close 兜底，重新打开后忽略上一轮事件。
- 每局复用一个回调，经原型方法调用当前 step，保持 afterTick 和契约结算的原有顺序。
- 保留占辞燃料修正、缺料提示、捐赠回执、存档恢复与世界切换。
- 保留 #31 的输入、寻路和视野修复，沿用 Windows 0.472880 ms 和成对比较 5% 预算。

# Next Turn Tasks

1. 核对本层全部检查后再合入主干，确认对应的 Pages 部署。
2. 核对最终主干的完整 E2E 与截图结果。
