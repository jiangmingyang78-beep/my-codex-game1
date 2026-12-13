# Tool & Changed Files

Codex · 同步 #26 Phaser 渲染和纹理优化。上层基线 `053128fb`，源码相对 `src/frontend/src/`。

- `game/atmosphere/SnowFootprintLayer.ts` 164 行。
- `game/atmosphere/TorchlightAtmosphereLayer.ts` 263 行（达到 240 行警戒线）。
- `game/textures/iceFishingArt.ts` 66 行。
- `game/textures/nightVisitorArt.ts` 71 行。
- `game/textures/snowPine.ts` 148 行。
- `game/textures/survivalRockArt.ts` 181 行。
- `game/textures/survivalTreeArt.ts` 204 行。
- `game/textures/terrainNormalMath.mjs` 158 行。
- `game/textures/terrainTextures.ts` 227 行。
- `game/world/CampFires.ts` 86 行。
- `game/world/ElementMarks.ts` 60 行。
- `game/world/ElementSurfaceView.ts` 182 行。
- `game/world/HeroArtLayers.ts` 157 行。
- `game/world/SurvivalEntityViews.ts` 237 行。
- `game/world/cameraRig.ts` 137 行。
- `game/world/heroAnimations.ts` 251 行（达到 240 行警戒线）。
- `tests/nightVisitorPixels.test.ts` 26 行。
- `docs/HANDOFF.md` 41 行。

# Verified Items

- 上层和本层改动仅在交接文档重叠。保留本层原提交 `d2e479ba` 的源文件与测试。
- 原分支记录的验证结果为 三种夜访客在两个方向、两种高度的 12 组绘制指令与重构前一致。

# Unverified & Known Risks

- 同步后由 GitHub 复验 Windows P95、配对性能、生产版 E2E 与截图。

# Locked Interfaces & Constraints

- 保留原有光照管线、冰钓绘图表与美术变体。
- 保留 #31 的输入、寻路和视野修复，沿用 Windows 0.472880 ms 和成对比较 5% 预算。

# Next Turn Tasks

1. 核对本层全部检查后再合入主干，确认对应的 Pages 部署。
2. 核对 #27 相对本层的变更和复验结果。
