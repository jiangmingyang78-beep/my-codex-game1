# Tool & Changed Files

Codex 从 `ebab63a` 修复 Windows P95 门禁，整合已验收的 X3 模拟优化。[完整交接](AI_HANDOFF.md)

- `core/ai/atomicAiNodes.ts` 220 行，`shared/monsterCatalog.js` 123 行，`systems/EnemyManager.ts` 211 行。
- `systems/combat/` 的 `bossMoves.ts` 153 行，`ecology.ts` 260 行（≥240），`enemyCrowd.ts` 56 行，`enemyThreats.ts` 130 行，`spawnRules.ts` 161 行。
- `systems/world/` 的 `collision.ts` 124 行，`flowField.ts` 217 行，`worldContext.ts` 251 行（≥240）。

# Verified Items

- 本地 Windows 五次 P95 均过线，范围 0.2741–0.3064 ms，场景摘要 `f363ff99`。
- 对照 `ebab63a` 的 3,600 个未取整模拟状态逐 tick 一致。三条黄金磁带、845 项单测、模拟冒烟、类型、Biome、依赖、数据、卫生、Knip、构建、入口及包体检查通过。

# Unverified & Known Risks

- 托管 Windows 的机器与宿主负载可变。以当前 SHA 的 GitHub 门禁与 Pages 部署状态核对发布。
- 低端实体设备的地形上传仍待独立验证。

# Locked Interfaces & Constraints

- 保留 P95 上限 0.47288 ms、种子 42、3,600 tick、模拟入口与黄金磁带。
- 流场共享基础代价扫描，保留同代价的堆出队顺序。碰撞保持按轴滑动和长位移分步。敌人感知和群体快照保持原扫描顺序。

# Next Turn Tasks

1. 跟进当前 SHA 的托管 Windows 门禁和 Pages 发布记录。
2. 在低端硬件核查 Adventure 分帧烘焙结束后的上传耗时。
