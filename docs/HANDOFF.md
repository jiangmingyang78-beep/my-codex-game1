# Tool & Changed Files

Codex 在 `main` 的 `6e3bf4a` 工作区合入 G4 Hotspot R4 的前端优化。详细变更、取舍、验证结果和历次 X3 记录见 [AI_HANDOFF.md](AI_HANDOFF.md)。

- `scripts/check-golden-tapes.mjs` 14 行。
- `features/forestEdge/view/ForestMap.tsx` 83 行，`forestEdge.css` 208 行。
- `game/GameCanvas.tsx` 52 行，`game/createGame.ts` 200 行，`game/scenes/BootScene.ts` 186 行。
- `game/textures/registerTextures.ts` 252 行（≥240），`staticCanvasTexture.ts` 15 行，`terrainTextures.ts` 225 行，`game/world/EnemyViews.ts` 224 行。
- `render/lighting/SurvivalLightingBridge.ts` 118 行，`SurvivalPostFX.ts` 61 行，`softwareRenderer.ts` 27 行。
- `survival/inputWorldDialogs.js` 271 行（≥240），`save.js` 244 行（≥240），`survivalEntryFrame.js` 96 行，`survivalEntryModeChange.js` 187 行，`survivalTransparency.js` 87 行。
- `tests/e2e/forest-edge.smoke.spec.ts` 163 行，`game-bridge.lifecycle.spec.ts` 124 行，`survival-world-save-failure.smoke.spec.ts` 128 行。
- 更新 [架构复审](ARCHITECTURE_REVIEW.md) 和 [MVP 核对清单](MVP_CHECKLIST.md)。

# Verified Items

- 类型、格式、Biome、数据、卫生、依赖图及预算、Knip、845 项单测、模拟冒烟、构建、生产入口和包体门禁通过。三条黄金磁带哈希一致。
- 20 项 Playwright 用例验证 Forest Edge 移动、传承与读档，Survival 世界切换与 Light2D 回退，Adventure 冷启动、桥生命周期、水墨与便携备份。移动用例使用同一 Windows 机器和 SwiftShader，每版 3 次均通过，测试正文中位数由 14.86 秒降到 12.75 秒。

# Unverified & Known Risks

- 实体移动设备和低端 GPU 的帧率与首次纹理上传尚未实测。

# Locked Interfaces & Constraints

- Forest Edge 地图发送原有会话移动命令。Adventure 地形沿用分帧烘焙，只读纹理和可写画布分别使用 Phaser Texture 与 CanvasTexture。
- Survival 存档仍使用已有编解码器和保存失败保护。软渲染触屏默认轻量光照，桌面默认 Light2D，现有手动渲染覆盖入口继续可用。

# Next Turn Tasks

1. 在实体移动设备比较触屏启动、Survival 世界列表和 LightGrid 帧率。
2. 在低端 GPU 核查 Adventure 分帧烘焙结束后的上传耗时，再评估视口分块方案。
