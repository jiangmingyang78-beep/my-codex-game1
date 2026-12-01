# Codex 交接 · GitHub CI、E2E 与 Pages 发布

## 1. Tool & Changed Files

- Codex，基线 P2a `920ca39`。以下行数标出 ≥240 的文件。源码路径以 `src/frontend/src/` 为根。
- `.github/PULL_REQUEST_TEMPLATE.md` (28)、`.github/workflows/check.yml` (85)、`.github/workflows/ci-pr.yml` (56)、`.github/workflows/ci-e2e.yml` (69)
- `.github/workflows/deploy-pages.yml` (75)、`.github/workflows/ci.yml` (38)
- `scripts/check-depcruise-budget.mjs` (54)、`scripts/depcruise-budget.json` (3)、`scripts/check-production-build.mjs` (18)、`knip.json` (35)
- `package.json` (38)、`playwright.config.ts` (63)、`src/frontend/vite.config.js` (65)
- `core/dataTypes.ts` (300 ⚠)、`core/gameData.ts` (100)、`core/index.ts` (15)、`core/itemTypes.ts` (91)
- `core/meta.ts` (262 ⚠)、`core/save.ts` (444 ⚠)、`core/snapshot.ts` (155)、`core/types.ts` (209)
- `entities/adventureSpecialEnemies.ts` (200)、`entities/enemySeeds.ts` (306 ⚠)、`game/adventureViewport.ts` (39)、`game/atmosphere/pixelLightMask.ts` (20)
- `game/audio/sfx.ts` (295 ⚠)、`game/dev/devTools.ts` (214)、`game/dev/testHooks.ts` (46)、`game/dev/worldTuningHotReload.ts` (39)
- `game/feedback/combatFeelPresets.ts` (116)、`game/textures/terrainBasePaint.ts` (142)、`game/ui/ToastManager.ts` (317 ⚠)、`game/ui/pixelFont.ts` (35)
- `game/ui/store.ts` (209)、`game/ui/toastBridge.ts` (111)、`game/ui/toastTheme.ts` (256 ⚠)、`game/world/heroAnimations.ts` (239)
- `shared/metaUnlocks.js` (81)、`shared/monsterCatalog.js` (80)、`survival/adventureGear.js` (214)、`survival/campActivities.js` (11)
- `survival/campCrafting.js` (220)、`survival/campCritterSite.js` (145)、`survival/campCrittersActivity.js` (201)、`survival/campTechAndCraft.js` (88)
- `survival/characterSprites.js` (109)、`survival/colorAndPixelArt.js` (184)、`survival/config.js` (180)、`survival/itemSprites.js` (59)
- `survival/lighting.js` (173)、`survival/lightingPostFx.js` (148)、`survival/nightVisitors.js` (160)、`survival/raidsAndEncounters.js` (168)
- `survival/terrainSprites.js` (223)、`systems/EnemyManager.ts` (194)、`systems/campCircle.ts` (99)、`systems/combat/bossFsm.ts` (192)
- `systems/combat/loot.ts` (228)、`systems/combat/riposte.ts` (237)、`systems/combat/tensionDirector.ts` (97)、`systems/eternal/eternalDirector.ts` (196)
- `systems/eternal/eternalHud.ts` (48)、`systems/eternal/eternalLoadout.ts` (177)、`systems/eternal/eternalTypes.ts` (78)、`systems/eternal/eternalWorld.ts` (94)
- `systems/inventory.ts` (163)、`systems/movement.ts` (274 ⚠)、`systems/survival/campCritterWork.ts` (195)、`systems/survival/iceFishing.ts` (182)
- `systems/survival/plantRegistry.ts` (101)、`systems/survival/plantSystem.ts` (356 ⚠)、`systems/survival/survivalPasses.ts` (325 ⚠)、`systems/survival/survivalWorldGen.ts` (227)
- `systems/survivalTuning.ts` (66)、`systems/world/setPieceStamp.ts` (162)、`systems/world/torchStance.ts` (120)、`systems/world/worldLayout.ts` (270 ⚠)
- `vfx/particleSimulation.js` (158)
- 文档 `docs/HANDOFF.md` (49)、`docs/AI_HANDOFF.md` (153)。旧 `.github/workflows/deploy.yml` 由 deploy-pages 替代。

## 2. Verified Items

- typecheck / fix / check / depcruise / depcruise:budget / knip / test / build / check:production 均 exit 0。447 个 Biome 文件，374/374 单测，依赖 0 errors / 38 warnings。
- 预算探针验证拒绝超额、错误、上调基线及畸形报告，接受等于预算和下调。actionlint 通过。
- 内置 Chromium 冒烟 1/1（6.0 秒，含 HTML 和截图）。生产 E2E 分片选中 32/30/30，覆盖 92 项各一次。LDtk 19/19，平衡报告 0 critical / 0 warning。
- Pages 子路径预览验证 Adventure、Survival 种子 42、36 个前缀资源、生产测试 Hook 缺席及控制台无错误。

## 3. Unverified & Known Risks

- 本地验证使用 Windows。GitHub 托管 Ubuntu 上的实际分片、PR 评论、Artifact 和 Pages 发布待首次远程运行确认。
- fork 和 Dependabot PR 仍运行快检，其只读 token 跳过写评论。Windows 自管 Vite 可出现退出等待，最终冒烟用 E2E_BASE_URL 管理服务生命周期。

## 4. Locked Interfaces & Constraints

- 依赖预算上限 38，必须为 0 errors。CI 额外与 Git 基线比较，预算只可下调。
- 保留交接锁定的 EnemyManager 校验、riposte 类型及 VFX preset 公共导出。Knip 仅按符号标记和工具用途豁免。
- Pages 使用 configure-pages 的 base_path，部署等待快检和 E2E 成功并校验仍是 main 最新提交。日常构建 base 默认 /。

## 5. Next Turn Tasks

- 首个 GitHub PR 核对门禁和 Mermaid 评论，首个 main 发布核对三个分片、附件及 GitHub Pages 地址。
