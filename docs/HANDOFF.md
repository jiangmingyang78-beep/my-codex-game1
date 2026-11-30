# Codex 交接 · 风雪视觉层微优化

## 1. 工具与改动
- 基线提交 `e5a4532`；本轮未提交、未推送；保留既有未跟踪导出/CI 文件，不纳入本轮。
- `src/frontend/src/systems/survival/weatherRenderer.ts`（约 150 行）：天气粒子增加稳定横向速度扰动；暴风扰动略强于普通雪。
- 未引入依赖；`createWeatherRenderer` 返回键、天气 JSON 数值、Survival Canvas/RAF、Phaser 3.90.0 主线和 VFX 接口保持。

## 2. 已验证
- `pnpm.cmd typecheck` 通过。
- `pnpm.cmd fix` 通过；Biome 检查 475 个文件，无格式改动。
- `pnpm.cmd build` 通过。
- 风向仍来自 `weather.json` 的 `windX` 与 `weatherSystem.ts` 的 `gustPhase`；遮蔽、粒子上限和雨滴落点未改动。

## 3. 未验证与风险
- 未在物理手机、Firefox/Safari 或低端设备实测。
- 尚未做自然长时间暴风帧时间采样；本轮只验证编译、格式和生产构建。
- 本轮代码和交接文档随本次提交保存，未推送。

## 4. 锁定接口与约束
- `createWeatherRenderer().updateAndDraw(...)` 签名与返回结构不变。
- `drift` 只影响视觉横向速度：普通雪幅度 8%，暴风幅度 16%；不改变天气状态、光照、战斗、农田或存档。
- 游戏内文案保持英文；不把 Phaser 引入 Survival 独立 Canvas；不复制 GitHub 代码或素材。

## 5. 下一轮任务
- 用隔离存档做 `light_snow` / `blizzard` 的真实场景回归并采样帧时间。
- 若性能预算允许，再评估 Kenney 风格 16×16 地形边缘素材的局部替换。
