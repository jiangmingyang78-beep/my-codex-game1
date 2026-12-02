# 优化 161–200 与 Snow/Bow 合入审查

基线为 25e772f 加当前未提交的 Batch 18–21。只迁移候选补丁中的明确差异，不覆盖完整源码快照。附件中的操作说明作为参考资料，本轮动作由用户的合入请求授权。

## 联网核对与取舍

- [Phaser 3.90 GetFirst](https://github.com/phaserjs/phaser/blob/v3.90.0/src/utils/array/GetFirst.js)：官方实现按原数组顺序返回第一个匹配对象。本轮借鉴有序早退，未复制实现或引入引擎依赖到模拟层。
- [Phaser 3.90 CircleToRectangle](https://github.com/phaserjs/phaser/blob/v3.90.0/src/geom/intersects/CircleToRectangle.js)：先检查轴向范围，再计算角区距离。本轮据此核对碰撞、生成与热源筛选，严格边界仍由原距离公式决定。
- [React memo](https://react.dev/reference/react/memo) 与 [JSX 节点复用](https://react.dev/reference/react/useMemo#memoizing-individual-jsx-nodes)：将静态图像拆为 memo 子组件。当前 getEquipmentIconUrl 已缓存成功 URL，所以不增加全局 JSX Map；null 回退仍每次重试，动态冷却、提示和焦点仍归父组件。
- 不升级 Phaser、React 或依赖。新包 pnpm-workspace.yaml 中的 `@swc/core: set this to true or false` 无效配置不迁移；角色软法线只作为附件试稿保留，运行贴图不替换。

## 逐项决策

| ID | 当前模块（src/frontend/src/ 下） | 决策与边界 |
| --- | --- | --- |
| 161 | survival/combatEnemyAi.js | 合入：无尖桩且非袭击者跳过营地距离 |
| 162 | survival/survivalEntryMovement.js | 合入：碰撞角坐标复用；保持四角顺序 |
| 163 | systems/movement.ts | 合入：零向量跳过归一化长度 |
| 164 | survival/survivalEntryPlayer.js | 合入：键盘对角长度预计算；保留模拟输入路径 |
| 165 | survival/combatThreats.js | 合入：弹体子步位移复用，碰撞逐步执行 |
| 166 | survival/combatStrikes.js | 合入：按原顺序寻找首个箭矢命中对象 |
| 167 | systems/survival/raidSpawn.ts | 合入：袭击生成先轴向排除，再保留原距离边界 |
| 168 | survival/combatInteract.js | 合入：远处交互候选先做轴向排除 |
| 169 | survival/combat.js | 合入：视线端点读取一次，采样顺序保持 |
| 170 | survival/raidDefense.js | 合入：邻格火盆有序早退 |
| 171 | systems/combat/heroAttack.ts | 合入：无效果物品跳过库存读取 |
| 172 | survival/survivalEntryTick.js | 合入：热源先轴向排除，边缘仍精确计算 |
| 173 | systems/world/arenaBarrels.ts | 合入：跳过已开油桶，爆炸距离先粗筛 |
| 174 | systems/world/runTerrain.ts | 合入：迁移到现有 runTerrain.ts 的防火规则中 |
| 175 | survival/minimapTerrain.js | 合入：固定色小地图格跳过群系查询 |
| 176 | survival/rendererTerrain.js | 合入：树影邻格短路；保留左、右、上、下顺序 |
| 177 | survival/rendererWeatherFx.js | 合入：32 个冲击环方向一次初始化 |
| 178 | systems/survival/weatherRenderer.ts | 跳过：当前同名 systems 模块只保留 snowGust，旧工厂已移除 |
| 179 | survival/particleRender.js | 合入：按粒子类型直接确定光晕半径 |
| 180 | survival/terrainSprites.js | 合入：四相位水纹缓存最多 1 KiB |
| 181 | survival/terrainField.js | 合入：树冠弹簧共享步长、行偏移 |
| 182 | survival/treeSprites.js | 合入：树冠生成共享行级计算 |
| 183 | game/atmosphere/pixelLightMask.ts | 跳过：makePixelHole 已由当前光照格遮罩替换，不复活旧代码 |
| 184 | game/textures/survivalRainArt.ts | 合入：雨滴落点预存裁剪原点 |
| 185 | game/textures/survivalCampProjectArt.ts | 合入：24 个尖桩方向预计算 |
| 186 | survival/lightingPostFx.js | 合入：复用阴影颜色字符串，仍写 Canvas 状态 |
| 187 | survival/rendererStructures.js | 合入：最多缓存 256 个静态结构坐标，不缓存门状态 |
| 188 | survival/hudQuickbar.js | 合入：建造预览只查询材料存在性，完整菜单顺序保留 |
| 189 | core/hud.ts | 合入：先筛选可见快捷槽再生成视图 |
| 190 | core/survivalWarnings.ts | 合入：单次效果遍历保留补给安全限制 |
| 191 | game/session/objective.ts | 合入：复用印记数量、按需生成缺料文本 |
| 192 | game/session/craftView.ts | 合入：稳定排序并共享营火等级上限 |
| 193 | game/session/fieldJournal.ts | 合入：一次目录遍历按原顺序分组库存 |
| 194 | survival/survivalStatusHud.js | 合入：生态区/科技数变化时更新相应 DOM |
| 195 | survival/campTechPanel.js | 合入：自有建筑按原顺序早退查询研究台 |
| 196 | survival/campProjectsPanel.js | 合入：设施面板共享状态，按需计算前置和贡献 |
| 197 | survival/inputPointer.js | 合入：有效悬停或按压才读取坐标 |
| 198 | survival/inputKeyboard.js | 合入：提前分流键盘事件，复用键集 |
| 199 | game/ui/EquipmentRingRail.tsx | 合入：memo 静态图像子组件；沿用既有 URL 缓存并重试回退 |
| 200 | systems/eternal/eternalLoadout.ts | 合入：一次目录遍历汇总武器/防具配额 |

合入 38/40 项；178、183 依赖已移除的旧渲染接口，未引入无效代码。174 按当前模块所有权适配，199 采用组件生命周期内的 memo。

## Snow/Bow

- 当前 game/atmosphere/weatherRenderer.ts 中，雪粒遮蔽按内圈、过渡圆环、外圈分流，仅圆环内求平方根；保留阵风、粒子预算、雨滴回调与渐变雾。
- 弓箭成功发射使用 bowRelease，通过现有 ZzFX、音量与静音链路；近战、冷却、碰撞、盾牌和普通命中仍沿原反馈顺序。补充林的透明度约束。

## 本轮实测

- 14 条 AI 路径、15 组快照集合全部相同，涵盖 4,704 组碰撞、720 步英雄移动、125 组弹体、84 组生成，以及火焰/热源等规则。
- 小地图 105 帧、地形 45 帧像素及有序查询一致；两组另比较 68,380,672 个 RGBA 字节。
- 550 帧活动天气画面一致，随机数取样 25,384 次和 273 次雨滴回调一致。hypot 37,204 → 4，新增 sqrt 2,743 次；粒子距离运算由 37,200 → 2,743，减少约 92.6%。这是局部运算次数，不是整体 FPS。
- 水纹标准冷生成 sin 4,096 → 2,048；冲击环逐帧三角函数 25,536 → 0（初始化 64 次）；尖桩逐帧三角函数 2,880 → 0（初始化 48 次）。
- 雨滴裁剪净减少 6,926 次取整；结构解析在普通用例 429 → 11、超过缓存上限的用例 2,484 → 425。动态门、邻接、阴影调用和池复用继续一致。
- 可复跑工具与基线准备见 tools/profiling/OPTIMIZATION-PARITY.md；当前数据位于 .cache/optimization-merge-20261202/。门禁和浏览器最终结果见 docs/AI_HANDOFF.md。

实体手机性能、扬声器听感、Firefox/WebKit、长时游玩仍待验证。没有把来源包的 336 单测、54 冒烟或仿真帧率直接当成本项目验收结果。
