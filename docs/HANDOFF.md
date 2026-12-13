# Tool & Changed Files

Codex · 将 #25 同步到主干 `31db627`。源码路径相对于 `src/frontend/src/`，其余相对于仓库根目录。

- `systems/campCircle.ts` 101 行、`systems/combat/bossCombat.ts` 224 行、`systems/combat/bossMoves.ts` 154 行。
- `systems/combat/emberBoons.ts` 114 行、`systems/combat/heroAttack.ts` 197 行、`systems/combat/loot.ts` 272 行（达到 240 行警戒线）。
- `systems/combat/riposteElements.ts` 132 行、`systems/combat/skirtLight.ts` 111 行、`systems/combat/spawnPopulation.ts` 170 行。
- `systems/combat/spawnRules.ts` 171 行、`systems/crafting.ts` 196 行、`systems/eternal/eternalDirector.ts` 215 行。
- `systems/eternal/eternalLoadout.ts` 195 行、`systems/eternal/eternalSpawn.ts` 156 行、`systems/inventory.ts` 187 行。
- `systems/itemEffects.ts` 128 行、`systems/movement.ts` 249 行（达到 240 行警戒线）、`systems/recipeBook.ts` 75 行。
- `systems/survival/campApproach.ts` 165 行、`systems/survival/campCritterWork.ts` 220 行、`systems/survival/campCritters.ts` 180 行。
- `systems/survival/campProjects.ts` 224 行、`systems/survival/campfireEvents.ts` 70 行、`systems/survival/encounterPlacement.ts` 168 行。
- `systems/survival/facilities.ts` 255 行（达到 240 行警戒线）、`systems/survival/iceFishing.ts` 209 行、`systems/survival/landmarks.ts` 151 行。
- `systems/survival/legacySurvivalGen.ts` 216 行、`systems/survival/nightForecast.ts` 151 行、`systems/survival/plantGrowth.ts` 118 行。
- `systems/survival/plantRegistry.ts` 177 行、`systems/survival/survivalClimatePass.ts` 131 行、`systems/survival/survivalNoise.ts` 212 行。
- `systems/survival/weatherSystem.ts` 299 行（达到 240 行警戒线）、`systems/world/adventureArena.ts` 179 行、`systems/world/arenaBarrels.ts` 148 行。
- `systems/world/arenaWfc.ts` 136 行、`systems/world/dawn.ts` 147 行、`systems/world/flowField.ts` 282 行（达到 240 行警戒线）。
- `systems/world/fovShadowcast.ts` 95 行、`systems/world/setPieceStamp.ts` 189 行、`systems/world/worldGen.ts` 322 行（达到 240 行警戒线）。
- `systems/world/worldOverrides.ts` 194 行、`tests/weatherTransition.test.ts` 22 行。
- `docs/HANDOFF.md` 40 行。

# Verified Items

- #31 已 squash 合入主干，Pages 的部署步骤执行成功。
- #31 的生产版 1038 项和两张截图通过。与 #25 逐项核对后，视野缓存和三个测试文件内容相同，寻路差异仅涉及优先队列。

# Unverified & Known Risks

- 合入前需针对同步后的提交复验 GitHub 门禁，Windows P95 预算仍为 0.472880 ms。
- worldGen.ts 沿用主干的 322 行，未增加文件行数。

# Locked Interfaces & Constraints

- 保留按需展开的流场，寻路堆直接读取距离数组作为优先级，保持邻居访问和等优先级处理顺序。
- 保留原始性能场景、九组成对采样的 5% 上限、截图和生产版测试配置。

# Next Turn Tasks

1. 核对本层全部门禁，通过后合入并确认主干复验和 Pages 部署。
2. 在更新后的主干上复验 #26。
