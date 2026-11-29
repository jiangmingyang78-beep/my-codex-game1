# Codex 交接 · 任务 1–14 与当前 Emberwood

## 1. 工具与改动
Antigravity 紧接 Codex（以 `e630e18` 为共同基线，并行提交 `b6d9db9` 后）清理了工作区过时与重复文件（保留 Codex 在 `adventure-regression.js` 的回归脚本更新）。已删：根目录 7 个 `emberwood-*.zip`、`repomix-output.xml`、`tmp-visual-audit/`（含 `survival-retest-2026-11-27/*.png`）、`lin_tinder_normal.png`、`hero-sprite-masters.zip`、`tools/sprite-workbench.html`。括号为当前行数，⚠ 表示至少 240 行。
- src/frontend/src/core/ — dataSchemas.ts (10), dataTypes.ts (306 ⚠), dataValidator.ts (266 ⚠), events.ts (53), gameData.ts (106), hud.ts (124), meta.ts (263 ⚠), run.ts (271 ⚠), save.ts (389 ⚠), snapshot.ts (151), snapshotReaders.ts (344 ⚠), survivalDataValidator.ts (185), survivalWarnings.ts (54), systems.ts (24), types.ts (208), vfxBridge.ts (84)
- src/frontend/src/core/schemas/ — adventure.ts (305 ⚠), configuration.ts (123), emberBoons.ts (43), survival.ts (224)
- src/frontend/src/data/ — campfireEvents.json (55), difficultyContracts.json (47), emberBoons.json (80), encounters.json (491 ⚠), enemies.json (714 ⚠), iceFishingLoot.json (12), lore.json (61), survivalCampProjects.json (91), survivalCatalog.json (217), survivalRecipes.json (136), tensionDirector.json (24)
- src/frontend/src/entities/ — enemySeeds.ts (306 ⚠)
- src/frontend/src/game/atmosphere/ — PlayerTorchLight.ts (60), TorchlightAtmosphereLayer.ts (313 ⚠)
- src/frontend/src/game/audio/ — sfx.ts (299 ⚠), survivalWind.ts (56), zzfx.ts (89), zzfxPresets.ts (160)
- src/frontend/src/game/feedback/ — CombatFeelController.ts (478 ⚠), TelegraphDrawing.ts (260 ⚠), TelegraphLayer.ts (373 ⚠), juiceBus.ts (157), springTween.ts (250 ⚠)
- src/frontend/src/game/input/ — InputController.ts (95)
- src/frontend/src/game/scenes/ — GameScene.ts (527 ⚠), bindSceneCommands.ts (133)
- src/frontend/src/game/session/ — RunSession.ts (243 ⚠), activeRun.ts (89), eventFeedback.ts (338 ⚠), outputHandler.ts (64), resultView.ts (77)
- src/frontend/src/game/textures/ — encounterProps.ts (74), iceFishingArt.ts (43), nightVisitorArt.ts (54), registerTextures.ts (223), survivalAnimalArt.ts (152), survivalCampProjectArt.ts (95), textureKeys.ts (35)
- src/frontend/src/game/ui/ — BoonSelectOverlay.tsx (79), GameUi.tsx (53), Hud.tsx (246 ⚠), Overlays.tsx (87), PauseMenu.tsx (63), PlayControls.tsx (79), TitleScreen.tsx (358 ⚠), ToastManager.ts (320 ⚠), commands.ts (103), store.ts (209), toastBridge.ts (111), toastCampfire.ts (18)
- src/frontend/src/game/world/ — CampFires.ts (86), Scenery.ts (140), SurvivalEntityViews.ts (235), WorldView.ts (217), cameraRig.ts (101)
- src/frontend/src/systems/ — EnemyManager.ts (554 ⚠), buffs.ts (167), campCircle.ts (99), movement.ts (278 ⚠), runtimeRules.ts (14), survival.ts (264 ⚠), survivalTuning.ts (100)
- src/frontend/src/systems/combat/ — adventureBoonRewards.ts (57), bossCombat.ts (208), bossFsm.ts (192), bossMoves.ts (153), combat.ts (30), difficultyContracts.ts (134), ecology.ts (205), emberBoons.ts (116), enemyAi.ts (282 ⚠), enemySpawn.ts (300 ⚠), heroAttack.ts (176), loot.ts (228), projectilePool.ts (28), riposte.ts (637 ⚠), riposteElements.ts (122), spawnPopulation.ts (154), spawnRules.ts (130), stealthFlank.ts (68), tacticalMovement.ts (157), tensionDirector.ts (97)
- src/frontend/src/systems/survival/ — campApproach.ts (79), campCritterWork.ts (195), campCritters.ts (148), campProjects.ts (195), campfireEvents.ts (66), iceFishing.ts (182), nightForecast.ts (155), plantSystem.ts (357 ⚠), raidSpawn.ts (279 ⚠), weatherRenderer.ts (171), weatherSystem.ts (217)
- src/frontend/src/systems/world/ — adventureArena.ts (155), arenaBarrels.ts (128), arenaWfc.ts (119), elementGrid.ts (348 ⚠), flowField.ts (197), interact.ts (297 ⚠), ldtkAdapter.ts (287 ⚠), regionEffects.ts (158), runElements.ts (199), runLight.ts (158), setPieceStamp.ts (162), torchStance.ts (120), worldContext.ts (308 ⚠), worldGen.ts (322 ⚠), worldTypes.ts (109)
- src/frontend/src/vfx/ — particles.js (340 ⚠)
- src/frontend/ — survival.html (6073 ⚠)
- src/frontend/tests/ — adventure-regression.js (369 ⚠)
- tests/ — arenaBarrels.test.ts (143), arenaWfc.test.ts (164), bossFsm.test.ts (283 ⚠), campCritterWork.test.ts (238), cozySurvival.test.ts (234), difficultyContracts.test.ts (333 ⚠), emberBoons.test.ts (261 ⚠), iceFishing.test.ts (183), ldtkAdapter.test.ts (208), postureDelayedSlash.test.ts (276 ⚠), springTween.test.ts (37), stealthFlank.test.ts (218), survivalFeedback.test.ts (255 ⚠), survivalRaidCritters.test.ts (176), tensionDirector.test.ts (257 ⚠), torchRiposte.test.ts (307 ⚠), zzfx.test.ts (29)
- tests/e2e/ — crafting-filters.smoke.spec.ts (156), difficulty-contracts.smoke.spec.ts (76)
- tools/map-viewer/state/ — ruleConfig.ts (10), validation.ts (119)
- docs/ — AI_HANDOFF.md (598 ⚠), HANDOFF.md (43)

