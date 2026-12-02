# Codex 交接 · 《余烬林》第 12、13 批累计整合

## 1. Tool & Changed Files

- Codex，基线 `4374726`，本轮改动留在工作区。下列源码路径以 `src/frontend/src/` 为根，≥240 行标为 ⚠。二进制标出字节数。
- `assets/adventure/winter-cottage.LICENSE.txt` (127)、`assets/adventure/winter-cottage.png` (3384 B)、`assets/survival/wet-snow-left.ogg` (4832 B)、`assets/survival/wet-snow-LICENSE.md` (12)
- `assets/survival/wet-snow-right.ogg` (4709 B)、`assets/vfx/ice-impact.png` (246 B)、`core/events.ts` (54)、`game/atmosphere/IceImpactLayer.ts` (86)
- `game/atmosphere/StormLightning.ts` (112)、`game/audio/zzfxPresets.ts` (191)、`game/dev/snowGpuTimer.ts` (108)、`game/dev/testHooks.ts` (60)
- `game/feedback/TelegraphDrawing.ts` (279 ⚠)、`game/feedback/TelegraphLayer.ts` (381 ⚠)、`game/scenes/BootScene.ts` (82)、`game/scenes/GameScene.ts` (427 ⚠)
- `game/scenes/GameSceneView.ts` (154)、`game/textures/snowPine.ts` (129)、`game/ui/FeedbackSettings.tsx` (74)、`game/world/EntityViews.ts` (341 ⚠)
- `game/world/HeroArtLayers.ts` (98)、`game/world/Scenery.ts` (170)、`game/world/WinterCottage.ts` (37)
- `survival/audio.js` (172)、`survival/farmTerrainTools.js` (211)、`survival/inputBindings.js` (100)、`survival/inputGameControls.js` (99)
- `survival/particles.js` (250 ⚠)、`survival/rendererFrame.js` (104)、`survival/rendererHero.js` (147)、`survival/rendererPrimitives.js` (115)
- `survival/rendererScreen.js` (77)、`survival/rendererSurvivalActors.js` (167)、`survival/rendererWeatherFx.js` (59)、`survival/rendererWorldScenery.js` (120)
- `survival/survival.css` (1475 ⚠)、`survival/survivalEntryLaunch.js` (129)、`survival/survivalEntryPlayer.js` (210)、`survival/survivalEntryRenderer.js` (135)
- `survival/survivalEntrySession.js` (139)、`systems/combat/riposteElements.ts` (124)、`vfx/particles.js` (370 ⚠)、`vfx/renderDepth.ts` (61)
- `playwright.config.ts` (66)、`src/frontend/survival.html` (170)、`src/frontend/public/assets/tiles/snow.png` (106 B)
- `tests/emberBoons.test.ts` (265 ⚠)、`tests/survivalMiningAudio.test.ts` (57)、`tests/e2e/adventure-save-fixture.ts` (44)、`tests/e2e/batch89-weather.smoke.spec.ts` (157)
- `tests/e2e/snow-night-fixture.ts` (232)、`tests/e2e/snow-night.visual.spec.ts` (139)、`tests/e2e/survival-feedback.visual.spec.ts` (262 ⚠)、`tests/e2e/winter-feedback.visual.spec.ts` (140)
- `tools/map-viewer/previews/quarry-corner/quarry-corner.png` (58403 B)、`tools/map-viewer/previews/quarry-corner/README.md` (8)、`tools/map-viewer/previews/quarry-entrance/quarry-entrance.ldtk` (691 ⚠)、`tools/map-viewer/previews/quarry-entrance/quarry-tiles.png` (987 B)
- `src/frontend/tests/adventure-regression.js` (375 ⚠)、`docs/AI_HANDOFF.md` (79)、`docs/ARCHITECTURE_REVIEW.md` (123)、`docs/MVP_CHECKLIST.md` (183)
- `docs/HANDOFF.md` (44)。

## 2. Verified Items

- typecheck、fix、check、depcruise、预算、单测 378/378、build、生产产物验证与 knip 均通过。依赖 0 错误、38 个基线警告。LDtk 19/19，平衡报告无警告。
- Windows Chromium 冬季开发场景 7/7，生产冒烟 19/19。冰击回收和退出清理通过。种子 42 验证湿雪到裸石的步声和静音，Canvas 三轮压力峰值 137/135/120，均无替换。
- 完整冒险回归 2/2。检查点改走 Import Save，验证了开发存档隔离、同代续玩和备份、采集、夜袭与胜利。
- 仓库基线的雪地图解码像素与合入图一致，156 B 降至 106 B。开发雪夜截帧与粒子记录在 `.cache/ci-playwright/snow-night/`。

## 3. Unverified & Known Risks

- 实机外放音量、实体 GPU 性能和矿洞样片进地图后的可读性尚未验证。托管 CI 和 Pages 发布待远程运行。

## 4. Locked Interfaces & Constraints

- 冰击沿用四帧素材、16 个对象和原锚点。核心发出 `combat.ice_impact`，视图管理动画并在结算和退出时清理。
- 生存步声按碰撞后实走距离每 20 px 采样脚点。减动态独立于抖屏。粒子 `observeSpawn` 和冒险的 `drawParallaxSnow` 为可选参数，保留原默认行为。
- 雪景 GPU 计时和场景测试引用仅供开发。矿洞样片在地图工具目录。保持依赖预算和存档兼容。

## 5. Next Turn Tasks

- 实机试听湿雪与裸石的音量和区分度。
- 若采用矿洞试样，在地图内试铺并检查岩壁和矿石在暖火下的可读性。
