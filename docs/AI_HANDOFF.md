# 《余烬林》第 12、13 批累计整合

- 任务：将 `Emberwood-Batch-12-13-Source.zip` 的累计改动合入当前项目。ZIP SHA-256 为 `adfe0b67d9e808c8da6ab5e982ef46f34cd3be0afcde34f0bf64d80a13126e05`。
- Git 基线：`43747266b86f3f354c2662ac26ef6b1320d53fc4`。开始时跟踪文件干净。已有的源码归档和 `output/` 未参与整合。
- 未提交改动：相对基线，源码包带来 38 个跟踪代码或资产路径的变更，以及 20 个新路径。另修正完整冒险回归的检查点写入方式，更新两份交接文档，并在原有架构审查与 MVP 清单中补充本轮结果。项目 CI、依赖及存档格式沿用当前基线。

## 复现与验收

| 场景 | 步骤和验收条件 |
| --- | --- |
| 冒险雪夜 | 从 `snow-night` 测试启动固定雪夜，在整数偏移处平移并对照同一帧。营地雪松在月光和角色火把下可辨，角色在小屋背后时发光层与主体同时被遮挡，Ice Ram 的预警方向清楚。 |
| 冒险冰击 | 在冰地触发弹反爆破命中狼。观察四帧冰击，再连续注入 32 次事件。池容量为 16，动画结束和进入结算后可见对象归零，退出场景后销毁图片。 |
| 暴风雪和减动态 | 冒险夜间暴风雪的闪电局限在画面上缘，关闭 Hero flashes 可调暗。生存关闭 Screen shake 后仍显示风雪和敌人预警，Reduced motion 单独减少动态并在重载后保留。 |
| 生存脚步 | 种子 42，从世界像素 (1124, 504) 向东约 80 px，观察每 20 px 的实走步声。依次播放两种湿雪样本及两次石步。静止及静音期间不增加播放次数。 |
| 矿洞和压力测 | 在三个种子的视觉随机状态下各敲开 4 个铜矿，并混入近战。正常压力应无拒绝、无替换，人工爆发应达到容量并复用对象。独立矿洞试样对照暖火和中性光。 |

在仓库根目录运行以下命令。PowerShell 环境变量按需在每组测试前设置。

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm depcruise:budget
pnpm test
pnpm build
pnpm check:production
$env:VITE_EXPOSE_TEST_HOOKS = 'true'
$env:E2E_TARGET = 'snow-night'
pnpm exec playwright test
$env:E2E_TARGET = 'development'
pnpm exec playwright test
$env:VITE_EXPOSE_TEST_HOOKS = 'false'
$env:E2E_TARGET = 'production'
pnpm exec playwright test batch89-weather.smoke.spec.ts batch7-viewport.smoke.spec.ts feedback-comfort.smoke.spec.ts game.smoke.spec.ts survival-crafting-guidance.smoke.spec.ts
```

## 范围与素材

- 累计更新包括暴风雪闪电、小屋和 Ice Ram 预警、矿洞入口试样、减动态设置、雪松、冰击、湿雪脚步、采矿音效、粒子池观测及雪地 PNG 减重。
- 湿雪为 Iwan “qubodup” Gabovitch 的 CC0 录音，裁剪和编码参数见 [湿雪素材许可](../src/frontend/src/assets/survival/wet-snow-LICENSE.md)。小屋署名见 [小屋许可](../src/frontend/src/assets/adventure/winter-cottage.LICENSE.txt)。矿洞构图和裁图出处见 [矿洞试样说明](../tools/map-viewer/previews/quarry-corner/README.md)。
- 冒险使用 Phaser 3.90.0，生存使用既有 Canvas 渲染入口。布局试样保存在地图工具目录。测试用场景引用、降雪播放开关和 GPU 计时仅用于开发。架构边界见 [架构审查](ARCHITECTURE_REVIEW.md)，玩法覆盖见 [MVP 验收清单](MVP_CHECKLIST.md)。

## 相关源码

在 `systems/combat/riposteElements.ts`，冰地弹反命中后发出世界坐标事件。场景把事件交给 `game/atmosphere/IceImpactLayer.ts`，由该层管理帧、深度和池。

```ts
if (hitEnemy(state, sys, enemy, ice.damage, events))
  events.push(makeEvent(EVT.iceImpact, enemy.x, enemy.y));
```

在 `survival/survivalEntryPlayer.js`，步距取移动碰撞处理前后的坐标差。达到阈值时读取落脚地表和融雪状态。`survival/audio.js` 使用原混音及静音线路，录音加载期间使用合成脚步。

```js
if (type === 4) run.sound("frost");
else if (snow) run.sound(side > 0 ? "wetSnowLeft" : "wetSnowRight");
else if (stone) run.sound("stepStone");
else run.sound("grass");
```

`survival/particles.js` 通过可选 `observeSpawn(live, replacedType)` 提供粒子计数。测试仅在开发 HTTP 响应中挂接计数。在冒险侧，`createEffects` 的可选 `drawParallaxSnow` 默认启用，既有调用方式有效。

完整冒险回归先用 `saveRun` 在内存中生成同代检查点，再通过 Import Save 提交。这样测试检查点也经过游戏的存档锁和修订记录。重载后的续玩和备份断言继续使用玩家入口。

## 本地验证

- `pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm depcruise:budget`、`pnpm test`、`pnpm build`、`pnpm check:production`、`pnpm knip` 通过。单测 378/378，依赖为 0 错误和 38 个基线警告，产物包含两个入口且测试 Hook 缺席。Knip 保留一条现有配置提示。
- LDtk 19/19。平衡报告 0 个严重项和 0 个警告。
- Windows Chromium 冬季开发场景 7/7。种子 42 的脚步顺序为右湿雪、左湿雪、石步、石步。两段湿雪录音均解码，静止和静音无追加播放。
- Windows Chromium 生产冒烟 19/19，覆盖冒险启动与重载、生存建档与制作、Eternal 入口、暴风雪和舒适度设置。
- Windows Chromium 完整冒险回归 2/2。原脚本直接写入 localStorage 后重载时读到了旧检查点，经 Import Save 写入后验证了开发存档隔离、同代续玩和备份、采集、夜袭、两个余烬印记和胜利。
- 三轮 Canvas 混合压力峰值为 137、135、120，每轮接纳 525 枚粒子，拒绝和替换均为 0。人工爆发峰值 600，接纳 1300，替换 700。
- 用 PNG 解码器将仓库基线的 16 × 16 雪地底图和合入后的文件按 RGBA 比较，像素相同，大小从 156 B 降至 106 B。合入的冰击图集为 64 × 16、246 B，源包报告相对其未压缩图集减少 145 B。

## 待验证

- 湿雪脚步在实机外放上的响度和区分度尚未试听。矿洞火光为离线试样，墙面重复纹理待实际地图评估。
- GPU 自动验证采用 SwiftShader，独立显卡或移动设备的性能待实测。托管 CI 和 Pages 发布仍待远程运行。
