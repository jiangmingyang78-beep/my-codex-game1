# Antigravity 交接 · 第 3 批开源模式二次精简

## 1. 工具与改动

Antigravity 参考 `@pixi/particle-emitter`/`particlesystemsjs` 声明式 JSON + 渲染解耦，以及 `LittleJS` 离屏烘焙 + 数据表外移模式，继续精简第 3 批（基于 `54471af`）。JS 全部已控在 `< 240` 行内（数据 JSON ≥ 240 行标记 ⚠）。

- 数据表：`survivalParticles.json` (439 ⚠)、`survivalTerrain.json` (49)、既有 `survivalSprites.json` (281 ⚠)
- 粒子拆分：`particles.js` (956 → 236)、新增 `particleEmitters.js` (198)、新增 `particleRender.js` (211)
- 地形拆分：`terrainSprites.js` (573 → 219)、新增 `terrainField.js` (160)、新增 `treeSprites.js` (154)
- 精灵保持：`characterSprites.js` (109)、`itemSprites.js` (59)；新增单测 `tests/survivalBatch3.test.js`
- 已确认 `exports/` 目录已清理；`main.js` 与第 1/2/4/5 批模块未改

## 2. 已验证

- `pnpm.cmd fix`：377 文件 0 错误。
- `pnpm.cmd typecheck`：退出码 0。
- `pnpm.cmd test`：312/312 全部通过（含新增 `tests/survivalBatch3.test.js`）。
- `pnpm.cmd build`：`vite build && pnpm copy:env` 退出码 0。

## 3. 待验与风险

- 本轮拆分后尚未重新执行 `pnpm.cmd test:e2e` 与浏览器实际画面/粒子手感核查；工作区仍未 `git commit`。
- `spatialRuntime.test.ts` 中存在对单次流场耗时（~2ms 阈值）的敏感断言，高负载并发时偶发波动。

## 4. 接口与约束

- `particles.js`（`PT`、`lightOf`、`createSurvivalParticles`）与 `terrainSprites.js`（`makeCanvas`、`px`、`plainPixelArt`、`tone`、`createTerrainSprites`）对外导出及返回对象键名/行为 100% 不变。
- `particleRender.js` 与 `particleEmitters.js` 均直接读取 `survivalParticles.json` 的 `types`，禁止反向 import `particles.js` 形成循环依赖。

## 5. 下一轮

- 建议做一次浏览器/E2E 实景核查后执行阶段一成果 `git commit`，再推进阶段二（Adventure 模式 `.ts`/`.tsx` 大文件拆分）。
