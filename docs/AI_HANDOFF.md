# 38 项优化与 Snow/Bow 合入交接

- 任务：按用户要求联网查阅 GitHub 官方实现，筛选并合入优化 161–200 与 Emberwood-Snow-Bow-Source.zip 中适合当前项目的改动。
- 基线提交：`25e772f227b595529da82349f7af6bfdbe1fac84`，加会话开始时已有的 **57 个未提交文件**，主要是上轮 Batch 18–21、交接文档、浏览器测试与性能工具。累计 110 个文件已作为独立提交保存到 `codex/winter-feedback-and-optimizations`；未推送。
- 未提交内容保护：原改动保存在 `.cache/optimization-merge-20261202/preexisting/`；完整合入前副本位于同目录 `baseline/`。不能用单独 checkout 25e772f 代替该 A/B 基线。
- 复现：根目录执行下列门禁、差异检查与浏览器测试；开发浏览器使用独立 Vite 服务，避免 Windows 内置 webServer 清理问题。
- 验收：保留此前冬季功能；模拟状态、事件顺序、碰撞边界、存档与 VFX API 保持；画面对照一致；新弦音经过原静音/解锁链路；所有门禁通过且预算不放宽。

Git 提交名：`feat(game): integrate winter feedback and performance optimizations`。提交范围包含前轮 Batch 18–21、本轮 38 项优化、Snow/Bow、测试及文档，不含 .cache/ 和构建输出。

## 输入与合入决策

- 优化包：`Emberwood-Optimizations-161-200-2026-12-02.zip`；补丁 SHA-256 为 `fd20edcc0b63af867f4876f48c6cfe83f3fd7bdbb26c63c125f20f40bbea2f47`，已核对。包内以 121–160 为基线，完整源码不覆盖本项目。
- 优化 ZIP SHA-256：`221fc8ca1b87fe8b81b19e7cb83b2c5bdf22702fc96b958a01ced2438a6c1d2b`；Snow/Bow ZIP：`2017b14dc8f79645d88a75b88fe33c43e6da099d1029f725974e2a4f85a3914b`。
- 新包：`Emberwood-Snow-Bow-Source.zip`；只比较其相对 Batch 20–21 的差异后迁移。包内交接说明和历史通过数是参考资料，不代替本轮实测。
- 合入 **38/40 项**。178 的旧天气工厂、183 的 makePixelHole 已在本项目移除，不恢复；174 的防火优化放入当前 `systems/world/runTerrain.ts`；199 使用 memo 静态图像子组件，沿用原 URL 缓存，失败或不支持的图标仍在父组件重试。
- 其余优化包括：范围粗筛、有序早退、弹体子步位移复用、固定几何预计算、四相位水纹、256 项结构坐标缓存、单次库存扫描、按需 DOM 更新和输入分流。
- 新包合入活动天气渲染器的雪粒平方距离分流、约 90 ms 弓弦音、发射/碰撞声音顺序测试及林贴图透明度约束。未替换角色法线；不迁移 `@swc/core: set this to true or false` 这条无效依赖配置。
- 无新增运行时依赖、数值或存档字段，不提升 playtest save generation；VFX 公开接口、Phaser 3.90.0、JSON 平衡表与既有冬季反馈保留。

## 联网依据和本地审查

