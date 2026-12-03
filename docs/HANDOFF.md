# Emberwood Playable-40 合并交接

## 1. 工具与文件

Codex，基线 `2096c0f`。以当前工作区的完整构建为游戏内容，沿用原包的 Windows 启动文件。

- `src/frontend/src/core/dirtyChunkManager.ts`（101），构造函数参数由 Biome 换行。
- `tools/playable-windows/` 收录 `Play-Emberwood.cmd`（13）、`Serve-Emberwood.cjs`（77）和 `README.md`（7）。
- `docs/AI_HANDOFF.md`（986⚠）、`docs/HANDOFF.md`（29），记录合并范围和实测结果。
- `output/Emberwood-2026-12-02-Playable-40-Merged.zip` 含 58 个文件。 [试玩包](../output/Emberwood-2026-12-02-Playable-40-Merged.zip)

## 2. 已验证

- 类型、Biome、依赖、数据、卫生、489/489 单测、生产构建和包体均通过。首次并行验证时有一项计时断言超限，单独复跑通过。
- 从成品 ZIP 解压后启动，Chrome 无头通过 18/18。用原包建立的 Survival 存档切换到新包后保留了世界种子和玩家位置。 [详细交接](AI_HANDOFF.md)

## 3. 待验证与风险

- 其余原包存档状态、四组收集包的全程经济、大型设施网络和实机触屏仍待长档验收。

## 4. 接口与约束

- 包根目录放置 `Play-Emberwood.cmd`、`Serve-Emberwood.cjs` 和启动说明。`game/` 取自单次完整生产构建。
- 启动地址为 `http://127.0.0.1:4173/`，浏览器继续按同一来源查找本地存档。存档和 VFX 公开接口沿用工作区实现。
- 设施 `job` 标识已预留原料或待取成品。连通缓存由建筑布局重建，拓扑变化调用 `automationCellChanged`。

## 5. 下一步

- 用自然获取的物资完成四组收集包，并验证更大布局下的设施加工与存档恢复。