## 2. 已验证
- `pnpm typecheck`、`pnpm fix`、`pnpm build` 和 `git diff --check` 通过。最新工作树 309/309 项单测通过（清理文件后复验 `typecheck`、`fix`、309/309 单测与 `build` 全通过）。
- Chrome 生产版 50 个既有场景及 1 个新增契约场景通过，包含复跑通过的 3 个场景。提交 `b6d9db9` 后从最新构建复验 4 个关键场景，覆盖两种模式启动、便携契约存档与重开、音效音量。
- 开发服存档隔离与完整冒险回归均通过。完整回归覆盖祝福选择、旧存档恢复、采集、入夜、首领范围攻击及点亮信标。

## 3. 待验与风险
- 五契约长局难度及奖励节奏、物理触屏和 Safari 待验。既有流场性能断言对并行负载敏感，单测复跑通过。

## 4. 接口与约束
- 契约计数保留在 `WeakMap<RunState, …>`，序列化使用可选 `difficultyContracts`，兼容现有保存锁、修订记录及备份。旧冒险存档可缺省竞技场种子。
- 保留 Phaser 3.90.0、`localStorage`、VFX 公共接口、`bakeWorldCanvas(world, art, snow)` 与现有发光贴图约定。R2 的细节和验证记录见 [AI_HANDOFF.md](AI_HANDOFF.md)。

## 5. 下一轮
- 进行五契约长局试玩，再用真机复核触屏与 Safari。
