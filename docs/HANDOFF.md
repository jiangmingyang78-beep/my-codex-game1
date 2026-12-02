# Codex 交接 · 优化 161–200 与 Snow/Bow 合入

## 1. Tool & Changed Files
- Tool: Codex。基线 HEAD 25e772f，加已有 57 个未提交的 Batch 18–21 文件；原工作区改动全部保留。
- Git：累计 110 个文件已提交到 `codex/winter-feedback-and-optimizations`；提交名 `feat(game): integrate winter feedback and performance optimizations`，未推送。
- 本轮选择 38/40 项，另接入活动天气雪粒优化和弓弦音。下列 core/game/survival/systems 前缀在 src/frontend/src/。
- core/：`hud.ts` (140)、`survivalWarnings.ts` (52)。
- game/atmosphere/ 与 audio/：`atmosphere/weatherRenderer.ts` (203)、`audio/zzfxPresets.ts` (201)。
- game/session/：`craftView.ts` (144)、`fieldJournal.ts` (90)、`objective.ts` (37)。
- game/textures/ 与 ui/：`textures/survivalCampProjectArt.ts` (99)、`textures/survivalRainArt.ts` (81)、`ui/EquipmentRingRail.tsx` (191)。
- survival/ 渲染：`rendererTerrain.js` (217)、`rendererWeatherFx.js` (65)、`rendererStructures.js` (116)、`terrainSprites.js` (245, WARNING ≥240L)、`treeSprites.js` (156)。
- survival/ 画面：`terrainField.js` (161)、`particleRender.js` (214)、`lightingPostFx.js` (154)、`minimapTerrain.js` (176)。
- survival/ 战斗：`combat.js` (148)、`combatEnemyAi.js` (185)、`combatInteract.js` (170)、`combatStrikes.js` (220)、`combatThreats.js` (189)、`raidDefense.js` (168)。
- survival/ HUD：`hudQuickbar.js` (194)、`survivalStatusHud.js` (82)、`campProjectsPanel.js` (170)、`campTechPanel.js` (142)。
- survival/ 接线/输入：`inputKeyboard.js` (133)、`inputPointer.js` (119)、`survivalEntryMovement.js` (105)、`survivalEntryPlayer.js` (213)、`survivalEntryTick.js` (189)、`audio.js` (176)。
- systems/：`combat/heroAttack.ts` (177)、`eternal/eternalLoadout.ts` (178)、`movement.ts` (274, WARNING ≥240L)、`survival/raidSpawn.ts` (288, WARNING ≥240L)、`world/arenaBarrels.ts` (139)、`world/runTerrain.ts` (80)。
- 配置/测试：`playwright.config.ts` (80)、`tests/heroSheets.test.ts` (54)、`tests/survivalBatch4c.test.js` (244, WARNING ≥240L)。
- tests/e2e/：`optimization-hud.smoke.spec.ts` (175)、`optimization-quickbar.smoke.spec.ts` (129)、`optimization-cross-lane.smoke.spec.ts` (98)、`snow-bow.visual.spec.ts` (56)。
- tools/profiling/：`verify-ai-parity.mjs` (27)、`verify-render-parity.mjs` (81)、`OPTIMIZATION-PARITY.md` (43)。
- tools/profiling/optimization-parity/：`aiSnapshot.mjs` (296, WARNING ≥240L)、`native.js.txt` (167)、`fx.js.txt` (74)、`more.js.txt` (221)。
- docs/：`AI_HANDOFF.md` (117)、`ARCHITECTURE_REVIEW.md` (155)、`MVP_CHECKLIST.md` (224)、`OPTIMIZATION_161_200_REVIEW.md` (73)。
- 本文件 docs/HANDOFF.md (45 行)。

## 2. Verified Items
- typecheck → fix → check → depcruise → validate:data → check:hygiene → test → build 全过；384/384 单测。
- Knip、生产入口与依赖预算通过；0 错误、38/38 旧警告；卫生基线、36 个数据文件与依赖配置均未改。
- AI 14 条路径快照一致；原生 Canvas 小地图、地形、550 帧天气及其余图层像素/随机数/回调一致。
- 当前生产 27/27、冬季 24/24、弓弦音 1/1、开发 Adventure 2/2：54 个独立浏览器用例通过，无跳过或重试。
- 雪粒距离运算 37,200 → 2,743；水纹 sin 减半；冲击环/尖桩三角函数移至初始化；不等同整体 FPS 提升。

## 3. Unverified & Known Risks
- 真机 GPU、Android 振动、扬声器/耳机弦音听感、Firefox/WebKit 与长时游玩未验证；旧墙旗低光问题仍在。
- 开发服务 HMR 会给入口加 ?t 参数，旧精确 URL 测试拦截可能失效；源码稳定后重启独立服务再复跑。
- 既有 PR CI 状态独立于本地验收。Knip 仍有旧 run-ldtk-test.mjs 冗余 entry 提示，不影响退出码。

## 4. Locked Interfaces & Constraints
- Phaser 3.90.0、VFX API、JSON 平衡、存档格式与 playtest generation 保持；此前雪夜反馈/缓存/振动全部保留。
- 跳过 178 的旧天气工厂和 183 的 makePixelHole，禁止复活已移除接口；174 属于当前 runTerrain.ts。
- 缓存上限：水纹四相位约 1KiB，结构坐标最多256项；不缓存动态门/邻接。图标仅 memo 成功图片，回退仍重试。
- 差异工具临时暴露私有 normalizeMove，只存在于 Vite 测试变换；群系共享前先验证文件一致，不改产品导出。
- A/B 基线必须含原 57 个工作区变更；本轮副本在 .cache/optimization-merge-20261202/baseline，复跑见工具说明。

## 5. Next Turn Tasks
- Android 真机比较雪粒负载、弓弦音和末镐振动；桌面操作计数不能替代设备帧率。
- 按 docs/OPTIMIZATION_161_200_REVIEW.md 与 AI_HANDOFF.md 复核本轮改动，后续发布或 CI 工作另行处理。
