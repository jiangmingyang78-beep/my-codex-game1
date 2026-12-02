# Emberwood 交接：辅助 JSON 构建门禁（P3）

任务：在 `pnpm validate:data` 校验辅助表的高影响错误引用、枚举和值域。基线 `7d360ab`，叠加工作区原有未提交的 P1、P2、Batch 03–06、交接文档和本地 context 文件。P3 未提交或推送。

复现与验收：原数据运行 `pnpm validate:data` 应通过，并报告 21 张辅助表已做语义检查。在临时副本逐次把 `heroSprites.json` 的 `lin_tinder.file` 改成不存在的 PNG、把 `combatFeelPresets.json` 的 `telegraph.windupTimerMode` 改为 `sideways`，或把 `elements.json` 的 `stepSec` 改为 0。每个错误应返回退出码 1，标明文件和字段。恢复后应再次通过。

变更要点：贴图校验检查文件、帧范围和图案符号。反馈校验检查粒子、音效枚举及透明度、寿命等值域。玩法校验检查生成与奖励 ID、营建设计、科技前置和地图覆盖。LDtk 与地图覆盖复用既有校验逻辑。地图编辑器的对象类型补录了它已能读到的 `oil_barrel`。生产入口不导入新模块，原 JSON、存档与游戏行为保持原样。

最小源码摘录：

```ts
for (const [name, check] of Object.entries(checks)) {
  if (!tables.has(name)) invalid(name, "missing auxiliary table");
  check(tables.get(name), name);
}
```

验证：用真实 `pnpm validate:data` 验证了 11 个语法正确的坏样例，包括缺 PNG、越界帧、非法调色符号、无效特效枚举、增益越界、未知敌人引用及重复关卡。这些样例均被拒绝，原数据逐字节恢复。辅助数据回归 21/21，全量单测 423/423。typecheck、Biome、fix、depcruise、validate:data、hygiene、build、生产入口及包体预算均通过。新增脚本另做了独立 TypeScript 与 Biome 检查。Knip 仅有原有冗余入口提示。

待验证：本轮没有渲染或交互改动，未另跑浏览器套件。校验覆盖当前已知的关键约束，各表新增字段和新辅助表需要按实际读取方式补规则。

---

# Emberwood 交接：生存 HUD 与小地图减少重复工作

## 任务与基线

- 2026-12-02（UTC−05:00）第 6 批，当日累计 24/40；基线 `7d360ab`，保留此前交付和独立工作轮的数据校验改动（不计入 24/40）。本批只修改两份游戏源码和一份回归测试，未提交或推送。
- Windows 隔离的生产构建，从标题进入 Survival、创建 Seed 52 测试世界。以下无修改游戏平衡、存档格式和 VFX。

## 四项优化与复现

1. **小地图静止不重写坐标。** 旧版在 28 帧采样内替换坐标文本节点；新版原节点不变，正常按方向键走动后坐标仍更新。
2. **切快栏不重写未变的 HUD 状态。** 交替按 2 / 1，旧版替换未变的 Day 文本，新版 Day 和模式文本两个原节点均保留。饱食、保暖及安逸模式保持逐值更新。
3. **帧循环不再序列化整个 HUD 签名。** 24 个浏览器帧，旧版匹配完整状态/库存的 JSON 签名调用 24 次，新版 0 次。数值、库存和快栏／科技数组做浅比较，存档序列化不变。
4. **库存数量变化时保留原行。** 测试通过正常 F 吃掉一个面包，数量减 1；旧版面包／木材行随列表重建，新版只更新数量节点。出现或消失一种物品时仍按原顺序重建列表。

## 改动、验收与边界

