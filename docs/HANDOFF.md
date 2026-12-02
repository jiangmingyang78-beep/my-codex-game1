# Codex 交接 · 《余烬林》第 14–17 批累计整合

## 1. Tool & Changed Files

- Codex，Git 基线 `6d1c0aa`。两批改动留在工作区。≥240 行标为 ⚠，二进制列字节数。源码路径以 `src/frontend/src/` 为根。
- `assets/adventure/old-mill-lamp-LICENSE.md` (6)、`assets/adventure/old-mill-lamp.png` (744 B)、`assets/survival/ice-fishing-bite.png` (225 B)、`assets/survival/pine-wind-LICENSE.md` (8)
- `assets/survival/pine-wind.ogg` (48248 B)、`entities/EnemyEntity.ts` (107)、`entities/snowWeaselOutline.ts` (53)、`game/atmosphere/blizzardFog.ts` (32)
- `game/atmosphere/SnowFootprintLayer.ts` (162)、`game/atmosphere/weatherRenderer.ts` (202)、`game/audio/survivalWind.ts` (101)、`game/dev/SnowTorchStudy.ts` (83)
- `game/dev/StrikePoseStudy.ts` (69)、`game/feedback/juiceBus.ts` (158)、`game/scenes/BootScene.ts` (84)、`game/scenes/GameScene.ts` (427 ⚠)
- `game/scenes/GameSceneView.ts` (192)、`game/textures/fishingSplash.ts` (47)、`game/textures/registerTextures.ts` (237)、`game/world/EntityViews.ts` (349 ⚠)
- `game/world/OldMillLamp.ts` (22)、`survival/renderer.js` (161)、`survival/rendererWorldScenery.js` (122)、`survival/survivalEntryFrame.js` (77)
- `survival/survivalEntryModeChange.js` (173)、`survival/survivalEntryRenderer.js` (136)、`survival/survivalEntrySession.js` (156)
- `playwright.config.ts` (74)、`tests/e2e/blizzard-fog.visual.spec.ts` (119)、`tests/e2e/snow-night-fixture.ts` (242 ⚠)、`tests/e2e/snow-studies.visual.spec.ts` (264 ⚠)
- `tests/e2e/snow-trails-lamp.visual.spec.ts` (271 ⚠)、`tests/e2e/survival-feedback.visual.spec.ts` (262 ⚠)、`tests/e2e/survival-winter-details.visual.spec.ts` (184)
- 下列试样路径以 `tools/map-viewer/previews/` 为根。
- `fishing-bite/ice-fishing-bite.pixel.json` (176)、`fishing-bite/README.md` (5)、`gwiz-snow-edge/README.md` (5)、`gwiz-snow-edge/snow-grass-32px.png` (4516 B)
- `ice-lance/ice-lance-navy.png` (69309 B)、`ice-lance/ice-lance-white.png` (71008 B)、`ice-lance/LICENSE` (22)、`ice-lance/NOTICE.md` (11)
- `ice-lance/README.md` (9)、`quarry-autotiler/quarry-47.png` (8212 B)、`quarry-autotiler/quarry-template.png` (631 B)、`quarry-autotiler/quarry-turn.png` (22070 B)
- `quarry-autotiler/README.md` (7)
- `tools/profiling/capture-survival.mjs` (205)、`tools/profiling/README.md` (9)、`tools/profiling/survival-annotations.sql` (23)
- `docs/AI_HANDOFF.md` (69)、`docs/ARCHITECTURE_REVIEW.md` (137)、`docs/MVP_CHECKLIST.md` (200)
- `docs/HANDOFF.md` (43)。

## 2. Verified Items

- typecheck、fix、check、depcruise、预算、单测 378/378、build、生产产物和 knip 通过。依赖 0 错误、38 项基线警告。
- Windows Chromium 冬季场景 16/16，生产冒烟 8/8。脚印、路标、描边、冰钓水花和松林风声以浏览器复测。上一批雾过渡与冒险雪夜对照也通过。
- 重新录制生存平静和袭击的两份 Chrome trace，含帧、后处理、天气和粒子发光标记。样本及截图存于 `.cache/batch-16-17-merge/`。

## 3. Unverified & Known Risks

- 实机松林风声辨识度、暗处雪鼬轮廓和连续弹反手感待验证。本机未在 Perfetto 执行附带 SQL。Chrome trace 来自软件渲染。

## 4. Locked Interfaces & Constraints

- 脚印在世界坐标中盖回。路标为静态图片，不改变碰撞或光照。雪鼬轮廓跟随原图，仅在蓄力时显示。
- 冰钓水花订阅原一次性咬钩反馈，维持咬钩窗口、音效和奖励。素材未加载时使用原水粒，换世界时清除。
- 松林风声、三档火光、姿势停顿和采集注入属于开发路径。暴雪远景雾插值仅作用于显示，换世界时重置。沿用当前存档格式。

## 5. Next Turn Tasks

- 实机试听原风与松林风，查看暗处雪鼬提示的辨识度。
- 在 Perfetto 载入本机 trace，按附带 SQL 检查全屏后处理与栅格开销。
