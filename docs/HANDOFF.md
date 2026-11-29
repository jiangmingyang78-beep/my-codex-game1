# Codex 交接 · Survival 模块化入口接入

## 1. 工具与改动

Codex 基于 `5ffc71e` 核对并提交现有 Survival 模块化实现。以下为本次提交的文件和行数，⚠ 标记 240 行及以上。

- `src/frontend/survival.html`（170）。`docs/AI_HANDOFF.md`（815 ⚠）和 `docs/HANDOFF.md`（35）。
- `src/frontend/src/survival/` 入口与界面 `main.js`（2423 ⚠）、`survival.css`（1473 ⚠）、`inputBindings.js`（644 ⚠）、`minimapAndHud.js`（635 ⚠）。
- 渲染与基础设施 `renderer.js`（1672 ⚠）、`lighting.js`（314 ⚠）、`audio.js`（147）、`worldMap.js`（222）、`timeAndWeather.js`（227）、`save.js`（369 ⚠）。
- 玩法 `adventureGear.js`（792 ⚠）、`campActivities.js`（694 ⚠）、`campTechAndCraft.js`（692 ⚠）、`combat.js`（809 ⚠）、`ecologyAndWildlife.js`（705 ⚠）、`farmingAndActions.js`（1301 ⚠）、`raidsAndEncounters.js`（455 ⚠）。
- 目录与像素工具 `contentRegistry.js`（46）、`config.js`（404 ⚠）、`colorAndPixelArt.js`（184）。
- 独立改动 `.github/workflows/check.yml` 仍留在工作区。

## 2. 已验证

- `pnpm.cmd typecheck`、`pnpm.cmd fix`、`pnpm.cmd build` 均通过。Biome 检查 377 个文件，应用 0 项修复。
- `pnpm.cmd test` 通过 312/312。
- 同一游戏源码已通过 Chrome 生产版 `pnpm.cmd test:e2e` 51/51。另用种子 `42` 验证快捷栏、科技树、面包制作、存档刷新恢复以及加速后的昼夜切换。

## 3. 待验与风险

- 待复测原始旧版 Survival 存档、完整夜袭和粒子、天气、树冠的画面对照。
- 生产版 Survival 加载包含 Phaser 的共享包，本地构建约为 7.33 MB，gzip 后约 1.21 MB。
- `spatialRuntime.test.ts` 的流场耗时断言对机器负载敏感。

## 4. 接口与约束

- `survival.html` 保留 Vite 独立入口，同时加载 `survivalEntry.tsx` 和 `survival/main.js`。已有 DOM ID 是输入和 HUD 模块的接入点。
- Survival 保持 `localStorage` 存档格式 8 与发布迁移逻辑。开发档继续使用 `scopedSaveKey` 隔离。
- `particles.js` 的 `PT`、`lightOf` 和 `createSurvivalParticles` 以及 `terrainSprites.js` 的 `makeCanvas`、`px`、`plainPixelArt`、`tone` 和 `createTerrainSprites` 继续作为公共接口。发射器和渲染器直接读取粒子 JSON 配置，避免循环依赖。

## 5. 下一轮

- 用旧存档复测迁移、完整夜袭和相关视觉表现。
- 核查 Survival 初始化路径引入 Phaser 共享包的依赖链。