- `src/frontend/src/survival/minimapTerrain.js` 178 行、`src/frontend/src/survival/survivalStatusHud.js` 135 行；新增 `tests/e2e/survival-hud-work.smoke.spec.ts` 146 行。
- 最小改动：相同坐标和状态短路；库存标签和顺序不变；列表成员稳定时只写变动计数。四条旧版断言均复现；新版新增 4/4 和邻近 14/14 Chrome 回归通过。
- Windows 门禁：fix、typecheck、check、depcruise、validate:data、check:hygiene、test 423/423、build、check:production、check:bundle；Node 核对上述代码文件都 <240 行。gzip 1,900,833 B，最大 JS 315,223 B。
- 测量为浏览器实际调用数与节点身份，不换算为 FPS 或整机功耗。未测长时间游玩、真机或 Firefox/WebKit。
- 参考 [React 最小 DOM 提交](https://react.dev/learn/render-and-commit)、[React 的宿主 DOM 实现](https://github.com/react/react/blob/main/packages/react-dom-bindings/src/client/ReactDOMComponent.js)、[Godot CanvasItem 重绘](https://github.com/godotengine/godot/blob/master/doc/classes/CanvasItem.xml)。未增加第三方依赖。

---

# Emberwood 交接：暂停、导入、新配方和永恒触屏

## 任务与基线

- 2026-12-02（UTC−05:00）第 5 批，当日累计 20/40。主工作树基线 `7d360ab`，保留已验收的标题季节、Survival 建造／背包和独立营火改动；独立工具的启动边界工作不计入本批。
- Windows 隔离生产构建，从标题和真实游戏入口操作。四项均有旧版问题复现。不改游戏数值、存档格式、Phaser 或 VFX；未提交 Git、未推送。

## 四项改进与验收

1. **暂停菜单接管键盘。** Adventure 暂停后焦点落在 Resume，底层 HUD 不接受焦点，Esc 关闭暂停并回到游戏。保留原有鼠标、触屏和暂停存档路径。
2. **导入审阅先聚焦 Cancel。** 从 Adventure 标题选文件，打开审阅时焦点默认取消；Enter 取消后焦点回到 Import Save，未写入存档。显式导入与覆盖规则不变。
3. **永恒模式可设置触屏布局。** 暂停 → Controls → Movement side 可把方向键移至右侧，Off 可隐藏触屏控件。Chrome 390×844 模拟触屏实际验证右移超过 100 CSS px，偏好重载后保留。Adventure 的世界提示说明不出现在永恒模式。
4. **阅读新配方不丢失焦点。** 未筛选时用 Enter 点新配方的 View，入口消失后焦点留在该配方标题；保留“仅显示新配方”筛选下的原有焦点回退。读配方不自动制作。

## 变更与证据

- `src/frontend/src/game/ui/`：`PauseMenu.tsx` 88 行、`PlayControls.tsx` 77 行、`PortableSaveControls.tsx` 212 行、`RecipeCard.tsx` 93 行。
- `tests/e2e/adventure-menu-keyboard.smoke.spec.ts` 77 行，`tests/e2e/crafting-filters.smoke.spec.ts` 167 行（保留既有用例，只补一个配方回归）。
- 最小改动为原生暂停 `dialog.showModal()`、显式取消时的焦点恢复、共用触屏偏好 UI、给新配方标题可编程焦点。四条新 Chrome 用例通过，另有 16 条相邻回归通过；组合构建 20/20。另在此前同样的 Adventure 源码构建通过真实存档导出与导入往返回归。
- Windows 顺序跑过 fix、typecheck、check、depcruise、validate:data、check:hygiene、402 项单测（无失败）、build、check:production、check:bundle。Node 验证所改 TS/TSX 均 <240 行；gzip 1,900,537 B，最大 JS 315,223 B。
- 尚未验证真机触屏、Firefox/WebKit 或屏幕阅读器。参考 [Godot 对话框焦点](https://github.com/godotengine/godot/blob/master/scene/gui/dialogs.cpp)、[Godot 键盘焦点指南](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html) 、[W3C 模态对话框](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)和 [Luanti 触屏选项](https://github.com/luanti-org/luanti/blob/master/builtin/settingtypes.txt)，未加入外部依赖。

---

# Emberwood 交接：Survival 启动类型契约（P2）

任务：输入绑定前保证主 canvas、营地位置和距离查询就绪，并保留 `clearRaidPaths` 的延迟读取。基线 `7d360ab`，叠加原有未提交的 Batch 03／04、P1、交接文档及四份本地 context 文件。本轮只调整启动契约，未提交或推送。

复现与验收：

- 从标题打开 Survival，确认世界进入后可打开营地面板、添柴、保存和重载。临时提前启动时，初始装配应缺少三个输入依赖，农务装配前应只缺距离查询。
- 在开发版打开 Survival，替换当前运行对象的 `clearRaidPaths`，然后按 Alt+Shift+R。换成另一实现后再按一次，应各调用当时的实现一次。临时移除 `#game` 时应在绑定输入前报明确错误。

最小源码摘录：

```js
loadWorldTuning(() => assembly.clearRaidPaths());
const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
// Other services wire into the same object before farming.
const run = Object.assign(state, wireSurvivalFarming(state));
launchSurvivalEntry(run);
```

`SurvivalEntryAssembly` 不含 canvas、营地坐标和距离查询。状态初始化返回前两项，农务装配返回距离查询。输入绑定要求 canvas 与 P1 的 `CampReach`。其余旧服务仍使用现有装配顺序。保留 `clearRaidPaths` 的占位与活动模块替换，两个 `Object.assign` 都扩充同一对象。

验证：提前启动的两处探针分别得到 TS2739 与 TS2741，恢复后 `pnpm typecheck` 通过。开发版 Chrome 确认绑定前依赖就绪、缺 canvas 的错误以及两次热重载分别命中当前实现。生产版 Chrome 回归覆盖添柴和世界存档切换。Biome、fix、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算通过。既有流场计时断言首次波动，隔离重跑全部通过，阈值未改。尚未在其他浏览器或真机验证。

---

# Emberwood 交接：Survival 启动类型契约（P2）

任务：输入绑定前保证主 canvas、营地位置和距离查询就绪，并保留 `clearRaidPaths` 的延迟读取。基线 `7d360ab`，叠加原有未提交的 Batch 03／04、P1、交接文档及四份本地 context 文件。本轮只调整启动契约，未提交或推送。

复现与验收：

- 从标题打开 Survival，确认世界进入后可打开营地面板、添柴、保存和重载。临时提前启动时，初始装配应缺少三个输入依赖，农务装配前应只缺距离查询。
- 在开发版打开 Survival，替换当前运行对象的 `clearRaidPaths`，然后按 Alt+Shift+R。换成另一实现后再按一次，应各调用当时的实现一次。临时移除 `#game` 时应在绑定输入前报明确错误。

最小源码摘录：

```js
loadWorldTuning(() => assembly.clearRaidPaths());
const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
// Other services wire into the same object before farming.
const run = Object.assign(state, wireSurvivalFarming(state));
launchSurvivalEntry(run);
```

`SurvivalEntryAssembly` 不含 canvas、营地坐标和距离查询。状态初始化返回前两项，农务装配返回距离查询。输入绑定要求 canvas 与 P1 的 `CampReach`。其余旧服务仍使用现有装配顺序。保留 `clearRaidPaths` 的占位与活动模块替换，两个 `Object.assign` 都扩充同一对象。

验证：提前启动的两处探针分别得到 TS2739 与 TS2741，恢复后 `pnpm typecheck` 通过。开发版 Chrome 确认绑定前依赖就绪、缺 canvas 的错误以及两次热重载分别命中当前实现。生产版 Chrome 回归覆盖添柴和世界存档切换。Biome、fix、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算通过。既有流场计时断言首次波动，隔离重跑全部通过，阈值未改。尚未在其他浏览器或真机验证。

---

# Emberwood 交接：Survival 营火添柴（P1）

任务：补齐营火输入的距离查询和必需类型，加入真实浏览器回归。基线 `7d360ab`，叠加工作区原有未提交的 Batch 03／04、两份交接文档及本地 context 文件。本轮只处理 P1，未提交或推送。

复现：从标题进入 Survival，打开 Seed 52 的测试世界，在营火旁打开 Campfire 面板，点击 Wood（+30）。旧生产构建抛出 `canReachCell is not a function`，燃料仍为 40。

验收：近处点击一次，木材 2 → 1，燃料 40 → 70，点击期间当前世界的 localStorage 槽写入一次，重载后 UI 保留两项值。远处、无木材和满炉时按钮禁用，直接向委托处理器发出点击也不扣料、不添柴、不写存档。测试只在临时浏览器会话把自然耗火设为零，便于精确断言。

最小改动：

```js
campReach: {
  getSurvivalCamp: () => run.survivalCamp,
  canReachCell: run.canReachCell,
},
```

`inputBindings.js` 要求提供完整的 `CampReach`，并将其原样交给 `inputCampPanels.js`。燃料、库存和保存仍走现有通路。现有输入单测夹具增加该必需参数，存档格式、燃料规则和 VFX 接口保持原样。

验证：Chrome 无头生产构建覆盖四种添柴场景和五项相邻营火回归。暂时移除 `canReachCell` 时，`pnpm typecheck` 在启动器返回 TS2741，恢复后通过。typecheck、fix、Biome、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算均通过。SWC 相关门禁在 Windows 普通账户下运行，既有流场计时断言在并行验收期间曾失败，单独运行全套后通过，未改阈值。尚未在其他浏览器或真实设备上验证。

---

# Emberwood 交接：生存建造和背包键盘操作

## 任务与基线

- 2026-12-02（UTC−05:00）第 4 批，累计 16/40。基线 `7d360ab` + 未提交的 Batch 03 季节预览、回归用例和交接文档；保留用户工作区与现有 task context 文件。
- Windows 临时副本从实际游戏首页进入 Seed 52 复现。只调整界面输入、DOM 更新和焦点；不改配方、库存结算、存档格式或 VFX。未提交、未推送。

## 四项改进与复现

1. **蓝图键盘可操作。** 持有 Wood 后聚焦蓝图按钮，Space/Enter 或上下方向键打开；上下键循环，Home/End 跳首尾，Enter/Space 确认。Escape 不选中即关闭，焦点回按钮，不触发暂停；原点击和触屏路线保留。
2. **切换蓝图不重建选项。** 旧版选中床时替换全部 11 个选项节点，新版保留节点，仅更新原选项、现选项与按钮文字；换材料仍按原顺序生成该材料的蓝图。未将节点差异换算为 FPS。
3. **制作完成不抢焦点。** 在背包制作 Seeds，制作中转到物品选择框，完成仍保留焦点；焦点没离开关闭按钮时继续原有的配方返回规则。
4. **吃完一类补给后可继续键盘使用其他补给。** 吃掉最后一份莓果恢复至满饱食，跳过不可用的面包并将焦点放到仍可用的绷带，Enter 正常使用。优先保持原补给的焦点，无可用补给才回关闭按钮。

## 改动、验收与边界

- `inputQuickSlots.js` 153 行、`hudQuickbar.js` 212 行、`inputKeyboard.js` 136 行、`campCrafting.js` 223 行、`farmCareAndFood.js` 192 行、`survival.css` 仅补充蓝图焦点样式；以上位于 `src/frontend/src/survival/`。
- `tests/e2e/survival-keyboard-feedback.smoke.spec.ts` 121 行。旧生产构建 4 个断言均能复现失败；新生产构建新增 4/4、邻近触屏快栏、制作及补给回归 11/11。
- Windows 门禁：fix、typecheck、check、depcruise、validate:data、check:hygiene、test（402/402）、build、check:production、check:bundle；Node 核对改动 JS/TS 均 <240 行。包体 gzip 1,900,269 B，最大 JS 315,223 B。
- 最小改动：蓝图列表仅按材料重建，选择变化只设 `aria-selected`；焦点恢复遵守当前焦点和可用品条件。尚未用真机触屏、Firefox/WebKit 或屏幕阅读器手测。
- 参考：[Godot PopupMenu](https://github.com/godotengine/godot/blob/master/scene/gui/popup_menu.cpp) 与 [Godot 键盘焦点指南](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html)；[Luanti 表单焦点](https://github.com/luanti-org/luanti/blob/master/src/gui/guiFormSpecMenu.cpp)。借鉴界面焦点管理，未复制代码或增加依赖。

---

# Emberwood 交接：无损肖像和标题季节预览

## 任务与基线

- 2026-12-02（UTC−05:00）第 3 批；当日累计 12/40。分支 `refactor/architecture-v1`，联测基线 `41facbb` 加 Batch 02，合入时本地基线已推进到 `7d360ab`。无损肖像已由独立工作轮提交为 `8dc819e`；本轮没有提交或推送新增的标题预览改动。
- Windows 临时快照通过验证，再按哈希合入本地。保留 Phaser 3.90.0、渲染内容、存档、VFX、平衡数值与包体阈值。

## 四项独立改进

1. **角色肖像无损瘦身。** 五张 Adventure 标题肖像改为 512×512 无损 WebP。原始 JPEG 保留，生成器沿用原裁切和 Lanczos 缩放。解码后全部 5,242,880 个 RGBA 通道值一致；Chrome 确认五张肖像均以 `image/webp` 加载，尺寸和角色对应关系不变。
2. **预览滚出视口即停画。** 390×180 视口，旧版滚出屏幕后 18 个浏览器帧仍有 6,910 次 `fillRect` 调用，新版为 0。滚回后继续；季节时间与场景内容保持原规则。没有把绘图调用数换算为 FPS 或电量。
3. **系统“减少动态效果”立即生效。** 旧版打开标题后再切系统偏好，18 帧仍有 6,966 次采样绘制调用。新版停止自动绘制，仍可点击切换季节；取消偏好后恢复，不用刷新。
4. **四季切换支持键盘。** 左右方向键在四季间循环，Home/End 跳到首尾，焦点和选中状态同步；鼠标与触屏原按钮行为不变。

## 文件与验证

- `HeroPortrait.tsx` 40 行，`tools/process-hero-portraits.mjs` 62 行，替换 5 张发布肖像，新增 `title-lossless-portraits.smoke.spec.ts`（23 行）。
- `SeasonsDiorama.tsx` 197 行，新增 `title-seasons-interaction.smoke.spec.ts`（69 行）；不改场景绘制函数、季节速度或配色。
- Chrome 4/4 新用例通过，Adventure/Eternal 相邻回归 8/8；旧版三个季节用例均可复现。Windows 隔离完整门禁通过，单测 402/402，生产包体检查通过。一次既有流场计时测试受运行环境波动影响，原样重跑全套通过，未改阈值。
- 肖像单项减少 248,808 B（gzip 计）；本批最终总 gzip 2,148,337 → 1,899,856 B，净减少 248,481 B，可用余量 248,496 B。阈值未提高。
- 开源参考：[Godot 无损纹理导入](https://github.com/godotengine/godot/blob/master/editor/import/resource_importer_texture.cpp)、[Godot 可见性通知](https://github.com/godotengine/godot/blob/master/scene/2d/visible_on_screen_notifier_2d.cpp)；键盘操作参考 [W3C Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)。

## 尚未验证

没有测试物理手机、不同浏览器、屏幕阅读器或长时间运行中的耗电。

---

# Survival 与头像 WebP 组合验收

基线 `41facbb`，分支 `refactor/architecture-v1`。本次将工作树中的 10 个 Survival 文件、13 个头像文件和两份交接文档分三次本地提交，四份 context 导出留在本地。

复现与验收：Chrome 生产版中拒绝当前世界存档写入，尝试切换世界，再恢复写入重试；核对提示按钮、跨夜天数和快捷槽反馈。打开 Adventure 角色列表，检查五张 512×512 WebP 均加载。

## 2026-12-02 · 无损肖像（当日 Batch 03 进度）

- 基线 `41facbb` + 已交付 Batch 02，未提交。5 张 Adventure 入口 512×512 角色肖像从 PNG 改为无损 WebP；全部 5,242,880 个 RGBA 通道值逐一相等，原始 JPEG 保留，生成器仍用同一裁切和缩放。登录/存档/VFX/英雄 ID 不变。
- 标题画面使用原 HeroPortrait 组件、角色 ID 和降级图标；浏览器实测五张肖像均以 `image/webp` 加载，尺寸一致。
- Windows 隔离完整门禁和生产包体通过，单测 402/402。总 gzip 2,148,337 → 1,899,529 B（减少 248,808 B）。包体阈值未改。不将 5 张肖像拆作 5 项；本轮已获授权将头像独立提交。
- 依据：参考 [Godot 无损纹理导入实现](https://github.com/godotengine/godot/blob/master/editor/import/resource_importer_texture.cpp)。尚未跑真机/跨浏览器。

---

# Emberwood 交接：存档保护与 Survival 界面修正

## 任务与基线

- 2026-12-02（UTC−05:00）第 2 批，累计 8/40。分支 `refactor/architecture-v1`，基线 `41facbb`（前批冰钓和 Task 7–9 已在基线上），本批不提交、不推送。
- Windows 临时快照与当前已交接源码比对后验证，再按文件哈希只合入本批范围。保持原 Phaser 版本、数据、接口、存档格式/代际和包体阈值。

## 四项改进及复现

1. **切换世界前确认存档成功。** Seed 52，仅拒绝当前存档键的写入。旧版仍切入 seed 53；新版停在当前世界，提示失败、恢复焦点并保留旧存档字节。重新允许写入后，能切换、回到 seed 52、重开并保留新位置。手动保存与回标题的原有保护不变。
2. **去掉钓鱼/夜访提示按钮每帧重复写入。** 在 seed 52 的正常白天实测 45 个连续浏览器帧，两个隐藏按钮各从 45 次 `hidden` 属性修改降到 0，过程中依旧隐藏；冰钓动作和运作顺序不变。没有把 DOM 写入数当作帧率或 CPU 提升。
3. **生存 HUD 显示易懂的当前天数。** 从误导的 “No. No 1 days” 改为 “Day 1”，用床度过夜晚后实测显示 “Day 2”；天数计算不变。
4. **背包反馈明确是快捷槽，而非地块。** 用触屏选第 5 槽、放入 Watering Can、清除；确认 “Slot 5”、物品名、“Cleared slot 5.” 和快捷栏实际空槽，装备规则不变。

## 文件与验证

- `inputWorldDialogs.js` 118 行、`survivalEntryModeChange.js` 172 行；失败不执行模式加载，初次打开不额外写档。
- `iceFishingActivity.js` 235 行、`nightVisitors.js` 160 行；相同状态不再重复赋值 `hidden`。
- `survivalStatusHud.js` 82 行、`campPackUi.js` 168 行；只调整相应英文文案。
- E2E 新增 `survival-world-save-failure.smoke.spec.ts`（80 行）和 `survival-context-prompts.smoke.spec.ts`（37 行），并补充 `survival-sleep-and-hearth.smoke.spec.ts`（95 行）和 `optimization-quickbar.smoke.spec.ts`（149 行）。
- Chrome 真实入口：新验收 4/4，邻近用例 5/5；按钮按需更新版本另过冰钓 4/4。旧版四项可分别复现。
- Windows 隔离副本的 fix/typecheck/check/depcruise/validate:data/check:hygiene/test/build/check:production/check:bundle 全通过，402/402 单测；总 gzip 2,148,337 B，最大 JS 315,223 B，预算仅剩 15 B。
- 开源参考：[Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/io/SaveIO.java) 的存档失败上报和备份处理；[Luanti 操作表](https://github.com/luanti-org/luanti/blob/master/README.md#controls) 把编号对应的操作作为物品选择，而非地图地块。

## 剩余风险

未跑真机、跨浏览器或完整长时局。新版本存档保护通过定向拒写验证，尚未覆盖所有浏览器禁用存储方式。包体只余 15 B；后续优先测量并减少体积，不调高阈值。

---

# 2026-12-02 · 冰钓反馈与触屏操作（当日 Batch 01）

## 任务、基线与验收范围

- 2026-12-02（UTC−05:00）第 1 批，今日累计 4/40。Windows 本地分支 `refactor/architecture-v1`，验证基线 `4c2d68c`。
- 本批交付时未提交或推送；之后由独立工作轮提交为 41facbb。未修改 CI。另一个工作轮随后修改了 Adventure 桥接代码；为避开并发写入，完整门禁在仅叠加本批三份文件的 Windows 隔离副本运行。保留 Task 9 交接，补记本批；Task 9 随后独立验证 Survival 33/33（含冰钓 4 项）。
- 用游戏首页进入 Survival，在 Chrome 的临时浏览器配置创建种子 52 世界并保持玩家出生位置；仅在临时存档旁放置一个确定的冰钓点。真实按钮、键盘和触屏动作，不改真实存档。

## 四项已验收改进

1. 抛竿后提前收线，提示等待浮标下沉；等待状态、道具数量和现有计时规则不变。
2. 鱼脱钩时提示线仍在水里，无须再抛。错过第一口不加道具，等到下一口并成功收线，存档恰好多一件鱼获，重新进入仍是同一数量。
3. 走出钓鱼范围时解释收竿原因，不再显示旧的抛竿提示。桌面保留 E 键，按钮标记了对应键盘快捷键。
4. 触屏显示直接可点的 Cast line / Reel in!，按钮在粗指针设备至少 44×44 CSS px；390×844 模拟触屏实测可抛竿并收线。

## 文件与验证

- `src/frontend/src/survival/iceFishingActivity.js`：228 → 235 行（Biome 后，严格 <240）；状态机、奖励权重、保存结构和对外接口未改，继续用既有咬钩与收线特效。
- `src/frontend/src/survival/survival.css`：仅为钓鱼按钮新增 6 行触屏样式。
- `tests/e2e/survival-fishing-feedback.smoke.spec.ts`：新增 107 行，断言版本 8 存档中的正式道具 ID。
- Chrome：旧构建复现全部 4 项，修改后新用例 4/4、相邻营地回归 8/8；未跑全量浏览器矩阵、物理手机或屏幕阅读器。
- Windows 隔离副本：`pnpm.cmd fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:production` 全部退出 0；单测 394/394。格式化前后 3 个验证文件的 SHA-256 一致。
- 开源参考：[PaperMC 钓鱼状态](https://github.com/PaperMC/Paper/blob/main/paper-api/src/main/java/org/bukkit/event/player/PlayerFishEvent.java)区分咬钩、脱钩和收获；[Cataclysm-DDA 活动生命周期](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/PLAYER_ACTIVITY.md)区分进行与结束；触屏目标参考 [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)。

## 下一步

- 下一批优先复现 Survival 写入被拒后的保存反馈和离开流程，先验证现状再决定是否修改。

---

# Task 9 — Merge Survival entry type guardrails

## Baseline, working tree, reproduction and acceptance

- Request: merge the eight source files in `Emberwood-Task9-Complete.zip`, resolve TS5097, run the project gates and Survival smoke tests, and update the handoff locally.
- Baseline: `4c2d68c07166ea5a1e75d14951d073b2cbc0e3bc`, branch `refactor/architecture-v1`, 2026-12-02. Task 7 bridge and tests, Task 8 art data and renderers, and fishing JS, CSS and tests were already uncommitted, alongside the Playwright config, four context exports and three handoff/review docs.
- Reproduction: compare the eight ZIP members under `src/frontend/src/survival/` with the working tree. Under the existing strict compiler options, the original archive reports TS5097 at the `survivalRockArt.ts` import in `main.js`. The repository already has `survivalEntryLifecycle.js`, so the archive notes' TS2307 does not reproduce.
- Acceptance: the seven annotated entry files and one declaration are present, the import resolves under TypeScript and Vite, existing source/test/config/context files match their intake hashes, project gates pass, and the production Survival flow is exercised.
- Publication: Task 7, Task 8, Task 9 and Fishing ship as four separate commits on the current branch. The handoff and architecture notes accompany Task 9. PR #5 records the final pushed SHA and its CI results. The four Repomix context exports are local review inputs.

## Implementation

- Added `survivalRunContext.d.ts`. It models the shared `run` object with typed state and selected factory return members grouped by world, combat and farming, rendering and HUD, and session bindings.
- Enabled `@ts-check` for `main.js` and `survivalEntry{State,World,Combat,Farming,Renderer,Launch}.js`. JSDoc annotates shared state, callbacks, and initialization assumptions. `checkJs` stays off globally.
- Removed the explicit `.ts` suffix from the one affected import. All other contents of the eight source files match the ZIP. The existing lifecycle module, runtime wiring order, save format/generation, dependency versions and VFX contracts were preserved.
- The declaration is 491 content lines. Before extending it, split the domain types into separate declarations and keep the existing `SurvivalRunContext` import as the composition point. The hygiene script excludes declarations.
- The bootstrap assertion types an initially empty object, so compilation cannot verify the installation order. For example, `newRun()` sets `defeated` to zero before the combat callback increments it, and the `version`, `game` and `map` elements are provided by the Survival HTML page.

## Reproduction commands

Run from repository root. On this Windows host the SWC native cache loads under the normal user, while the restricted account fails closed. Use an installed Chrome executable for local Chromium tests.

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
pnpm depcruise:budget origin/main
pnpm check:bundle origin/main
pnpm check:production
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm test:smoke
pnpm exec playwright test 'survival.*\.smoke\.spec\.ts'
pnpm exec playwright test 'game.smoke.spec.ts' 'batch89-weather.smoke.spec.ts' --grep 'Survival'
pnpm test:smoke:mobile
$env:E2E_TARGET = 'stability'
pnpm exec playwright test 'runtime-recovery.smoke.spec.ts'
Remove-Item Env:E2E_TARGET
```

## Relevant source excerpts and minimal diff

```diff
+// @ts-check
-import { loadQuarryVeins } from "../game/textures/survivalRockArt.ts";
+import { loadQuarryVeins } from "../game/textures/survivalRockArt";
 ...
-const run = {};
+const run =
+  /** @type {import("./survivalRunContext").SurvivalRunContext} */ ({});
```

Each of the six entry functions accepts `SurvivalRunContext` through JSDoc. The declaration reuses existing factory return types and is the only new source file.

## Tests performed and results

- Source parity checked against all eight ZIP members with only the import suffix adaptation. All 22 existing file hashes match intake. The seven JS runtime syntax trees match `HEAD` after normalizing the import suffix. A read-only review probe also confirmed that a misspelled `run.defeated` raises TS2551.
- All eight ordered commands through `pnpm build` passed with native SWC. Biome checked 489 files without edits. Unit tests passed 402/402. The dependency graph has 517 modules, 1,872 dependencies and zero violations. The data gate checked 20 game tables, the Survival override and 21 auxiliary JSONs. Hygiene checked 453 files with 22 existing oversized files, zero escape hatches and 14 existing empty catches.
- Knip passed with one existing redundant-entry hint. Both ratchets passed against the local `origin/main` reference. Total gzip is 2,148,310 B and maximum JS is 315,223 B, with 42 B remaining in the total budget. Both production entries exist and test hooks are absent.
- Chrome's regular smoke suite passed 2/2, including the Task 7 bridge lifecycle case. The production Survival world creation, crash diagnostic snapshot and blizzard enemy telegraph tests passed 3/3. The mobile touch startup and 4× CPU smoke passed 1/1 for Adventure and Survival in the same case.
- All 33 dedicated Survival production smoke cases passed, including farming, crafting, night transitions, death and save recovery, provisions, and the four fishing cases. The combined runtime recovery test also passed 1/1, including Survival Canvas frame and audio suspension and resumption after synthetic page transition events.

## Still to verify

- Remote CI, a full production or visual suite, Firefox/WebKit, real devices and a manual full playthrough were outside this local verification. The mobile test used a simulated viewport with software rendering. The small gzip headroom still needs checking on the CI build with its own metadata.
- The type declaration does not establish initialization order. Verify those ownership assumptions before expanding the coverage. Logs and intake checksums are in `.cache/task9-merge/`. For the broader manual checklist see `docs/MVP_CHECKLIST.md`.

## 当前组合工作树的最终验证

关键改动：世界选择器仅在 `writeSave(true)` 成功后调用 `changeMode`。HeroPortrait 加载 `assets/portraits/${hero.id}.webp`，生成器使用无损 WebP。

完整顺序门禁和 Knip、相对 origin/main 的依赖与包体预算、生产双入口检查通过。单测 402/402，依赖 0 错误、0 警告，gzip 总计 1,899,515 B，最大 JS 315,223 B。Chrome 常规 2/2、移动端 1/1、生产专项 39/39（36 项 Survival 命名用例、2 项快捷栏、1 项头像）。专项复现：`pnpm exec playwright test "survival.*\.smoke\.spec\.ts" optimization-quickbar.smoke.spec.ts title-lossless-portraits.smoke.spec.ts`。日志在 `.cache/combined-survival-webp/`。真机和跨浏览器尚未验证。
