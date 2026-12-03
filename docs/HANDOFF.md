# 第 8 批：地标操作回执

- 添加、换类型、删除、切换目标均告知实际结果；地标数值和存档不变。
- 495 项单测、8 项模拟、Chrome 13/13（含模拟触屏）。待验实体触屏和辅助功能。
- 前序各批详见 [AI_HANDOFF.md](AI_HANDOFF.md)。

---

# 余烬林代码简化交接

## 1. 工具与文件

Codex，基线 `9b9ad15`。按意见汇总先处理掉落、主备存档、地形填充，再处理 01 至 07 章。括号内为当前行数，⚠ 标记达到 240 行的文件。

- `core/` 与 `entities/`　`hud.ts`（172）、`run.ts`（293⚠）、`runSaveSlots.ts`（133）、`adventureSpecialEnemies.ts`（186）。
- `game/feedback/`、`game/scenes/` 与 `game/world/`　`harvestCombo.ts`（18）、`juiceBus.ts`（151）、`presentSceneOutput.ts`（59）、`SurvivalEntityViews.ts`（230）。
- `game/session/`　`RunSession.ts`（233）、`craftView.ts`（94）、`eventFeedback.ts`（275⚠）、`fieldJournal.ts`（90）、`objective.ts`（48）、`outputHandler.ts`（62）、`pressureEventFeedback.ts`（103）。
- `game/ui/`　`GameUi.tsx`（59）、`Overlays.tsx`（84）、`PlayControls.tsx`（77）、`TouchControls.tsx`（108）、`interactionGuidance.ts`（60）、`store.ts`（211）、`touchControls.css`（78）、`touchPreference.ts`（68）、`uiSync.ts`（64）。
- `survival/` 农场与输入　`farmHandActions.js`（218）、`farmPlotClock.js`（33）、`farmPointer.js`（224）、`farmTerrainTools.js`（238）、`survivalEntryFarmTick.js`（109）、`inputBindings.js`（21）、`inputQuickSlots.js`（154）、`survivalEntryLaunch.js`（169）。
- `survival/` 显示与环境　`audio.js`（188）、`campPackUi.js`（175）、`hudQuickbar.js`（216）、`rendererGroundItems.js`（141）、`survivalEntryEnvironment.js`（143）、`survivalEntryImports.js`（193）、`survivalPresentationWiring.d.ts`（165）、`timeAndWeather.js`（202）。
- `survival/` 存档　`save.js`（242⚠）、`saveCodec.js`（254⚠）、`survivalEntrySession.js`（153）。
- `systems/combat/`　`bossCombat.ts`（210）、`enemyAi.ts`（256⚠）、`enemyMovement.ts`（28）、`enemySpawn.ts`（292⚠）、`enemyThreats.ts`（125）、`enemyUpdateContext.ts`（209）、`groundLoot.ts`（21）、`loot.ts`（212）、`projectilePool.ts`（54）、`spawnRules.ts`（130）。
- `systems/world/`　`adventureArena.ts`（160）、`collision.ts`（117）、`interact.ts`（289⚠）、`ldtkAdapter.ts`（192）、`worldGen.ts`（322⚠）、`worldOverrides.ts`（115）、`worldTerrain.ts`（58）、`worldTypes.ts`（105）。
- `systems/` 其他　`crafting.ts`（197）、`eternal/eternalDirector.ts`（188）、`inventory.ts`（175）、`survival/plantSystem.ts`（281⚠）。
- 单测　`adventureGuidance.test.ts`（57）、`bossFsm.test.ts`（285⚠）、`eternalTerminalKill.test.ts`（89）、`saveSlotReuse.test.ts`（115）、`survivalBatch5a.test.js`（222）、`survivalFarmCheckpoint.test.js`（70）、`worldTerrainParity.test.ts`（29）。
- 浏览器　`adventure-menu-keyboard.smoke.spec.ts`（81）、`optimization-quickbar.smoke.spec.ts`（155）、`portable-save.smoke.spec.ts`（382⚠）、`survival-fishing-feedback.smoke.spec.ts`（107）。
- 文档　`AI_HANDOFF.md`（1060⚠）、`ARCHITECTURE_REVIEW.md`（206）、`MVP_CHECKLIST.md`（289⚠）、`HANDOFF.md`（39）。 [详细交接](AI_HANDOFF.md)

## 2. 已验证

- 类型、Biome、Dependency Cruiser、数据、代码卫生、494/494 单测、生产构建、Knip、生产入口和包体门禁通过。
- 25 组永恒补给对照覆盖 RNG、掉落编号及上限。独立地形对照覆盖 23,040 格。同帧农场检查点、制作库存、首领破防和主备档版本优先级均通过专项单测。
- Chrome 生产回归首轮通过 40/43。调整蓝图清单、导入数据和冰钓等待方式后，三个用例逐一通过。覆盖冒险交互、触控、建造、农场、季节、保存、设施和照明。

## 3. 待验证与风险

- 触控使用 Chrome 视口模拟。移动真机、硬件 GPU 的长时间跨区及新旧包体的运行时性能差异待测。

## 4. 接口与约束

- 冒险制作 UI 与命令共用 `craftAvailability`。地面掉落构造由 `spawnLoot` 统一，源规则仍决定概率与随机数。炮弹出池时明确重置可选字段。
- 冒险继续游戏只能直接接管 `loadRun` 返回的自有快照。外部快照继续经 `createRun` 校验，新档和回读共用 `prepareRunPopulation`。
- 既有存档格式、发布迁移、Phaser 3.90.0 和 VFX 公开接口继续使用。蓝图选项由 HUD 渲染，触控卸载时清理输入。

## 5. 下一步

- 用移动真机复核触控切换、农场采收和蓝图放置。用硬件 WebGL 观察长时间跨区时的照明和帧率。