- [Phaser 3.90 GetFirst](https://github.com/phaserjs/phaser/blob/v3.90.0/src/utils/array/GetFirst.js)：有序寻找首个匹配，本轮用于核对箭矢、火盆和研究台等早退行为。
- [Phaser 3.90 CircleToRectangle](https://github.com/phaserjs/phaser/blob/v3.90.0/src/geom/intersects/CircleToRectangle.js)：先轴向判断，再精确计算；本轮保留原距离边界与首次命中次序。
- [React memo](https://react.dev/reference/react/memo) 与 [节点复用](https://react.dev/reference/react/useMemo#memoizing-individual-jsx-nodes)：静态图像子组件与动态冷却分离，不增加全局 JSX Map。
- 所有 40 项的取舍、路径与局部收益详见 `docs/OPTIMIZATION_161_200_REVIEW.md`。架构记录见 `docs/ARCHITECTURE_REVIEW.md`，验收记录见 `docs/MVP_CHECKLIST.md`。

## 新增复核工具与测试

- `tools/profiling/verify-ai-parity.mjs`：调用 `optimization-parity/aiSnapshot.mjs`，对两份真实代码树比较 AI、碰撞、移动、弹体、生成、热源与元素地形快照。
- `tools/profiling/verify-render-parity.mjs`：将三份浏览器夹具装载到候选开发服务，对比当前及基线的 Canvas 像素、有序查询、随机取样、池复用及缓存上限。夹具是 `.js.txt` 测试资源，不作为游戏入口。
- 工具中的临时私有 helper 导出和基线路由只存在于测试工具，不改游戏模块 API；基线地形共享未改动的群系常量，保持其对象身份契约。
- 新增 3 个生产测试文件覆盖 HUD、研究台/设施、永恒配额、图标冷却、触控建造、地图筛选与存档重载；新增弓弦音浏览器测试验证实际 PCM 播放、静音和缓冲复用。

## 复现命令

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm validate:data
pnpm check:hygiene
pnpm test
pnpm build
pnpm knip
pnpm depcruise:budget
pnpm check:production
node tools/profiling/verify-ai-parity.mjs .cache/optimization-merge-20261202/baseline
# 独立终端：开发服务，源码修改完成后启动。
$env:VITE_EXPOSE_TEST_HOOKS = 'true'
pnpm --dir src/frontend exec vite --host 127.0.0.1 --port 4179 --strictPort
# 测试终端
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:E2E_BASE_URL = 'http://127.0.0.1:4179'
node tools/profiling/verify-render-parity.mjs .cache/optimization-merge-20261202/baseline .cache/optimization-merge-20261202/render-parity
$env:E2E_TARGET = 'snow-night'
pnpm exec playwright test
$env:E2E_TARGET = 'development'
pnpm exec playwright test
# 独立终端：生产预览
pnpm --dir src/frontend exec vite preview --host 127.0.0.1 --port 4194 --strictPort
# 测试终端
$env:E2E_TARGET = 'production'
$env:E2E_BASE_URL = 'http://127.0.0.1:4194'
pnpm exec playwright test optimization-hud.smoke.spec.ts optimization-quickbar.smoke.spec.ts optimization-cross-lane.smoke.spec.ts game.smoke.spec.ts crafting-filters.smoke.spec.ts adventure-journal.smoke.spec.ts touch-ergonomics.smoke.spec.ts batch89-weather.smoke.spec.ts
```

## 最小相关源码

平方距离用于确认雪粒处于内外圈，仅过渡圆环计算开方：

```ts
const distanceSq = dx * dx + dy * dy;
if (distanceSq < radiusSq) {
  cover = shelter.strength;
  if (distanceSq > innerRadiusSq)
    cover *= 3 * (1 - Math.sqrt(distanceSq) / shelter.radius);
}
```

子步仍逐次判碰撞，只复用固定的本次位移：

```js
const dx = (shot.vx * sec) / steps;
const dy = (shot.vy * sec) / steps;
for (let j = 0; j < steps; j++) {
  shot.x += dx;
  shot.y += dy;
  // 原碰撞、命中和归还分支保持。
}
```

出箭音使用现有反馈链路；冷却和释放缓冲检查在原位置：

```js
sound(weapon.ranged ? "bowRelease" : "swing");
```

## 检查与结果

- 顺序门禁 typecheck → fix → check → depcruise → validate:data → check:hygiene → test → build 通过；**384/384 单测**通过。Knip、依赖预算与生产入口检查通过，依赖警告维持 **38/38**，卫生基线未修改。
- AI 差异检查 14 条路径、15 组快照集合通过；包括 4,704 组碰撞、720 步英雄移动、125 组弹体、84 组生成。状态、位置、伤害、顺序与事件一致。
- 原生小地图 105 帧、地形 45 帧、天气 550 帧及其余图层全部通过像素对照；原始数据在 `.cache/optimization-merge-20261202/render-parity/`。
- 雪粒距离运算 37,200 → 2,743（约减少 92.6%）；计入固定渐变计算后的 hypot 37,204 → 4、sqrt 0 → 2,743。随机取样 25,384 次、雨滴回调 273 次保持一致。
- 水纹冷生成 sin 4,096 → 2,048；冲击环逐帧三角函数 25,536 → 0（初始化 64 次），尖桩 2,880 → 0（初始化 48 次）；雨滴净减少 6,926 次取整。
- 浏览器：冬季场景 24/24、新弓弦音 1/1、开发 Adventure 2/2 通过；完整 Adventure 覆盖英雄、采集、两区域夜袭、盾牌、印记、存档与通关。
- 生产 HUD/菜单/触控最终完整分组 **27/27** 通过；加冬季 24、弓弦音 1、开发 2，共 **54 个独立浏览器用例**通过，最终报告无跳过、失败或重试。图标 memo 最终代码单独复验 1/1 通过，不重复计数。
- JSON 报告：`.cache/optimization-merge-20261202/{production-final-results,winter-results,bow-results,development-results}.json`；门禁最终日志、AI 与渲染对照日志也在同目录。原始中途失败保留在早期报告中，最终对应组均已重跑通过。
- 36 个数据文件、CI、依赖与卫生配置、原 Adventure checkpoint 回归和 Windows 测试计时余量与合入前副本一致。
- 来源测试已补充设置窗口关闭及焦点恢复等待，并使用当前永恒 HUD 文案。开发服务 HMR 时间戳曾使旧版精确 URL 拦截失效；重启干净服务后冬季 24/24 正常退出，未改动原冬季夹具。

## 尚待验证

- Android 实机、手机扬声器弦音听感、真实振动、硬件 GPU、Firefox/WebKit 与长时游玩。
- 本轮操作次数减少是局部负载结果，不能换算为整体 FPS 或续航提升。来源包单次移动路线也未显示 P95 改善。
- 既有墙旗火把边缘偏淡、原 PR CI 状态仍是独立事项。本次 Git 交付仅保存本地提交，未推送。
