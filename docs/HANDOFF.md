# 生存源码合并与植物修复交接

**1. 工具与文件**　Codex。当前基线为 `25c957f`，源码包基线为 `d996e16`。括号内为行数，⚠ 标记达到 240 行的文件。

- 项目根目录：生存模式修改建议.md (30)、knip.json (34)
- docs：AI_HANDOFF.md (564⚠)、LDTK_MAP_GUIDE.md (81)、HANDOFF.md (25)
- scripts/data-validation：auxiliary.ts (91)
- src/frontend：survival.html (173)
- src/frontend/src/core：survivalDataValidator.ts (206)
- src/frontend/src/core/schemas：encounterPieces.ts (153)、survival.ts (237)
- src/frontend/src/data：encounters.json (1073⚠)、survivalCampProjects.json (207)、survivalCatalog.json (224)、survivalEcologyArt.json (149)、survivalFrontier.json (66)、survivalRecipes.json (164)、survivalSprites.json (301⚠)、survivalTerrain.json (52)
- src/frontend/src/game/textures：encounterProps.ts (192)
- src/frontend/src/survival：campCrafting.js (236)、campTechPanel.js (146)、config.js (178)、ecologyPlantSeeding.js (190)、ecologyQueries.js (91)、ecologyWildlife.js (236)、encounters.js (152)、farmCareAndFood.js (196)、farmPlacement.js (108)、frontierWildlife.js (67)、inputBindings.js (102)、inputCampPanels.js (86)、rendererTerrain.js (231)、save.js (212)、saveCodec.js (204)、supplyBoard.js (70)、survivalEntryEcology.js (84)、survivalEntryFrame.js (93)、survivalEntryImports.js (200)、survivalEntryLaunch.js (170)、survivalEntryModes.js (154)、survivalEntryPlayer.js (218)、survivalEntryProjects.js (78)、survivalEntryTick.js (223)、survivalRunContext.d.ts (492⚠)、worldMap.js (227)
- src/frontend/src/systems/survival：encounterPlan.ts (286⚠)、frontierEcology.ts (43)、landmarks.ts (135)、plantGrowth.ts (96)、plantSystem.ts (276⚠)、supplyRoutes.ts (58)、survivalBiomes.ts (264⚠)、survivalChunkStream.ts (138)、survivalClimatePass.ts (126)、survivalNoise.ts (161)、survivalPasses.ts (284⚠)、survivalWorldGen.ts (251⚠)
- src/frontend/src/systems/world：setPieceStamp.ts (163)
- tests：encounterPieces.test.ts (243⚠)、frontierEcology.test.ts (67)、supplyRoutes.test.ts (35)、survivalBatch2.test.js (149)、survivalBatch3.test.js (151)、survivalBatch5e.test.js (105)、survivalChunkStream.test.ts (167)、survivalWorldGen.test.ts (388⚠)
- tests/e2e：survival-caravans.smoke.spec.ts (77)、survival-chunk-stream.smoke.spec.ts (75)、survival-encounter-expansion.smoke.spec.ts (74)、survival-field-kitchen.smoke.spec.ts (103)、survival-frontier.smoke.spec.ts (120)

**2. 已验证**　类型、Biome、依赖、JSON 数据、卫生、Knip、生产双入口和包体预算通过。437 项单测通过。Chrome 生产回归通过 26/26，覆盖植物跨块和正式版存档重载。

**3. 未验证**　真机触屏、Firefox/WebKit、长途探索帧时间和人工完整通关。旧存档中已经丢失的植物需要从未受影响的备份恢复。

**4. 接口与约束**　保留 Phaser 3.90.0 和 VFX 公开接口。新区块用 getChunk 即时读取，peekChunk 仅查驻留数据。存档版本保持 v8，新地图使用第 5 代。正式版旧世界按已记录的代数加载。

**5. 下一步**　量化远距离探索帧时间。后续地图与桥梁远征参见[设计建议](../生存模式修改建议.md)。复现、改动和测试详见 [AI_HANDOFF.md](AI_HANDOFF.md)。
