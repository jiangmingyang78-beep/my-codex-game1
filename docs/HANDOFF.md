# Emberwood 优化包增量合并

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，基线 `4e7c310`。归档最接近 `9d553f3`。⚠ 标记 240 行及以上文件。

- 游戏视图　`weatherRenderer.ts` 219，`SurvivalEntityViews.ts` 231。
- Survival　`lighting.js` 241 ⚠，`particles.js` 248 ⚠，`rendererSurvivalActors.js` 195。
- 测试　`survivalActorReuse.test.js` 177，新增 `survivalRenderCaches.test.js` 115。
- 文档　`HANDOFF.md` 28，`ARCHITECTURE_REVIEW.md` 231，`AI_HANDOFF.md` 1694 ⚠，`MVP_CHECKLIST.md` 322 ⚠。

## 2. 已验证

`typecheck`、`fix`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`knip`、生产钩子及包体检查均通过。532 项单测、8 项模拟、23 项生产 Chrome 冒烟通过。

40 帧 Chrome 像素一致性对照中，暖光渐变创建 40 → 4 次。生产冒烟覆盖 Light2D、WebGL 丢失、Canvas、F9、寒潮、营火、地形跨区和重载。复现、筛选理由与测试细节见 [AI 交接](AI_HANDOFF.md)。

## 3. 待验证与风险

本轮测的是局部对象复用和像素等价。实体设备、长局内存与帧率、Firefox 和 WebKit 待验证。保留开工时的三个换行差异、`mods/` 和 `task6-context.md` 至 `task9-context.md`。

## 4. 接口约束

`screenShelter()` 的视图由屏幕渲染同步消费。火焰灯光按元素网格和 `lightRevision` 失效，作物灯光读本帧状态。实体绘制条目以实体作弱键并更新本帧参数。存档继续使用现有格式和读写路径。

## 5. 下一步

在实体设备测量寒夜和多动物营地的渲染帧时间。用 Firefox 和 WebKit 复跑暖光与 Canvas 入口回归。
