# Codex 交接 · Batch 7 合并与确定性雪地变体

## 1. Tool & Changed Files

- Codex；基线 `91210b1`；用户选择合并 ZIP + 本地改动后提交，不推送。`src/` = `src/frontend/src/`，`public/` = `src/frontend/public/`；PNG 列字节数。
- `docs/AI_HANDOFF.md` (1397 行 ⚠≥240)；`docs/ARCHITECTURE_REVIEW.md` (115 行)；`docs/HANDOFF.md` (54 行)
- `docs/MVP_CHECKLIST.md` (171 行)；`docs/art/terrain-masters/frozen-soil.png` (178 B)；`docs/art/terrain-masters/snow.png` (156 B)
- `docs/art/terrain-masters/tiles.json` (47 行)；`public/assets/CREDITS.txt` (12 行)；`public/assets/tiles/snow.png` (156 B)
- `src/assets/survival/quarry-veins.png` (612 B)；`src/core/run.ts` (272 行 ⚠≥240)；`src/core/schemas/encounterPieces.ts` (143 行)
- `src/core/snapshot.ts` (155 行)；`src/core/types.ts` (209 行)；`src/data/encounterLevels.json` (82 行)
- `src/data/encounters.json` (491 行 ⚠≥240)；`src/data/survivalQuarryArt.json` (41 行)；`src/data/survivalRockArt.json` (89 行)
- `src/data/trailTransitionArt.json` (32 行)；`src/game/adventureViewport.ts` (39 行)；`src/game/atmosphere/CombatMotionVfxLayer.ts` (471 行 ⚠≥240)
- `src/game/atmosphere/TorchStancePulse.ts` (57 行)；`src/game/atmosphere/atmospherePresets.ts` (48 行)；`src/game/createGame.ts` (89 行)
- `src/game/renderDepth.ts` (59 行)；`src/game/scenes/BootScene.ts` (79 行)；`src/game/scenes/GameScene.ts` (423 行 ⚠≥240)
- `src/game/scenes/GameSceneView.ts` (136 行)；`src/game/scenes/ToastScene.ts` (110 行)；`src/game/textures/assets/ice-chest-closed.png` (179 B)
- `src/game/textures/assets/ice-chest-open.png` (188 B)；`src/game/textures/encounterProps.ts` (95 行)；`src/game/textures/snowVariantTextures.ts` (44 行)
- `src/game/textures/snowVariants.ts` (36 行)；`src/game/textures/survivalRockArt.ts` (138 行)；`src/game/textures/terrainTextures.ts` (181 行)
- `src/game/textures/trailTransitionArt.ts` (28 行)；`src/game/textures/worldTexture.ts` (262 行 ⚠≥240)；`src/game/ui/uiSync.ts` (58 行)
- `src/game/world/ElementSurfaceView.ts` (180 行)；`src/game/world/Scenery.ts` (152 行)；`src/game/world/TrailSnowView.ts` (90 行)
- `src/game/world/WorldView.ts` (217 行)；`src/game/world/cameraRig.ts` (106 行)；`src/survival/ecologyAndWildlife.js` (83 行)
- `src/survival/ecologyContent.js` (107 行)；`src/survival/main.js` (57 行)；`src/survival/particles.js` (246 行 ⚠≥240)
- `src/survival/rendererScreen.js` (76 行)；`src/survival/rendererTerrain.js` (172 行)；`src/survival/survivalEntryEcology.js` (78 行)
- `src/survival/survivalEntryFrame.js` (63 行)；`src/survival/survivalEntryState.js` (130 行)；`src/survival/survivalEntryWorld.js` (141 行)
- `src/survival/terrainSprites.js` (223 行)；`src/systems/survival/ambientBudget.ts` (39 行)；`src/systems/survival/weatherRenderer.ts` (194 行)
- `src/systems/world/runElements.ts` (209 行)；`src/vfx/particleCanvas.js` (181 行)；`src/vfx/particlePresets.js` (122 行)
- `src/vfx/particleSimulation.js` (157 行)；`src/vfx/particles.js` (366 行 ⚠≥240)；`tests/e2e/batch7-viewport.smoke.spec.ts` (100 行)
- `tests/renderDepth.test.ts` (85 行)；`tests/snowAndAmbientQuality.test.ts` (57 行)；`tests/snowVariants.test.ts` (70 行)
- `tests/spatialRuntime.test.ts` (348 行 ⚠≥240)；`tools/terrain-art/README.md` (87 行)；`tools/terrain-art/export.mjs` (43 行)
- `tools/terrain-art/verify.mjs` (196 行)；`tools/terrain-art/verifyBatch7.mjs` (123 行)；`tools/terrain-art/verifyVariants.mjs` (87 行)

## 2. Verified Items

- 最终 typecheck/fix/build/check 与单测 370/370 通过；Biome 484 文件无修改；正常仓库行尾下 diff --check 通过。
- 重建后 Chrome 生产 smoke 25/25：Adventure 引导/触屏、缩放/居中/小屏/DPR、标题/Eternal 恢复、Eternal HUD/键盘、Survival 创建/补给存档、诊断。
- 雪地四渲染路径、12 张昼夜截图、7327 块选择及重载、各 5207 Canvas/关闭法线裁切通过；master/public/dist PNG hash 一致。
- 普通/减少动态探针通过薄雪 alpha、火把提示生命周期、高光 1/0 次、旧横斩兼容、真实雪层像素、远近组 RNG/模拟不变及矿脉/宝箱图片。

## 3. Unverified & Known Risks

- seed 52 采矿、宝箱奖励/开盖重载、实际 F/G 和命中停顿/弹反未重做玩法测试；方法探针不能替代这些验收。
- 非完整浏览器套件；物理手机、Firefox/Safari、长局暴雪/低端 GPU、toast 窄屏重叠、冰岸接缝待验；冻土未接入。
- 四个无关未跟踪 CI/Markdown/ZIP 保留且不提交；详细测试边界、源码摘录和历史见 AI_HANDOFF。

## 4. Locked Interfaces & Constraints

- Phaser 3.90.0、客户端/localStorage、JSON 数据与 VFX 既有方法保留；`syncHeroSlash(state,sys)` 兼容，新增事件式 `triggerHeroSlash`；无新增 WeakMap。
- `snowVariantAt(x,y,seed=0)` 无状态；原 snow 16×16，新增四帧 atlas 64×16，indices 48–51；不消耗玩法 RNG。
- `trailSnow` 可选旧档默认 0、夹紧 0..1，Eternal 不累计；版本不变。400×225 仅 Adventure，dispose 还原缩放；减少动态保留原无 ambient 策略。
- 新阵风叠加原 drift/遮蔽；预算只减少氛围/雪/雾；DawnLike CC BY 4.0 署名必须随资源保留。

## 5. Next Turn Tasks

- 以 seed 52 手工复测矿区、宝箱奖励/重载、火把姿态输入与实际横斩/弹反命中停顿。
- 在手机/其他浏览器验证窄屏提示与 toast、雪地/冰岸和长局帧时间；不要把冻土复用成焦土。
