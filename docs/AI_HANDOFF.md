# 12 月 3 日 Emberwood 优化包增量合并

**任务与基线**　将 `Emberwood-optimized-2026-12-03.zip` 中有明确收益的优化合入 `codex/emberwood-trimyth`。当前基线为 `4e7c310`。按文件内容比较，归档与历史提交 `9d553f3` 最接近，相对该提交有九个源码文件存在差异。

**开工时的未提交改动**　`ShowcaseEnvironment.ts`、`InventoryCraftUX.js` 和 `farmCareAndFood.js` 有换行差异。`mods/` 与 `task6-context.md` 至 `task9-context.md` 未跟踪。上述路径均保留在工作区。此次新增一份回归文件，并修改五份源码、一份既有测试与四份交接文档。

**复现**　运行 `node tests/run-unit-tests.mjs tests/survivalRenderCaches.test.js tests/survivalActorReuse.test.js tests/survivalBatch3.test.js`。构建后运行 Playwright 的 `survival-light2d-showcase`、`survival-atlas-navigation`、`survival-chunk-stream`、`myth-motion`、`myth-weather`、`myth-survival-loop`、`survival-sleep-and-hearth` 冒烟套件。玩家侧可在寒夜靠近点燃的营火，停下后移动镜头，检查暖光随位置变化。按 F9 检查筛选、分页、灯光演示和素材审计。

**验收**　暖光随镜头、半径与取暖强度变化。火焰熄灭和切换世界时刷新灯光，原地成熟的发光植物会点亮。野生动物、家畜与夜访客逐帧更新深度或动画。Light2D、Canvas 回退、F9 和存档重载通过生产入口验证。

**合并取舍**　采用营火暖光渐变、取暖视图、元素火焰灯光、动物绘制条目和粒子初始化的复用。归档的植物缓存按容器大小失效，会漏掉原地成熟、变成树桩等变化。地形方案仍为每个缓存新格复制对象，现有重叠复用已覆盖主要渲染路径。F9 差异移除了搜索、焦点管理和拆分模块。归档的独立 Stardew 模组说明及 CI 属于另一项目范围。

**主要源码摘录**　元素火焰灯光缓存与已存在的元素光照修订号同步。神话、作物、生存及存档规则继续由原模块负责。

```js
if (
  previousElementGrid !== elementGrid ||
  previousElementRevision !== elementGrid.lightRevision
) {
  preparedElementLights = Array.from(elementGrid.lights, (light) => ({
    ...light,
    color: [238, 161, 85],
  }));
}
```

`screenShelter()` 返回当前帧内同步消费的视图。渐变按画布上下文、尺寸和几何复用，透明度逐帧读取。绘制条目以实体为 `WeakMap` 键，每帧写入本帧深度及夜访客绘制参数。粒子直接写入池内对象，保留图像查询和随机数调用次序。

**验证结果**　工程门禁 `typecheck`、`fix`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build` 全部通过。532 项单测、8 项模拟、23 项生产 Chrome 冒烟通过。`knip`、`check:production` 和 `check:bundle` 均通过。Windows 沙箱中的 SWC 原生模块缓存权限检查失败，依赖审计和完整单测改在当前 Windows 用户环境运行。既有流场计时用例与浏览器并跑时超阈值，单独重跑通过。

**画面对照与待验证**　以当前基线的天气渲染器作参照，在 Chrome 连续比较 40 帧、3,440,640 个 RGBA 像素。逐帧改变透明度，并切换位置、半径和重置雾效，像素相同，暖光渐变创建 40 → 4 次。整体帧率、长局表现、实体手机和其他浏览器仍待测量。

---

# 12 月 3 日 Standard 手动输入与 Ridge 三级订单补验收

**任务与基线**　从 `0f53a2d` 接续，换种子做 Standard 新档，核对袭击预警、战斗走位、补给及四张 Ridge 三级订单。开工时有三份仅换行的差异，以及未跟踪的 `mods/` 和 `task6-context.md` 至 `task9-context.md`，均留在工作区。

**复现**　进入 Survival，新建种子 73，使用 Standard，关闭 Auto-attack。第 1 天交 Trail repairs 后去 `(6,23)` 钓冰鱼，看见咬钩提示再点击。第四竿得 Old Pocket Watch，第十二竿得 Old Copper Bell。第 2、3 天交 Lamp crew 和 Beacon tins。第 4 天寒潮入夜，保持营火有燃料，按 Snow visitor 坐标靠近并点击，拾取 Yuki Marrow。第 5、6 天交 Survey lenses 和 Beacon tins，升至三级。第 7 天到东边的 Jingwei’s Shoal `(118,15)`，点击并靠近拾取。回营按日交下表订单。第 9 天用采煤与订单铁矿解锁冶炼并制作铁刃。

**验收**　预警能用于选择应战方向和准备补给。用键鼠主动走位、挥击、使用道具，观察击退、撤退与黎明结算。四张订单通过营地板各交一次，保存重进后保持账本和库存。营地板按钮可用空格直接操作，收到移动输入后空格恢复攻击。寒潮线索指向可交互格，领取后消失，重载不补发。退守到黎明时看到未领奖的回执。

| 游戏日 | Ridge 三级订单 | 提交 | 回报 |
| --- | --- | --- | --- |
| 8 | Chronometer parts | Old Pocket Watch ×1 | Iron Ore ×2、Ember Dust ×2 |
| 9 | Levee builders | Xirang Silt ×1 | Clay ×6、Iron Ore ×3 |
| 11 | Snow pass provisions | Yuki Marrow ×1 | Frost Crystal ×3、Roasted Icefish ×3 |
| 12 | Bell restoration | Old Copper Bell ×1 | Iron Ore ×3、Frost Crystal ×1 |

种子 73 在第 2 天交第 2 单，升至二级。第 6 天交第 5 单，升至三级。第 7 天从精卫浅滩实得息壤 3 份，交付后余 2 份。第 12 天重载显示 Ridge 9 单、Hearth 0 单、Old Pocket Watch 余 3、Xirang Silt 余 2、Yuki Marrow 和 Old Copper Bell 各 0、Frost Crystal 4、Ember Dust 10。两条商队路线均显示 Tomorrow 且按钮不可用。灰烬包含两场黎明奖励共 8 及旧表订单奖励 2。第 4 天为了两次铜料订单另钓了第二个旧铃，从背包换 2 铜，保留原铃用于第 12 天。

| 游戏日 | 预警与战斗 | 实际补给及结算 |
| --- | --- | --- |
| 3 | 首日提前两天预告，袭击当日指西，弱点薄冰。用起始武器、侧移和回撤击退 4 只。 | 交战至黎明烧 1 木柴、用 1 绷带。黎明生命 5.95，新增 3 灰烬。 |
| 6 | 东侧火弱点，画面依次读到 31 秒、12 秒和到场后的剩余数量。击倒 3/5 只，最低观测生命 0.81，从西北脱离剩余两只冻卫士。 | 一份订单绷带和一份以订单羊毛制作的绷带均用尽，撤退时吃 1 烤鱼。预警前燃料 69、到场 48、黎明回营时熄灭。无灰烬，次日补柴后营火恢复生命 2.81 → 6。 |
| 9 | 南侧薄冰弱点，最后预警读到 5 秒。远近混合的 7 只均击退，铁刃配合横移、回撤和绕到远程敌人侧面。 | 交战中用 4 次营火治疗与 2 份烤鱼，无绷带。最低观测生命 1.91，结束生命 3.95。黎明新增 5 灰烬。 |
| 12 | 北侧薄冰，站 `(2,12)` 对标记 `(2,11)` 倒水。 | 成功生成薄冰并扣 1 水，重载后冰格和余水 5 均正确。验收停在该日白天。 |

至第 12 天北侧布防累计实际烧 37 木柴、吃 12 面包和 11 烤鱼、用 3 绷带、触发 6 次营火治疗。木柴计燃料，建造和交易另外记账。第 9 天从较远处试浇未扣水，第 12 天贴近标记验证了玩法。

**源码摘录**　移动键经过正常游戏输入判定后将焦点交回画布。雪女线索与真实交互共用原有种子判定；候选格在营火可保护的距离，避开阻挡和固定交互物。线索与黎明回执均使用现有状态，存档格式、遭遇几率及订单表沿用原值。

```js
if (
  phase === "play" &&
  movementKeys.has(key) &&
  event.target.closest?.("button")
) {
  $("game").focus({ preventScroll: true });
}
```

```ts
return range >= 4 && range <= 9 && mythEncounterRoll(seed, day, x, y) < 0.25;
```

黎明结算先检查击退并计算奖励。仍为 `active` 且已跨日时，报告 `The raid ended at dawn. No Ember Dust earned.`。回执在同一帧的预警、天气与农事处理之后显示，避免当天的寒潮预警盖掉结算。预报栏仍显示后续风险。

**测试与记录**　自然档使用本机无头 Chrome。战斗按读到的局面逐段发送真实键鼠输入，Auto-attack 关闭。赶路借助只读地形寻路，等待以正常帧步长快进。自然档的库存、战斗、天气、订单和存档均由游戏运行得出。第 4 天先用旧界面取得雪女髓，随后在独立的寒潮测试档验证新提示。检查点保存在 `.cache/trimyth-resume/ridge73-manual.json`，自然档控制台无页面异常。

`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`test:simulation`、`build`、`check:production`、`check:bundle`、`knip` 通过。529 项单测、8 项模拟通过。整包 gzip 2,007,734 B，最大 JS 315,223 B。Chrome 扩展冒烟记录在 `.cache/trimyth-resume/ridge73-chrome.log`，其中触屏钓鱼在双 worker 等待咬钩超时后通过串行复跑。黎明回执与寒潮预警同时发生的用例复跑通过，见 `ridge73-dawn.log`。最终构建 19 项 Chrome 定向冒烟全通过，见 `ridge73-chrome-final.log`。

**仍待验证**　第 12 天夜间实际战斗、实体触控和 GPU、真人实时反应与实际音频设备。自然档的游戏时钟由工具推进。

---

# 12 月 3 日 Standard、Ridge Caravan 与三境圣所补验收

**任务与基线**　从 `c88bc5e` 接续，用 Standard 新档核对营地袭击、Ridge Caravan 和三境圣所。开工时已有三份仅换行的差异、未跟踪的 `mods/` 和四份任务上下文，提交范围为本轮两份代码与测试改动及交接文档。

**复现**　新建种子 52 的 Standard，采木、石、野果并种麦，在围栏内喂鸡取蛋。第 1 天以木、石、野果、小麦完成 Forest Goods，以种子和蛋完成 Homestead Kit。白天备面包与木柴，守夜使用走位、起始武器、订单所得绷带，并在第 8 天完成冶炼和锻造研究后制作铁刃。每日先查 Ridge Caravan 当天订单，再准备贸易材料。第 12 天先留 3 张和纸交 Cedar shrine papers，另备和纸与 Ofuda 加狐火尘完成日系子包。第 7 天以火祭油、露水、小麦完成印系子包，第 16 天以桃木芯、煤和石头完成中系子包。第 18 天黎明保存并重载。

**验收**　原版 Standard 规则下击退第 3、6、9、12、15 天的袭击，晨间灰烬只入账一次。Ridge 从第 4 天的二级推进到第 7 天的三级。三境圣所整组、三级商队奖励和袭击排程可重载。生命不超过一半、饱食至少 42 时，点燃的营火优先急救，消耗 12 点饱食并保留烘烤材料。

| 游戏日 | 进度 |
| --- | --- |
| 1 | Forest Goods、Homestead Kit 当天完成，解锁圣所板。Camp rigging 暂缺粗纤维。 |
| 2–6 | Ridge 先后交 Trail repairs、Lamp crew、Survey lenses、Beacon tins、Foundry seals。第 4 天进入二级，第 6 天交付第 5 单。 |
| 7–9 | 第 7 天进入三级并完成 Sacred Fire and Dew，第 8 天制作铁刃，第 9 天用灰烬和石英交 Beacon relays。 |
| 12–15 | 第 12 天交 Cedar shrine papers 获木灵杉树苗，同日完成 Snow Country Wards 并解锁鸟居。第 15 天再交 Beacon relays，累计 8 单，全数来自 Ridge。 |
| 16–18 | 第 16 天完成 Emberland Relics 和圣所整组。第 18 天黎明重载，保留三子包、木灵杉树苗及下一场袭击排程，生命 6。 |

**袭击夜补给**　按测试记录的入夜检查点至黎明统计，含日常炉耗、夜间饥饿和战斗阶段。第 6、9 天的入夜检查点落在袭击开始后，因此木柴等数字属于记录窗内用量。累计数量只计燃料或实际吃用，建设、制作和捐献另行支出。

| 游戏日 | 敌人预算 | 木柴 | 面包 | 绷带 | 最低生命 | 黎明灰烬 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 4 | 1 | 1 | 0 | 6.00 | 3 |
| 6 | 5 | 2 | 1 | 1 | 3.95 | 4 |
| 9 | 7 | 2 | 1 | 1 | 3.92 | 5 |
| 12 | 10 | 2 | 1 | 0 | 2.89 | 7 |
| 15 | 10 | 2 | 1 | 0 | 6.00 | 7 |

第 18 天黎明前累计烧 63 木柴，食用 33 面包，使用 2 绷带和 1 次营火急救。五场袭击共得 26 Ember Dust，两次 Beacon relays 各用 2，重载余 22。三级板还有雪女髓、旧铃、旧表和息壤订单，样本路线缺对应物品时等待轮换。第 12 天的和纸订单与圣所各需预留材料。

**修复摘录**　首轮以起始武器守住前 3 场后，只剩约 1.94 点生命，持有小麦时营火会继续优先烤面包，第 12 天袭击死亡。修复后从全新存档重跑，完成铁刃并在第 13 天使用营火急救。正常状态仍可点营火烘烤，轻伤且已有足够小麦时也保留烘烤行为。

```js
const canBake = stockCanPay(recipes.bread.cost);
const canRecover = survival.hunger >= 42 && player.hp < MAX_HP;
if (canRecover && (player.hp <= MAX_HP / 2 || !canBake)) {
  player.hp = MAX_HP;
  survival.hunger -= 12;
}
```

**测试与日志**　自然档使用 Playwright 暂停浏览器时钟，将规则按正常的最多 35 ms 步长推进。动作通过键盘状态或正式命令入口执行，采集、消耗、库存、波次和进度均由游戏规则结算。基线和最终记录位于 `.cache/trimyth-resume/standard-baseline.log` 与 `standard-final.log`。

`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`test:simulation`、`build`、`check:production`、`check:bundle`、`knip` 通过。529 项单测和 8 项模拟通过。26 项 Chrome 生产用例全部验证，其中寒潮回温在并行跑时读到 25% 并超时，隔离复跑跨过原有温度门槛。新回归验证急救消耗饱食并保留小麦，下一次互动仍可烘烤。整包 gzip 2,007,346 B，最大 JS 315,223 B。生产日志见 `standard-chrome.log` 与 `standard-chrome-pressure-retry.log`。

**仍待验证**　实体触控与 GPU、玩家手动走位和反应时间、其他种子与三级订单分支。第 18 天袭击的排程通过存档回读，战斗超出本轮从新档到第 18 天黎明的范围。

---

# 12 月 3 日：三境跨浏览器与自然长档补验收

**任务与基线**　从 `ec9aaa4` 接续。补跑 Firefox、WebKit 和新档自然推进，重点检查日夜画面、Reduced motion、占辞、收集包、商队和神树。开工时已有三份仅换行的差异、未跟踪的 `mods/` 和四份任务上下文。

**复现**　新建种子 52 的 Cozy Hearth，白天采木、石、野果和针叶，完成 Forest Goods。Hearth Caravan 先交 Roadside lunch 和 Cookfire bundle，后者的鸡蛋和原先采得的种子可交 Homestead Kit。靠正常种植、水井补水和熬粥完成 Hot breakfast。每天到 Dragon Seismoscope 读取当日活跃占辞。第 6 天交火祭油、野生 Parijata 的黎明露水与小麦，领回树苗并种在 `(4,14)`。在营地修好 Stone Windbreak Hearth，保持火燃烧，用木材和水做和纸，再制 Ofuda。配合夜雾所得狐火尘完成 Snow Country Wards。收集两个 Dushuo Peach 的桃木芯、煤和石头，补齐 Emberland Relics。保存并重载，核对树龄、卷宗、蓝图和商队账本。

**验收**　相同空地在日间比夜间亮，夜间仍有可见细节。打开 F9 后切换系统 Reduced motion，夜间 Parijata 从变化画帧切为静帧。游戏内开关优先于系统设置，并在重载后保留。Firefox 的 Windows 无头配置走 Canvas；支持 WebGL 的验收浏览器还需通过指针照明及无重复上传测试。新档通过正常行动推进到第 17 天，并恢复三境圣所的三份奖励、三种传统的记录、三级商队奖励和成熟神树。

| 自然档游戏日 | 实际结果 |
| --- | --- |
| 1–3 | 第 1 天完成 Forest Goods 和首次 Hearth 交付。第 2 天完成 Homestead Kit。第 3 天观象仪达三级。 |
| 5–6 | 第 5 天首批 Hot breakfast 与火祭祭品入账。第 6 天完成 Sacred Fire and Dew，种植 Parijata。 |
| 8–12 | 第 8、11 天再交 Hot breakfast。第 12 天商队进入三级，完成风墙营火、和纸、Ofuda 和 Snow Country Wards，解锁鸟居。 |
| 15–17 | 第 15 天用露水换圣榕树苗并记录印度占辞，第 16 天记录日本占辞并完成 Emberland Relics 和圣所整组。第 17 天保存重载，确认 8 个占辞 ID、Hearth 的 8 次交付、三个子包和 `(4,14)` 的成熟 Parijata。 |

**实施与差异**　自然跑档借 Playwright 暂停真实时钟，再按游戏正常的最长 35 ms 步长调用更新并保留渲染与地图流送。移动、拾取、浇水、祭礼、捐献和商队结算使用现有输入或命令入口。库存、规则时间和解锁状态均由新档实际推进。预修复路线到第 17 天没有和纸；狐婚产物继续保留，风墙营火提供确定的 `2 Wood + 1 Water → 1 Washi Paper`。系统动效设置在运行时同步到当前页与 F9，显式开关保存在原有偏好键。相机滤掉 Reduce 状态下的震动和偏移。

```js
const canShake = shakeEnabled && !reducedMotion;
```

WebKit 的旧档占辞用例在首页与游戏页往返时曾卡在 `load`。写入测试存档改用同源 `/env.json`，返回游戏后等勘测数据就绪。Firefox 验证 Point light 的漫反射回退与 Diffuse 样品一致，同时保留法线和 48 项素材审计。

**门禁与日志**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`test:simulation`、`build`、`check:production`、`check:bundle`、`knip` 均通过。529 项单测、8 项模拟通过。整包 gzip 2,007,335 B，最大 JS 315,223 B。并行预跑时既有流场耗时断言超限，关闭浏览器负载后完整重跑通过，阈值原样保留。本机浏览器路径和日志位于 `.cache/portable-save-browsers` 与 `.cache/trimyth-resume/accept-*.log`。长档记录见 `accept-natural-final.log`。

最终生产构建的定向冒烟为 Firefox 13 项、WebKit 13 项、Chrome 14 项。Firefox 和 WebKit 各按配置跳过一个 Chromium 专用 WebGL 上下文丢失用例，Chrome 通过该用例。Firefox 验证 Canvas 回退，WebKit 和 Chrome 验证指针驱动的 Light2D。三者的 F9 神话漫反射及法线审计均通过。

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD/.cache/portable-save-browsers"
$env:E2E_BROWSER = 'webkit' # or 'firefox' or 'chromium'
pnpm exec playwright test myth-motion myth-progression myth-survival-loop omen-climate omen-instruments survival-light2d-showcase --timeout=90000 --workers=1
```

**仍待验证**　Ridge Caravan 的自然升阶、Standard 袭击压力下的资源节奏、各神树跨季种植、真机触控、物理 GPU 与长时间内存。自然档本轮记录了三传统各至少一条占辞。

---

# 12 月 3 日：中印日神话 07–08 第 99 号复审

**任务与基线**　复审 07 `6cc1f80` 与 08 `cf54e85`，以 07 前的 `22d3a2e` 统计改动范围。核对事务幂等、旧档读取、逐帧分配、贴图上传和包体。范围外的换行差异、未跟踪的 `mods/` 和四份任务上下文留在工作区。

**复现**　启动种子 52，打开营地收集包。阻断该存档槽的 `Storage.setItem` 后提交 Emberland Relics，结果旁会显示再次保存的提示。恢复写入后提交下一子包，重载核对奖励与已完成 ID。开启 Reduced motion 后，打开 F9 的 Mythology，搜索 `Vajra Rod`，切到 Point light。移动指针时样品明暗更新，已上传贴图继续复用。

**验收**　复审范围内 53 个新增或修改的 JS/TS 均少于 240 行。捐献失败保留当前标签页的进度，随后成功写入同一份进度和奖励。神树及雪洞复用稳定的光源，植物保留原有深度和生长状态，Canvas 在 Reduced motion 下使用恒定的光源亮度。F9 保留键盘操作、原素材分类和 WebGL 回退。

| 位置 | 发现 | 修复与验证 |
| --- | --- | --- |
| `campTechPanel.js` 的 `saveAndRefreshTech` | 捐献写档失败时提示显示在科技状态区 | 将提示附在捐献结果上。Chrome 先拒绝存档，再重试并确认奖励只结算一次 |
| `rendererSurvivalActors.js` 的 `addSurvivalActors` 与 `rendererWildlife.js` 的 `drawCultivatedPlant` | 每次绘制植物都会创建坐标和回调，缩放幼株还会创建一个回调 | 在 `WeakMap` 中复用排序条目，缩放直接写入画布。单测检查对象身份、排序深度和实时成长状态 |
| `lighting.js` 的 `syncSurvivalLight` 与 `ritualFacilityRuntime.js` 的 `ritualLightSources` | 神树和雪洞每次同步重建灯光描述，雪洞反复解析坐标 | 按树木对象或设施状态复用灯光描述，保留原有激活条件、坐标、色值和半径 |
| `lighting.js` 的 `applyLighting` | Canvas 回退忽略 Reduced motion 的亮度限制 | 在减少动态效果时保持恒定亮度，回归覆盖 Canvas 和 WebGL 上下文丢失 |

**复核摘录**

```js
bundles ??= createBundlePanel(deps, () => saveAndRefreshTech("bundleStatus"));
```

- 子包以 `completed` 阻止重复提交，背包容量门禁先于扣料与奖励提交。商队共用 `supplyLedger.lastDay`。观象卷宗使用每日 `omens.ledger`。神树分别保存 `lastWishDay`、`lastHarvestDay` 和 `lastDawnDropDay`。奇遇继续使用 `encounterProgress.spent`。缺少 `survival.myth` 的第 6 代开发档补齐空状态，正式第 3 代仍由原发布版路径读取。
- 静态 F9 样品保留原 Canvas 和法线，生产用例监测 600 × 288 预览的 `texImage2D`。指针改变照明时验证上传次数保持稳定。此次未增加依赖或放宽门禁。

**行数清单**　按 Git 文件实际行数计，含空行。08 删除的 `ritualFacilityArt.js` 无现存行数。

- 校验与核心　`auxiliary.ts` 101、`omens.ts` 55、`bundleMilestoneSystem.ts` 201、`machineGroupScheduler.ts` 64、`machineProcessing.ts` 187、`schemas/bundles.ts` 119。
- F9 与像素　`LightingAndAtmosphereSystem.ts` 163、`ShowcaseAudit.ts` 53、`ShowcaseCatalog.ts` 118、`ShowcaseFrames.ts` 70、`ShowcaseMythAssets.ts` 55、`ShowcaseShortcut.ts` 39、`TextureShowcaseOverlay.ts` 218、`MythFacilitySprites.ts` 87、`MythItemSprites.ts` 176、`MythTreeSprites.ts` 149、`MythWeatherSprites.ts` 77、`PaletteSystem.ts` 12、`mythSpriteBakery.ts` 89。
- Survival　`bundlePanel.js` 118、`campProjectsPanel.js` 172、`campTechPanel.js` 156、`ecologyContent.js` 107、`farmPlacement.js` 143、`folkloreRuntime.js` 155、`hudQuickbar.js` 215、`itemSprites.js` 80、`lighting.js` 235、`main.js` 78、`mythPixels.js` 94、`omenPanel.js` 204、`omenTraditionView.js` 112、`rendererFrame.js` 126、`rendererScreen.js` 94、`rendererStructures.js` 133、`rendererSurvivalActors.js` 171、`rendererWildlife.js` 101、`ritualFacilityRuntime.js` 114、`survivalAutomation.js` 68、`survivalEntryEnvironment.js` 146、`survivalLookupIndex.js` 160、`survivalTravel.js` 75、`timeAndWeather.js` 215。
- 规则与测试　`almanac.js` 238、`traditions.js` 77、`bundleBlueprints.ts` 19、`campProjects.ts` 201、`facilities.ts` 221、`myth-legacy-compat.smoke.spec.ts` 49、`myth-progression.smoke.spec.ts` 139、`myth-survival-loop.smoke.spec.ts` 167、`mythProgression.test.ts` 161、`survivalActorReuse.test.js` 127。

**定向回归**

```sh
pnpm exec playwright test myth-progression myth-survival-loop myth-legacy-compat survival-light2d-showcase --timeout=90000
```

**完整门禁**

```sh
pnpm fix && pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene
pnpm test && pnpm test:simulation && pnpm build && pnpm check:production && pnpm check:bundle && pnpm knip
pnpm exec playwright test myth- omen- survival-atlas-navigation survival-action-save-retry bundle-automation survival-season-events survival-light2d-showcase survival-frontier --timeout=90000 --workers=2
```

**测试结果**　静态门禁、529 项单测、8 项确定性模拟、构建、生产检查、包体和 Knip 通过。39 项 Chrome 生产冒烟一次通过，包括故障注入、种子 52 全链路和 F9 检查。依赖门禁核查 706 个模块和 2,636 条依赖，零违例。整包 gzip 从 2,007,146 B 到 2,007,270 B，最大 JS 315,223 B。日志见 `.cache/trimyth-resume/99-07-08-*.log`。

**仍待验证**　真机 GPU、长时间内存表现、Firefox/WebKit、新素材在自然长档中的可读性、三境占辞与商队的长档进度节奏。

---

# 12 月 3 日：中印日神话 08 像素素材、Light2D 与 F9

**任务与基线**　从 `6cc1f80` 接续，完成步骤 01–07 神话素材的程序化绘制、法线、F9 检视和生产浏览器回归。开工时已有仅换行的差异、未跟踪的 `mods/` 和任务上下文。现行第 6 代开发存档继续使用原世代，已发布的旧档继续使用原迁移路径。

**复现**　打开 `/survival.html` 并按 F9，选 Mythology，可以搜索 `Ashvattha Banyan`、`Sacred Ash`、`Vajra Rod` 或 `Indra's Downpour`。切换 Diffuse、Normals 和 Point light，移动鼠标观察明暗变化，再点 Check all。在设置中切换 Reduced motion 后，可比较神树、纸垂、狐火和天象表现。生产浏览器使用种子 52 的定向存档走雪洞献食、太平缸灭火、祭坛输入和箱中收灰，然后重载核对状态。

**验收**　6 种神树各含昼夜状态，5 座设施各含两种展示状态，9 件装备、12 种材料和 5 种天象合计 48 项 F9 条目。游戏和检视台使用同一套 Canvas 画帧。法线由原有烘焙与关联函数生成，首帧尺寸和逐像素 alpha 一致。神话天气在 Reduced motion 下使用静态或低频效果。F9 对未变的贴图跳过 GPU 上传。

**实现摘录**

```ts
if (paint(rows, page, reduced ? 0 : tick)) waitingUpload = true;
```

- `mythSpriteBakery.ts` 按 ID、状态和有限帧数缓存画布。`finish()` 统一烘焙并关联法线，Survival 世界绘制与 F9 共用缓存。
- `mythPixels.js` 从已有设施、结界与民俗天气状态派生画面。箱子与祭坛的自动化仍由既有规则结算。
- 缺 `survival.myth` 的第 6 代存档通过原读档逻辑补齐。用发布版第 3 代的独立用例覆盖正式旧档迁移。第 5 代开发存档沿用交接中的弃用约定。

**测试**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`test:simulation`、`build`、`check:production`、`check:bundle`、`knip` 均通过。528 项单测、8 项确定性模拟通过。Chrome 的 39 项用例分两次完成，初跑 38 项通过，雷击用例改用同种子无缸／有缸对照后定向重跑通过。F9 的 48/48 对贴图审计、指针照明、Canvas 回退和 WebGL 上下文丢失均通过。整包 gzip 2,007,146 B，最大 JS 315,223 B。日志在 `.cache/trimyth-resume/08-*.log`。

**仍待验证**　物理 GPU 与触控设备、Firefox/WebKit、本轮素材在完整自然长档中的夜间可读性。

---

# 12 月 3 日：中印日神话 07 占辞、收集包与商队

**任务与基线**　从第 99 号复审提交 `22d3a2e` 接续。第 07 阶段扩展四象观象录、三境神木与古仪收集包及两条商队。既有换行差异、模组生成文件和任务上下文都留在工作区。现行游戏仍使用第 6 代世界与原开发存档世代。

**复现**　建种子 52 的 Survival 世界，将仪器升级到二级与三级，使用 **Field book → Observation book** 筛选术录。完成 Wildwood Gatherers 后，打开营地 **Bundle milestones**，在 Three Traditions Sanctuary 的各子包中任选三种指定材料。完成 Sacred Fire and Dew 后，用石材快捷栏选 Baoli Stepwell 建造。任选商队完成五次投递后，逐日查看其三级轮换。选中成品后按 R 查看包组及商队来源。

**验收**　原 32 条占辞逐条保留。新增印度和日本各 8 条，各域有一吉一凶，并参与原有种子抽签和观象记录。原域精通和请签耗食优惠按中国原卷宗统计。中卷宗完备时每天第一条接受的凶兆额外给 1 点 Resolve，印卷宗让营火耗材减 10% 并减免每十批的其中一批火祭祭品，日卷宗在雾、雪或夜间加 6% 移速。

**收集与订单**　每个子包即时结算奖励，包满时回滚本次扣料与进度。印度子包解锁火祭坛和冷泉井，日本子包解锁鸟居。修复营地水井也可解锁冷泉井。整组完成后采集加快 5%，营地有耐久的设施每日黎明恢复 8 点。两支商队各增加 3 张三级订单，奖励含圣榕与木灵杉树苗。

**占辞出处**　新条目使用短句意译，游戏中每条注明出处与勘测线索。[《梨俱吠陀》火神颂](https://en.wikisource.org/wiki/The_Hymns_of_the_Rigveda/Book_1/Hymn_1) · [《广集》第 21 章](https://www.wisdomlib.org/hinduism/book/brihat-samhita/d/doc228922.html) · [《毗湿奴往世书》第二卷](https://press-files.anu.edu.au/downloads/press/n8264/html/book02.xhtml) · [《古事记》天岩户](https://en.wikisource.org/wiki/Kojiki_%28Chamberlain%2C_1882%29/Section_16) · [奈良县立万叶文化馆](https://manyo-hyakka.pref.nara.jp/db/detailLink?cls=db_manyo&pkey=1418) · [上越市雪国农谚](https://www.city.joetsu.niigata.jp/uploaded/attachment/242248.pdf#page=4)

**实现摘录**

```ts
if (bundle)
  return progress.completed.includes(bundle.id) ? undefined : bundle.name;
return progress.unlocked.includes(group.id) ? undefined : group.name;
```

- 观象录首次记录某一条目时替换 `omens.records` 对象，按对象复用卷宗统计。凶兆的每日额外 Resolve 使用该日原有的 ledger。
- 印度卷宗的火祭节省次数记录在 `FacilityState.offeringsPaid`。免料批次以 `offeringWaived` 区分，拆除时不会返还未投入的原料。
- 既有收集包继续以组进度解锁。新蓝图读取各自的 `completed` 子包 ID。商队继续共用每日一次的投递账本。

**测试**　原 32 条经基线逐条比对。`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`test:simulation`、`build`、`check:production`、`check:bundle`、`knip` 均通过。528 项单测、8 项确定性模拟、13 项 Chrome 生产冒烟全过。Chrome 覆盖卷宗筛选和原文链接、子包即时解锁后建造、三级订单交付、奖励反查、重载与原有存档失败重试。整包 gzip 2,002,873 B，最大 JS 315,223 B。日志位于 `.cache/trimyth-resume/07-*.log`。

**仍待验证**　全程自然采集齐 48 条占辞及商队与神树的长档经济节奏。新增交互的真机与 Firefox/WebKit 待验收。

---

# 12 月 3 日：中印日神话 05–06 复审

**任务与基线**　05 设备为 `cb66418`，06 设施为 `48b264b`。本轮复审针对这两个阶段，包含模块拆分、热源复用、存档失败提示与对应回归。原有的范围外换行差异、模组生成文件及 4 份任务上下文留在工作区。

**复现**　按下方 06 的种子 52 路径验证火祭坛、冷泉井和鸟居。打开 `myth-equipment.smoke.spec.ts`，用浏览器阻断当前存档槽的 `Storage.setItem`，再切换油灯，查看重试提示。用 `survival-frontier.smoke.spec.ts` 检查已发布第 3 代世界的坐标及进度。

**验收**　05–06 触及的所有 JS/TS 文件少于 240 行。法线与 VFX 接口沿用原约定。覆盖层、设备热交换、备选祭品、鸟居到期日和正式版存档进度保持同步。当前标签页保留失败操作的内存状态，并明确提示重新保存。

| 核查位置 | 发现与处理 |
| --- | --- |
| `core/schemas/myth.ts` | 243 行。将设施参数校验移到 `mythFacilities.ts`，公开注册表保留。 |
| `core/survivalCouplingSystem.ts`、`survival/survivalPressure.js` | 分别为 263、250 行。提取携带物品的热交换，建筑热源复用按地图格缓存的炉灶数据。 |
| `survival/CoverageDataLayer.js` | 255 行。拆出区域与结界的绘制，原视窗失效条件保留。 |
| `survival/mythGearRuntime.js`、`survival/farmActionDispatch.js` | 主动使用和常规地块动作忽略了保存返回值。接入已有的存档重试提示。 |
| `core/machineProcessing.ts`、`systems/myth/mythState.ts` | 核对满箱、实际祭品返还、未供奉鸟居和缺少神话节点的旧档。沿用 06 的保存字段。 |

**源码摘录**

```js
run.say(withSaveWarning(message, run.writeSave()), "cue");
```

**验证**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:bundle`、`knip`、`test:simulation` 和 `check:production` 均通过。单测 523/523，模拟 8/8。Chrome 生产构建 16/16，覆盖自动化、主动装备、快捷栏、第 3 代正式档重载、新地图和存档失败重试。整包 gzip 由 1,997,794 B 调整至 1,997,921 B（+127 B），最大 JS 维持 315,223 B。浏览器日志在 `.cache/trimyth-resume/99-chrome.log`。

**仍待验证**　真机长档、触屏操作手感、结界战斗节奏，以及 Firefox 和 WebKit 的新增设施路径。

---

# 12 月 3 日：中印日神话 06 营地自动化与结界

**任务与基线**　以 05 提交 `cb66418` 为基线，把火祭坛、阶梯冷泉井和鸟居接入 Survival。原有的换行差异、模组生成文件和 `task6-context.md` 至 `task9-context.md` 留在工作区。

**复现**　新建 Survival 种子 52。用木地板把火祭坛连到进料箱和出料箱。向进料箱放酥油，或放小麦与干药草。等 12 秒后查看出料。修复营地水井后，用石材快捷栏选择 Baoli Stepwell，在营地附近建造。把两座 Torii Ward 放在相距 3 至 8 格的位置，各交一张 Ofuda，按两次 G 查看影响范围。

**验收**　祭品整组扣除，拆除时退还已扣的配方材料，满箱时可在祭坛手取圣灰。运行时祭坛提供六格暖光和理智恢复。冷泉井自动补水，暑季降低周围气温并为携带的 Frost Crystal 充能。鸟居各自维持 11 天，重载后仍沿用保存的到期日。

**实现摘录**

```ts
const cost = recipe.alternatives?.[state.offeringIndex ?? -1] ?? recipe.cost;
for (const [id, count] of Object.entries(cost)) add(loot, id, count);
```

- `agni_altar` 沿用自动化设施的 `process` 类型。祭品、产量与耗时由生存配方表和设施表定义。现有增量泛洪负责木地板改动。
- `mythAutomation.ts` 用经过校验的神话状态计算冷泉井范围和鸟居区域。两座都处于供奉期时，通道使夜袭者、暗影敌人和百鬼雾中的敌人减速并周期受伤。未供奉的鸟居写入 `wardExpiresDay: 0`，读档接受该值。

**测试**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:bundle` 和 `knip` 均通过。单测 523/523，Chrome 生产构建冒烟 9/9。首轮浏览器用例发现未供奉鸟居无法读档、领取圣灰时缺少库存图标，两项均修复并复验。整包 gzip 1,997,794 B，最大 JS 315,223 B。日志位于 `.cache/trimyth-resume/`。

**仍待验证**　真机长档中的祭坛恢复速率、暑季降温体感、结界中的敌人节奏和画面可读性。

---

# 12 月 3 日：中印日神话 05 神话装备与主动器物

**任务与基线**　基于 03–04 的 99 提交 `7e1eea7` 接入九件装备、配方、快捷栏、气候与存档。用户要求在此处打包交接。步骤 05 的源码、数据、测试和交接文档尚未提交，步骤 06 尚未开工。原有工作区换行、模组和任务上下文留在工作区。

**复现**　新建 Survival 种子 52，获得或按测试夹具预置 Agni's Diya 与一份 Homa Ghee。快捷栏选中油灯，右键点燃，保存重载，检查耗油与点亮状态。雷杵可开矿与右键放电，羽扇右键灭火扒开浓雾，晴天娃娃右键切换次日的降雨权重。

**验收**　装备沿用库存、配方和快捷栏，状态通过 `survival.myth.equipment` 与 `weatherBias` 保存。晴天娃娃只改变普通天气权重，日历排程灾害保持。被动装备所持库存和主动器物的消耗、充能与冷却受同一套规则约束。新增配方和蓝图追加到原列表后，原有的默认快捷栏选项仍按旧顺序展示。

**实现摘录**

```js
case "mythUse":
  activateMythTool(heldQuickItem()?.key, cell);
  return;
```

**验证**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:bundle` 和 `knip` 通过，共 520 项单测。Chrome 最终定向冒烟 7/7，已复跑蓝图顺序回归。整包 gzip 1,995,072 B，最大脚本 315,223 B。验证后更新了两份交接文档。

**仍待验证**　真机快捷栏操作，以及雷杵范围控制、狐火辨伪和羽扇在多种地形中的手感。恢复会话后先核对 05 补丁并独立提交，再做 06。

---

# 12 月 3 日：中印日神话 03–04 的 99 号精简

**任务与基线**　从 `e1890b2` 审查设施、天象、地图选点和相关生存接线。原工作区换行差异、模组和任务上下文文件仍在提交范围之外。

**复现与验收**　依序跑门禁，并复核太平缸建造与重载、民俗天气重载。拆出的模块维持原输入、存档和返回值。所有本轮触及的 JS/TS 功能文件少于 240 行。

| 发现 | 修改 |
| --- | --- |
| 遗址规划文件混合宏区选点与单个遗址落位 | 将盖章与局部道路检查移动到 `encounterPlacement.ts` |
| 群系文件同时保存静态群系和计算规则 | 拆出 `survivalBiomeCatalog.ts`，保留原导出 |
| 手部交互和玩家更新混入长段休息、地表速度计算 | 拆出 `survivalRest.js` 和 `survivalTravel.js` |
| 冰钓文件同时负责背包交换，覆盖预览重复拼半径元数据 | 拆出渔获交换并共用覆盖半径 |
| 狐嫁光源逐帧构造相同的坐标和色值 | 按世界与游戏日缓存两盏灯的光源参数 |

**实现摘录**

```js
const preview = held && coverageRadius(held);
const travelSpeed = survivalTravelSpeed(run, previousX, previousY);
```

**验证**　类型、格式、依赖、数据、卫生、516 项单测、生产构建、包体和 Knip 通过。Chrome 2/2，覆盖太平缸与民俗天象重载。整包 gzip 1,992,149 B，较 04 增加 80 B，最大脚本 315,223 B。

**仍待验证**　自然天象的数值节奏、地图通关手感和实体触屏。

---

# 12 月 3 日：中印日神话 04 民俗天象、奇遇和第 6 代

**任务与基线**　从 03 提交 `898badd` 接入五种合成音效天象、六类奇遇和第 6 代原生生成。四象古仪仍在同一功能分支。工作区保留原有的换行差异、模组与任务上下文。

**复现**　新建 Survival 种子 52，确认存档为 `g6-52`。按 `tests/e2e/myth-weather.smoke.spec.ts` 的夹具恢复太阳雨。世界新遗址包括 Jingwei's Shoal 和 Hanba's Withered Staff。前者产息壤，后者在暑季交水后给火浣丝。狐嫁轨迹、双生潭、营火异响与雪女为情境交互，按 E 结算。

**验收**　第 6 代先固定原有遗址再放置新增遗址。第 4、8 天排程灾害保持优先。奇遇奖励和每日天象在重载后保持，旧开发档沿用项目的可丢弃策略。御札配方和息壤材料获取随此步开放。

**实现摘录**

```js
const folklore = tickFolklore(day, before, newSecond);
plan = planEncounters(seed, read, additions, generation, plan);
```

**验证**　类型、格式、依赖、数据、卫生、516 项单测、生产构建、包体和 Knip 通过。生产 gzip 1,992,069 B，最大脚本 315,223 B。Chrome 3/3，覆盖第 6 代太阳雨回读、种子 52 四象步行远征和第 8 天干雷暴。

**仍待验证**　所有低概率异象的自然出场节奏、狐狸路线的辨识度、真实移动设备，以及第 6 代新地标的长档探索体验。

---

# 12 月 3 日：中印日神话 03 救命设施

**任务与基线**　从精简提交 `e431db6` 落地横手雪洞、太平缸和息壤地基。既有的换行差异、模组及任务上下文未纳入提交。

**复现**　新建 Survival 种子 52。石材手持时在蓝图中选 Taiping Fire Vat，建造后用水壶右键注水。周围有明火时观察灭火与剩余水量。雪洞在冬季或暴雪的雪地上使用煤炭或木材建造。站近雪洞可避寒，按 E 提供食物供奉，满足休息条件时可休息到破晓。息壤入口用夹具验证，精卫奇遇投入 04 时开放获取。

**验收**　旧第 8 天干雷暴试验无太平缸时仍照常点火。太平缸单次用水处理半径内明火，并复用元素网格的蒸汽和水层。雪洞暖炭、太平缸水量和息壤地块随世界保存。息壤避免泥地减速并减缓农田蒸发。

**实现摘录**

```js
startRitualFacility(survival, chosenPlan, x, y, DAY_SECONDS);
respondToVatFires(run, events);
```

**验证**　类型、格式、依赖、数据、卫生、513 项单测、生产构建、包体及 Knip 通过。生产 gzip 1,988,489 B，最大脚本 315,223 B。Chrome 首轮 7 项周边回归通过，太平缸实玩暴露未注册音效。复用 `frost` 音效后，太平缸实玩与第 8 天干雷暴定向复跑 2/2。

**仍待验证**　第 6 代真实奇遇产出与息壤铺地连贯实玩、雪洞真机手感及最终专用美术。

---

# 12 月 3 日：中印日神话 01–02 的 99 号精简

**任务与基线**　以步骤 02 提交 `023048b` 为基础，对 01–02 修改过的源码执行 99 模板，按职责拆分长文件并检查帧循环、存档和包体。工作区另有未入提交的原有换行差异、模组和任务上下文。

**复现与验收**　运行全量门禁，并用 Chrome 运行两个神话冒烟和生存覆盖冒烟。旧的保存、植物序列化、蓝图、局部生长和区域验证入口应给出相同结果，所有本轮触及的功能源码少于 240 行。

| 发现 | 修改 |
| --- | --- |
| 数据校验 297 行、包含 Adventure 地图和人物校验 | 将 Adventure 专用引用校验移至 `adventureWorldReferences.ts` |
| 存档编解码 257 行、同时初始化新世界 | 新世界状态由 `newSurvivalWorld.js` 创建，保留原存档入口 |
| 植物规则 281 行、同时编解码植物数组 | 由 `plantPersistence.ts` 编解码，数组顺序和导出保持 |
| 夜袭生成 290 行、同时构造入口路线 | 入口选择放入 `raidApproach.ts`，保留公共函数 |
| 覆盖、农具和生存状况文件接近上限 | 拆出覆盖栅格填充、浇水和状态效果，保留现有调用 |
| 生长查询重复创建坐标，未成功的神树互动会初始化进度 | 植物缓存坐标与群系，成功发奖或改变状态时才创建进度 |

**实现摘录**

```js
const { localPlantGrowth, sampleFrontierVisits } = createLocalPlantGrowth(run);
export { deserializePlants, serializePlants } from "./plantPersistence";
```

**验证**　类型、格式、依赖、数据、卫生、510 项单测、生产构建、包体预算和 Knip 通过。Chrome 3/3，包含新档回读、神木保存、覆盖视图和箱子交互。生产 gzip 1,986,362 B，较 02 增加 540 B，最大脚本仍为 315,223 B。所有本轮功能源码均少于 240 行。

**仍待验证**　第 6 代新内容的完整远征和实体触屏。步骤 03 接入救命设施时继续沿用此轮拆出的覆盖和浇水入口。

---

# 12 月 3 日：中印日神话 02 神树生态

**任务与基线**　从 01 提交 `a89d003` 落地六种神树的生态与 Survival 接线。功能分支继续采用四象古仪基线。其余原有的换行、模组和任务上下文文件留在工作区。

**复现**　运行 `pnpm build`。在 Survival 中创建种子 52，按 `tests/e2e/myth-trees.smoke.spec.ts` 的方式放置成年松树夹具。把注连绳配到快捷栏，在朝向成年松树时按 E。保存并重载，检查注连木、库存扣除和影响覆盖。原生选点测试使用第 6 代夹具，生产入口当前创建第 5 代世界。

**验收**　扶桑在日间融雪并加速作物，波利质多夜间发光和恢复理智，破晓掉露受当天账本保护。圣榕提供避雨与单日供奉，度朔桃木削弱范围内的暗影移动。注连木的转化和护场跟随植物登记持久化。木灵记录周边伐木，控制再生奖励、雾中移速与供果平息。注连绳配方随 02 提前开放。

**实现摘录**

```js
tickSacredTrees(day, before, newSecond);
if (item === "shimenawa" && consecrateTree(survival, plant)) {
  invalidateSacredTrees(plantRegistry);
  // 更新障碍、界面和存档。
}
```

**验证**　`pnpm fix`、`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`（510/510）、`pnpm build`、`pnpm check:bundle` 和 `pnpm knip` 通过。生产 gzip 1,985,822 B，最大脚本 315,223 B。Chrome 两项神话冒烟通过。01 的补充浏览器回归另有 11 项通过。

**仍待验证**　第 6 代原生步行路线、怪物在结界附近的路径表现、长时间区块流送和专用美术。此步的浏览器用例验证人工放置的成年松树和保存重载。

---

# 12 月 3 日：中印日神话 01 数据与存档基座

**任务与基线**　按 TriMyth 提示词顺序交付 01。在独立分支 `codex/emberwood-trimyth` 建立经确认的四象古仪基线 `9d553f3`。此步独立提交四张神话表、目录 ID、共享校验、R/U 来源和存档接线。工作区另有原有的换行差异、`mods/` 和任务上下文文件。

**复现**　运行 `pnpm build` 后用 Chrome 打开 Survival，创建种子 52，保存并重载。当前仍创建第 5 代世界，新档记录 `survival.myth.version = 1`。运行 `pnpm validate:data` 可复核浏览器使用的同一套校验。

**验收**　四张表的字段、枚举、数值、唯一 ID 和跨表引用受校验。配置中的来源随运行时注册进入既有 R/U 索引，当前界面没有新增可合成物品。新档应保存并恢复神话状态，导出文件与 RLE 仍使用已有格式。任务范围采用新开档，后续可在原生生成规则齐备时启用第 6 代。

**实现摘录**

```js
data.myth = readMythState(data.myth);
indexMythSources(index, registeredTreeIds, registeredEncounterIds);
```

**验证**　`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`（506/506）、`pnpm build`、`pnpm check:bundle`、`pnpm knip` 通过。生产 gzip 合计 1,982,620 B，最大脚本 315,223 B。Chrome 通过新档回读和种子 52 四象远征。新档用例首次在离页自动保存前写夹具，调整时点后单独复跑通过。

**仍待验证**　后续各切片首次开放内容时应提供可用图标、实际取得路径和对应 R/U 数据。站点之外的情境奇遇需由 04 注册来源。第 6 代原生点和完整神话循环在后续验证。

---

# 12 月 3 日：合并四象古仪

**任务与基线**　将 `Emberwood-four-instruments-source.zip` 中基于 `27ea936` 工作树的四象古仪补丁合入当前 `main` 的 `627b94e`。合并结果留在工作区，尚未提交。更新 Survival 入口、规则、数据、测试与指南。两份交接文档在各自分支均有更新，本节记录合并结果，下面保留 F9 与存档修复的原记录。

**复现**　在仓库根目录运行 `pnpm --dir src/frontend dev --host 127.0.0.1 --port 5173`，打开 Survival，创建种子 52 的世界。按 O 打开 Field book，在营火旁建造 Dragon Seismoscope。读线索后沿地图走到不同位置按 J 取样，辨认真碑、验缝和拓印，回营陈列铜龙首。保存并重载，在营地检查陈列和记录。[详细玩法](FOUR_INSTRUMENTS_ZH.md)

**验收**　检查四种古仪绘制、断碑远征、旧档载入、燥风通路奖励防重领、调查记录回读。回归 F9 检索、存档写入重试及 Adventure 手册。核心规则仍可在 Node 测试，浏览器保存继续复用原有世界快照。

**实现摘录**　`survival/main.js` 在入口装配古仪，保留文件顶部的 `@ts-check` 和原 F9 安装调用。测绘、占辞以及物候规则位于 `systems/omens/`，三张 `omen*.json` 提供数据。古仪进度通过 `survival.omens` 随世界持久化，调查 ID 和奖励账本约束重复结算。

```js
const survey = installOmenSurvey(run);
run.update = (dt) => {
  if (run.survival) survey.sync();
  updateWorld(dt);
};
run.draw = () => {
  drawWorld();
  survey.draw();
};
```

**测试记录**　`pnpm typecheck`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`（503/503）、`pnpm build`、`pnpm test:simulation`（8/8）、`pnpm check:production`、`pnpm check:bundle` 和 `pnpm knip` 全部通过。流场耗时断言在与浏览器并行时曾超限，独立复跑通过。Chrome 生产回归 23/23，覆盖四项古仪用例，以及 F9、存档重试、冒险手册、生存旧档和键盘操作。

**仍待验证**　实体触屏、屏幕阅读器与长时间远征的帧率及手感。

---

# 12 月 3 日第 10 批：F9 材质与光照检视器

**任务与基线**　基线 `27ea936`，包含前九批本地验收成果，保留工作区其他修改。只改善现有检视器的键盘起点、翻页、名称过滤和开关状态，不改光照、材质、存档或游戏数值。

**复现与验收**　打开 Survival 的 F9 检视器。首次焦点在 Asset category；翻页按钮按实际边界启用，抵达边界时把焦点留在仍可用的翻页按钮；在现有类别中按名称查找，忽略大小写和首尾空格并显示无结果；营火、雨、雷暴、寒冷按钮公布并同步实际开关状态。原有 859 组贴图成对核查仍可运行，Canvas 回退和上下文丢失回归通过。

**实现摘录**　导航仅筛选当前类别的已构建条目，审计仍遍历完整目录。环境按钮的 `aria-pressed` 与原模拟状态同时更新。格式化后 `TextureShowcaseOverlay.ts` 222、`ShowcaseAudit.ts` 48、`ShowcaseEnvironment.ts` 39、生产入口测试 88 行。

**验收**　旧版 4 处确认；新生产版 Chrome 17/17、495 项单测、8 项模拟及全部门禁。参考 [Godot 资产库筛选](https://github.com/godotengine/godot-docs/blob/master/community/asset_library/using_assetlib.rst) 与 [W3C 对话框焦点与键盘交互](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)。

**PR 复核**　以 GitHub main 的 `8359416` 建立隔离工作区。495 项单测、8 项模拟、13 项 Chrome 检视器和 Light2D 回归、生产构建与完整门禁通过。

**仍待验证**　实体触屏、不同屏幕阅读器和长时间性能未实测。

---

# 12 月 3 日第 9 批：物品操作写档失败时可恢复

**任务与基线**　隔离基线 `9b9ad15`，验收期间独立工作提交为 `7a2205d`，已核对其变更内容与快照一致。保留其余八批与独立改动，不更改玩法或存档。

**复现与验收**　在一次性种子 52 中，只拦截当前存档键，分别实际使用绷带、交换旧铜铃、从箱里取木材、修改快捷栏。失败时说明变更只在当前标签，提示恢复存储后再保存，旧检查点字节保持原样。解除拦截后无需重复动作，点 Save 和重载能保留 HP 3→5、消耗一条绷带、一只铃兑 2 铜、转移 4 木以及快捷栏 Stone，不重复支付或增发。

**实现摘录**　只在原有 `writeSave() === false` 时加提示，不改成功音、绘制、焦点或结算顺序。格式化后：`farmCareAndFood.js` 204、`iceFishingActivity.js` 237、`InventoryCraftUX.js` 236、`campPackUi.js` 202、浏览器测试 139 行。

**验证**　旧版四项均实际操作后缺少写失败提示；新版 Chrome 15/15、495 项单测、8 项模拟及其他验收通过。参考 [Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/io/SaveIO.java) 和 [WHATWG Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html#dom-storage-setitem)。

**PR 复核**　以 GitHub main 的 `59ad45f` 建立隔离工作区。495 项单测、8 项模拟、两项存档回归套件的 9 个 Chrome 用例和完整构建门禁通过。

**待验**　未在真机上填满浏览器存储或使用屏幕阅读器。测试未使用玩家存档。

---

# 12 月 3 日第 8 批：Survival 地标操作回执

**任务与基线**　基线 `9b9ad15`，基于本地已交付七批和独立精简。保留地标坐标、路线、保护规则、存档结构及操作顺序，只在原 Journey log 发布可读结果。

**复现与验收**　种子 52 的出生位置 (5, 16)。添加 The ferry 时确认名字与位置；在同一格切换 Mine → Temporary camp 时提示改了哪两个类型，保留同一条标记；删除当前标记时明确说明已回到营火路线并保留目标控件焦点；从下拉框选另一目的地时提示正在追踪的目标，不建立额外标记。

**实现摘录**　`inputMapControls.js` 将真实的地标状态交给既有 `setMessage`，只说本次动作结果，不承诺存储成功。门面方法与返回键不变。格式化后：`inputMapControls.js` 89 行，`survivalEntryLaunch.js` 171 行，`survivalBatch5a.test.js` 229 行，生产入口测试 86 行。

**验证**　旧版四处均复现没有回执；新版 Chrome 13/13 含跨区、键盘、模拟触屏、旧代世界与读回，495 项单测、8 项模拟及其他门禁通过。参考 [Cataclysm-DDA 地图记录](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/overmapbuffer.cpp) 和 [Luanti HUD 文档](https://github.com/luanti-org/luanti/blob/master/doc/client_lua_api.md)。

**待验**　没有额外做实体设备、屏幕阅读器或远距离路线长期测试。

---

# 12 月 3 日第 7 批：演员渲染队列复用

**任务与基线**　基线 `9b9ad15`，保留已交付的 Light2D 和其余本地优化。仅复用每帧演员队列、敌人绘制条目、玩家绘制条目、Y 轴比较函数，不改变深度排序、受伤缩放、燃烧显示或 VFX。

**复现与验收**　在隔离种子 52 的真实生产入口加载一只夜袭敌人，暂停后检查 30 次正常渲染排序。旧版四组各有 30 个不同引用；新版每组都是 1 个。另用单测切换生存时间、更换玩家引用、移除敌人、切到 Adventure，确认不使用旧数据并保持同深度顺序。原有体验在 F9、灯光、Canvas 回退浏览器回归中检查。

**实现摘录**　每帧重置队列长度并重新按 `a.y - b.y` 排序；敌人的可复用绘制条目按对象身份用 WeakMap 保存，仍在绘制时读取本帧属性。格式化后渲染模块 80 行，新增单测 90 行，浏览器测试 93 行。

**验证**　Chrome 13/13、495 项单测、8 项模拟及全部其他验收门禁。原有流场计时用例首跑超阈值，保持测试和阈值不变完整重跑通过。参考 [Phaser Group 对象复用](https://github.com/phaserjs/phaser/blob/v3.90.0/src/gameobjects/group/Group.js) 和 [PixiJS 容器排序](https://github.com/pixijs/pixijs/blob/dev/src/scene/container/container-mixins/sortMixin.ts)。

**待验**　只统计这四种引用，不外推帧率、JS 堆或长局表现；未读取玩家存档。

---

# 12 月 3 日第 6 批：Light2D 省去不变光源的更新

**任务与基线**　基线 `9b9ad15`，叠加本地已交付各批和其他工具的光照合并。只减掉 Phaser 3.90.0 光源无变化时的重复 setter，不改灯光选择、可见半径、脉动、贴图上传或 Canvas 回退。

**复现与验收**　从真实 Survival 生产入口选择种子 52，暂停并等待镜头稳定。测量连续 30 个已发生的 WebGL 渲染帧，确认场内仍有活跃灯光。旧版环境色写入 30 次、灯光着色 60 次、位置/半径/强度合计 180 次、显隐 240 次；新版四组皆为 0。移动镜头时位置继续更新；检查 F9 贴图、强制 Canvas、模拟 WebGL 丢失、地形重用和保存。

**实现摘录**　环境色和池槽颜色只在 RGB 整数变化时写入；对光源当前坐标、半径、强度及可见性逐项比较。变化的值仍按原顺序更新。Phaser 的环境色/灯光着色 setter 都会调用产生临时数组的 RGB 转换；实测省去相应 90 次转换，没有实测 GC 或帧率。

**验证**　`LightingAndAtmosphereSystem.ts` 160 行、浏览器回归 143 行。光照专项 Chrome 9/9。另一个既有地形测试的 5 秒走位时限在新旧包都触发；只在临时诊断把等待放到 12 秒，新旧均通过原跨区与缓存计数断言，未改仓库测试。494 项单测、8 项模拟和其余门禁通过。参考 [Phaser 3.90 灯光管理器](https://github.com/phaserjs/phaser/blob/v3.90.0/src/gameobjects/lights/LightsManager.js) 和 [Light setter 源码](https://github.com/phaserjs/phaser/blob/v3.90.0/src/gameobjects/lights/Light.js)。

**待验**　不把暂停场景的调用计数推算成真实帧率、硬件提升或活动场景的等同降幅。未做整局跑图或物理真机。

---

# 12 月 3 日第 5 批：世界文件取消、冲突与导出恢复

**任务与基线**　基线 `9b9ad15`，保留当天前四批和其他工具已验收改动。仅修改 Survival 世界文件界面与对应生产入口测试。不改文件格式、校验和、存档键或覆盖确认规则。

**复现与验收**　用隔离种子 52 导出临时 JSON。取消导入时回到文件输入；本地世界在预览后被改写，确认时关闭不可再用的旧预览，保留更新后的检查点；旧文件的异步读取失败晚到时不覆盖较新的有效预览；拦截 active 世界的写入后，导出不产生旧进度文件，并明确提示处理浏览器存储再重试，恢复写入后下载带校验和的文件。

**实现摘录**　过期异步结果只在 `dialog.open && selected === choice` 时能更新状态。跨标签冲突通过内部错误类型让确认失效；其他保存错误仍允许原位重试。Biome 格式化后 `survivalWorldFiles.js` 142 行、浏览器测试 145 行。

**验证**　四处旧版缺口均复现；新版 Chrome 11/11，494 项单测、8 项模拟及完整验收门禁通过。参考 [Excalidraw 的覆盖确认](https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/App.tsx) 和 [Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/io/SaveIO.java)。

**待验**　未在真实设备重现操作系统配额问题或运行屏幕阅读器。测试只使用一次性档。

---

# 12 月 3 日第 4 批：Survival 按键交给正确的控件

**任务与基线**　基线 `9b9ad15`，保留当前三批和独立精简。Survival 的全局键盘监听原本抢占了聚焦按钮上的 Space，以及地图下拉框的字母选择。

**复现与验收**　种子 52，用 Space 激活 Pause、Pack 或 Save；旧版三项都没有执行控件动作。地标类型选择从 Mine 开始按 T，旧版打开 Technology，新版选择 The ferry，仍可用 Space 标记。暂停后 Escape 可继续，背包内 I 仍可关闭，保存可重新创建实际检查点。

**实现摘录**　游玩时原生 Select 在菜单热键前保留浏览器默认操作。Space 在普通按钮上保留原生激活；原有游戏画面输入、蓝图例外及按下型触摸控件不变。另用真实键盘事件证明焦点离开控件后，游戏仍接管 Space。格式化后 `inputKeyboard.js` 137 行，新增浏览器测试 96 行。

**验证**　旧版 4 项复现，1 项原有游戏输入对照通过。新版 Chrome 17/17；494 项单测、8 项模拟与全部验收门禁通过。参考 [Godot 控件输入派发](https://github.com/godotengine/godot/blob/master/doc/classes/Control.xml) 和 [W3C 按钮键盘交互](https://www.w3.org/WAI/ARIA/apg/patterns/button/)。

**待验**　未测物理移动设备、不同键盘布局或屏幕阅读器。未改存档格式、VFX 或玩法数值。

---

# 12 月 3 日第 3 批：背包面板保留未变化的 DOM

**任务与基线**　基线 `9b9ad15`，叠加本地已验收的存档、背包和批量制作改动。只减少 Survival 背包四个独立列表的无效写入，不改变游戏数值、事件、顺序或可访问名称。

**复现与验收**　在隔离种子 52 的营地打开箱子，选中缺料配方的预览，然后把箱子自动化角色从 Input 改为 Output。观察库存汇总、配方控件、箱内物品、配方耗材四区的顶层节点。界面内容未变时保留身份，实际拿出木材时两边库存仍立即更新，并保存正确数量。

**实测**　旧生产包分别移除 11、27、1、1 个节点，合计 40；新构建相同操作分别为 0，四区节点保留。仅测这四区的节点重建，不代表全界面零更新或帧率提升。

**实现摘录**　`paintPackMarkup` 用弱引用按容器比较最后一次生成的标记；仅在标记变化时执行 `container.innerHTML = html`。外部交互仍由原有委托和状态管理负责。格式化后：`InventoryCraftUX.js` 233，`campPackUi.js` 200，`craftIngredientTray.js` 24，`paintPackMarkup.js` 7，`paintStorageContents.js` 15，浏览器测试 113 行。

**验证**　Chrome 16/16，494 项单测、8 项模拟和全部生产门禁通过。参考 [Preact diff](https://github.com/preactjs/preact/blob/master/src/diff/index.js) 和 [Snabbdom patch](https://github.com/snabbdom/snabbdom/blob/master/src/init.ts) 的不变节点复用原则。未引入依赖。

**待验**　未量化长期交互的 CPU、GC 或真机帧率；未触碰玩家存档。

---

# 12 月 3 日第 2 批：批量制作的键盘入口与材料预览

**任务与基线**　基线 `9b9ad15`，基于本地既有 12 月 3 日第 1 批及独立精简改动。锁定配方、产出、存档与 VFX 接口，只改 Survival 制作界面的入口和反馈。

**复现**　种子 52。桌面从 Seeds 的 Craft 按 Tab 原本跳过批量按钮。Shift＋点击两份配方时，耗材托盘仍显示 1 Wheat，制作提示不显示 4 Seeds。另设 48 格已满且仅有两份小麦的独立档：单次制作无法容纳种子，但批量耗尽小麦后可用腾出的格子。

**验收**　桌面可 Tab＋Enter 直接批量制作，模拟触屏仍可点击；在制时耗材托盘显示整批总量、提示显示预期成品；制作按钮依据现有容量规则提前禁用不可能完成的单次制作，不阻止能腾出格子的批量制作。仍保留 Shift＋点击、真实扣料及完成后的验收。

**实现摘录**　可制作性沿用 `craftQuantity(..., false, ...)`，当单次不行时另算批量可行性；托盘显示 `perRecipe * count`。`InventoryCraftUX.js` 238 行、`craftIngredientTray.js` 20 行、`campCrafting.js` 210 行、`campPackUi.js` 193 行、样式 233 行、测试 105 行。

**验证**　完整门禁通过，494 项单测、8 项模拟。生产入口 Chrome 18/18（含模拟触屏按钮至少 44 像素、键盘、容量与原有存档回归）。参考 [Cataclysm-DDA 制作界面](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/crafting_gui.cpp) 与 [Luanti 库存交互](https://docs.luanti.org/for-players/inventory/)。

**待验**　仅模拟触屏，未测物理触屏或屏幕阅读器。

---

# 12 月 3 日第 1 批：生存背包和设施的转移反馈

**任务与基线**　基线 `9b9ad15`，保留本地已验收的代码精简与昨日存档反馈；本批只修改背包转移与浏览器测试。旧版四次均执行了操作，但状态仍显示通用的容量或加工进度。

**复现**　从生产版 Survival 新建种子 52，在营地打开箱子或加工设施。测试在独立档内放入预定库存，通过真实的 Shift+点击与取出操作复现类型满、单种堆叠满、背包满、不兼容原料。

**验收**　箱子到 12 种时说清先移除另一种物品；达到 99 个时标出物品和上限；背包满时说明先腾空格或同类堆叠空间；加工设施拒绝无关物品时指向其原料。拒绝时不改变双方库存，成功转移和原有配方不变。状态区带 `role="status"`，未进行真机或屏幕阅读器听读测试。

**实现摘录**　`InventoryCraftUX.js` 保持公开返回键不变，将容器转移交给 `createPackTransfer`。判定先于扣减：`if (intoStorage && storageSpace <= 0) { warn(...); return; }`。格式化后 `InventoryCraftUX.js` 239 行、`packTransfer.js` 86 行，浏览器测试 101 行。

**验证**　旧生产包四个针对性反馈用例均复现缺失。新生产包 Chrome 11/11；测试重新保存后核对双方库存。完整格式、类型、依赖、卫生、数据、模拟、单测、构建及入口/包体门禁通过（494 项单测，8 项模拟）。参考 [Luanti 的背包转移源码](https://github.com/luanti-org/luanti/blob/5.18.0/src/inventorymanager.cpp) 和 [Cataclysm-DDA 的库存界面](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/advanced_inv.cpp)。

**待验**　实机触控和屏幕阅读器未测。场景为隔离种子档，未访问玩家存档。

---

# 12 月 3 日接力：第 10 批存档反馈合入本地

**任务与基线**　把 12 月 2 日已交付的四项 Survival 存档反馈合入本地 `refactor/architecture-v1`，基线 `9b9ad15`。开工时工作区已有独立的代码简化改动，涉及农场、快捷栏和存档序列化。隔离验收按原样带入这些改动，保留前序 Light2D、现有 RLE 存档及收集包代码。

**复现与验收**　在隔离的生产构建里新建种子 52，仅拦截该世界的写入。手动保存、完成一次 Seeds 制作、交付 Hearth 商队及修改舒适选项时，提示检查存储并在离开前重试。验证已写入的检查点字节不变；解除拦截后经正常保存和重新加载，产物只记一次。额外核对批量制作、世界导入导出、收集包、设施及 Light2D。

**代码范围（Biome 格式化后）**　`save.js` 236 行，`campCrafting.js` 207 行，`campCraftPreview.js` 67 行，`campTechPanel.js` 154 行，`inputWorldDialogs.js` 126 行，`saveWarning.js` 6 行。制作预览仅提取原绘制逻辑；批量上限、扣料顺序、收集包和 RLE 序列化不变。设置错误显示在现有弹窗的状态区。

**源码摘录**　制作完成后保留已有提示，且只在实际写入返回失败时追加恢复建议：`message = withSaveWarning(message, writeSave());`。

**验证**　类型、Biome、依赖、数据、卫生、8 项模拟测试、494 项单测、生产构建、入口与包体门禁通过。既有流场计时用例首次受运行波动失败，未改测试或阈值，完整重跑通过。浏览器：隔离 Chrome 生产入口 21 项通过，另 1 项在另一轮补齐既有设施清单后原构建重验通过；覆盖写档失败重试、原有批量制作、RLE、收集包和 Light2D 回归。参考 [Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/io/SaveIO.java) 和 [WHATWG Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html#dom-storage-setitem)。

**待验**　未在真机上复现系统级存储配额或测试长期存档。本次仅补齐上一日交付的源码，不计为 12 月 3 日新优化。

---

# 余烬林代码简化与行为回归

**任务与基线**　依《余烬林-游戏代码简化意见汇总》的阅读指南，先处理永恒补给掉落、主档与备份、矩形地形填充，再按 01 至 07 章处理其余建议。工作区基线为 `9b9ad156b5559e7a939b4ddeac8ea6934f027a64`，开工时只有四份未跟踪的本地任务笔记。逐项以当前源码为准，包含已经拆成独立模块的存档与反馈路径。

**复现**　运行 `pnpm build` 后，用 `pnpm exec playwright test crafting-filters.smoke.spec.ts adventure-menu-keyboard.smoke.spec.ts optimization-quickbar.smoke.spec.ts survival-farming-first-steps.smoke.spec.ts portable-save.smoke.spec.ts --timeout=60000` 验证端到端路径。类型、依赖、数据、代码卫生、单测及包体门禁可从根目录分别运行。

**验收**　冒险制作预览、任务与可交互提示和执行结果一致。小麦到达配置阈值时同步更新外观、提示和可采收状态。营火故事与地面拾取同帧发生时一起落盘，故事单独发生时保留定期保存间隔。永恒掉落保留权重、随机顺序和地面上限。主档遇未来版本保留原档，损坏可回读备份。继续冒险保留坐标、存档隔离与难度契约。新建和已有 Survival 世界均可保存并读回天气、植物、钓鱼随机状态及遭遇顺序。

| 顺序 | 实施内容 |
| --- | --- |
| 优先 3 项 | 复用 `spawnLoot` 构造永恒补给，统一主备档解析失败分支，以 `Uint8Array.fill` 按行铺设矩形。 |
| 01 农场与输入 | 以数据表的小麦目标复用成熟判定，合并农场更新内的检查点，传递同一输入依赖，破防提示读取战斗事件。 |
| 02 制作与提示 | 面板与命令共用制作可用性，日志与目标共读进度，按键和动作采用独立字段，删除空受伤回调。 |
| 03 敌人与投射物 | 共用减速位移与出池初始化，共享镜灯半径，夜袭容量按成功生成扣减，共用受保护敌人筛选，默认奖励提示读取事件明细。 |
| 04 背包与掉落 | 采集、拾取和调查只调用一次库存写入，快捷栏菜单与实际换位使用同一资格判定，火盆根据扣料结果点燃。 |
| 05 界面与反馈 | 将蓝图控件同步留在 HUD。游戏画面的触控控件由游玩状态和触控偏好决定，卸载清理输入。冷却只读一份。正式输出统一使用 JuiceBus，首领破防反馈保留优先级。采收和到货各以自己的事件推动同一连击算法。天气和采集音复用 Survival 播放入口。 |
| 06 地图与碰撞 | 四种地图来源用同一对象 ID 排序，移动和光线查询同一门状态。 |
| 07 存档与恢复 | 遭遇进度按读、写各规范化一次；继续冒险接管刚验证的独立快照，外部快照仍过完整校验；Survival 直接把钓鱼、天气、植物和网格组装进存档。 |

```js
const checkpoint = run.collectGroundItems() || autoRefill || run.saveTime >= 5;
if (checkpoint) run.saveTime = 0;
if (checkpoint || story || facilitiesChanged) run.writeSave();
```

**已做专项对照**　20 项定向单测通过。包含 25 组永恒补给的权重、随机数、编号和地面上限对照，整个冒险布局 23,040 格逐格对照，农场同帧落盘和成熟阈值、制作库存状态、破防事件以及存档未来版本优先级。

**构建和检查**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`knip`、`check:production`、`check:bundle` 均通过，单测 494/494。生产包体 gzip 合计 1,962,156 B，最大 JS 为 315,223 B。两种生产入口和测试钩子隔离均通过检查。

**生产浏览器**　Chrome 首轮 43 项中通过 40 项，三个失败项调整测试后单独通过。蓝图列表补入基线已存在的 Grain Mill 和 Camp Kitchen。冒险存档导入使用保留校验和的导出文件，并验证篡改副本不会覆盖主备档。冰钓旧用例在上版重现同一超时，改为等待脱钩文案，并在下一次咬钩时点击。

**兼容性与待验证**　Adventure 与 Survival 存档格式保留原版本，旧发布存档仍走现有迁移。Chrome 触控使用模拟视口，移动真机、硬件 GPU 长时间跨区、节省的实际运行时间尚未测量。 [架构审查](ARCHITECTURE_REVIEW.md) · [MVP 验收清单](MVP_CHECKLIST.md)

---

# Survival Light2D 展示包合并

**任务与基线**　把 `Survival-Light2D-Showcase.zip` 中的法线贴图照明和 F9 检视台合入 Emberwood。附件声明的基线 `7d360ab` 在本地历史中可验证，本地合并起点为 `9fbde949aab7863b6acad0799ac3e1326645b463`。开始时只有四份未跟踪的本地任务笔记。按附件源码与 `7d360ab` 的差异三方合并，修正了地形缓存及渲染接线冲突。标题季节预览和测试已在本地。附件的依赖配置含占位文字，沿用本地依赖和 CI 配置。

**复现**

1. 运行 `pnpm build`，用 `pnpm --dir src/frontend exec vite preview --host 127.0.0.1 --port 4180 --strictPort` 预览。或完整解压 `output/Emberwood-2026-12-02-Survival-Light2D-Merged.zip` 并双击 `Play-Emberwood.cmd`，目标地址 `http://127.0.0.1:4173/`。
2. 打开 `/survival.html?atlas=1`，核对 **Diffuse**、**Normals** 和 **Point light**。移动光源，切换地形变体及昼夜、营火、雨、霜寒、雷暴和理智，点击 **Check all**，然后按 F9 或 Esc 退出。Adventure 开局后也可按 F9。
3. 在 `/survival.html` 验证世界画布的 `data-lighting="Light2D"`。用 `?renderer=canvas` 或丢失 WebGL 上下文触发 `lightGrid` 路径，在两种模式下测试保存。无头回归可运行 `pnpm exec playwright test survival-light2d-showcase.smoke.spec.ts survival-terrain-reuse.smoke.spec.ts`。

**验收**　支持材质/地形/覆盖层/玩家/生物/资源/设施/物品八类检查；配对首帧尺寸及逐像素 alpha 一致。GPU 场景光照含最多八盏点光源，结果合成后才绘制覆盖层、屏幕特效和 HUD。实际采集、农业、收集包、设施和存档沿用本地规则，Canvas 回退可继续玩。

**源码要点**　`SurvivalLightingBridge.ts` 管理每个游戏画布的法线层及 WebGL 生命周期。`staticTerrainCache.js` 让漫反射和法线共用可见地形快照与重叠区复制。保留本地场景和角色画稿，附件生成的材质和图集用于检视，现有小型贴图按需烘焙法线。预览控制独立于游戏时钟、存档和天气。`LightGrid` 仍计算玩法照明与 Canvas 回退，矿物光点只用于 Light2D 显示。核心、系统和原 VFX 接口沿用 `9fbde94`。

```js
if (
  survival &&
  currentPass(ctx)?.light(
    survivalLamps,
    camera,
    tick,
    lighting.ambient,
    lighting.glow,
    reducedMotion,
  )
)
  return;
```

**构建和检查**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`knip`、`check:production` 和 `check:bundle` 均通过。489/489 项单测。gzip 包体总计 1,962,345 B，最大 JS 为 315,223 B，预算保持原值。试玩包解压校验 63 个文件，使用本地已有 Windows 启动脚本，SHA-256 为 `b00b94127b7d2b223158e7f3251f4836975ddede161d6406a7061b547df5cdd1`。

**生产浏览器**　从试玩包解压启动。Chrome 通过 19/19，覆盖 Light2D 实景、模拟 WebGL 上下文丢失、强制 Canvas、地形跨块重叠缓存、收集包、设施连接、触屏和季节预警。WebKit 通过 3/3 项适用专项，上下文丢失用例使用 Chrome 探针。检视台通过 859/859 组首帧纹理配对检查，并在两种浏览器中验证点光源移动时像素亮度变化。

**兼容性**　同一浏览器来源由上一版 Playable-40 切换到此构建，确认 Survival 种子 52、存档版本 8 和玩家移动后的位置可读回。实景清晨采用本地昼夜颜色，地形法线以不透明材质烘焙，截图复核时未再见初版试合并中的高光网格线。

**仍待验证**　实机触控、长时间跨区与硬件 GPU 帧率待验。Light2D 的径向材质高光可能超出 Canvas 的逐格遮光边缘，玩法仍由同一套 LightGrid 判定。 [架构审查](ARCHITECTURE_REVIEW.md) · [MVP 验收清单](MVP_CHECKLIST.md)

---

# Emberwood Playable-40 合并交接

**任务**　将 `Emberwood-2026-12-02-Playable-40 (3).zip` 的 Windows 启动方式与工作区现有游戏合并，交付可解压运行的 `output/Emberwood-2026-12-02-Playable-40-Merged.zip`。

**基线与未提交改动**　合并起点为 `2096c0fff01703c995c58b975378f1c3f3ed6e08`。开始时工作区已有未暂存及未跟踪的地块、季节、生存压力、收集包和设施自动化等改动，构建与 Git 提交均纳入这些改动。原附件含生产 HTML、压缩包体、静态资源及启动文件。对照表明附件中的平衡表与本地一致，5 个同名文本只差换行，且附件中的 Survival 包体没有工作区的收集包界面。打包时游戏源码仅经 Biome 调整了一处格式。

**复现步骤**

1. 运行 `pnpm build`。把 `tools/playable-windows/` 中的 `Play-Emberwood.cmd`、`Serve-Emberwood.cjs` 和 `README.md` 复制到一个空目录，再把完整的 `src/frontend/dist` 复制为该目录下的 `game/`。将这三个文件和 `game/` 压缩到 ZIP 根目录。
2. 解压合并后的 ZIP。用 Node.js 20.19 或更新版本双击 `Play-Emberwood.cmd`，在 `http://127.0.0.1:4173/` 打开 Adventure 和 Survival。使用 `Play-Emberwood.cmd --no-browser` 可以启动同一静态站点供自动化测试。
3. 使用 `$env:E2E_BASE_URL='http://127.0.0.1:4173'` 运行 `pnpm exec playwright test game.smoke.spec.ts bundle-automation.smoke.spec.ts transparency.smoke.spec.ts transparency-touch.smoke.spec.ts survival-season-events.smoke.spec.ts --timeout=60000`。需要时用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 指向本机 Chrome。

**验收标准**　解压内容与生产构建和三个原版启动文件逐个匹配。两个游戏入口均可进入，存档留在浏览器本地。Survival 能完成收集包、保存进度，以及在拆除和重建地板时反映设施连通变化。

**最小改动**　`dirtyChunkManager.ts` 仅将构造函数参数按 Biome 要求拆行，`idleTicks` 与 `allocate` 的类型和行为保持原样。三个原版启动文件随源码保存在 `tools/playable-windows/`，Git 中的副本各去掉一个文件末尾的空行。打包映射为 `src/frontend/dist/` → `game/`，三个启动文件 → 新包根目录。

**产物校验**　ZIP 含 55 个生产文件及 3 个启动文件，逐一核对 SHA-256。ZIP 的 SHA-256 为 `693b41266eef85af23f8d4ddd01223034beb6328a5515c73c6ba9449f68205c6`。从新包解压启动后，`/`、`/survival.html`、`/survival-balance.json` 均返回 HTTP 200。

**测试结果**　`pnpm fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:production` 和 `check:bundle` 通过。SWC 在普通 Windows 用户环境中加载成功。单测首次有一项耗时断言超限（1.568 ms，上限 1 ms），浏览器测试结束后单独复跑为 489/489，最慢样本 0.178 ms。合并包解压后以 Chrome 无头通过 18/18 项冒烟测试，涵盖两个入口、收集包、设施、触屏、季节预警和新档保存。另在独立浏览器上下文用原包建立种子 52 的 Survival 存档，移动后保存，在同一来源切换到合并包并重新保存，核对了版本 8、种子和玩家位置。

**仍待验证**　此次包验收使用 Windows 和 Chrome。其余原包存档状态、实机触屏和大型设施网络的长档表现未逐一验证。 [架构审查](ARCHITECTURE_REVIEW.md) · [MVP 验收清单](MVP_CHECKLIST.md)

---

# Survival 收集包里程碑与相邻自动化

**任务与基线**　基线为 `2096c0fff01703c995c58b975378f1c3f3ed6e08`。工作区开始时已有地块属性、信息透明、周期生存与四季实玩等未提交改动。本轮接入已有建造、箱子和加工设施的独立 Survival 入口。未提交或推送。

**复现与验收清单**

1. 在营火可交互范围内按 `T`，展开 **Bundle milestones**。试一键提交 **Donate available** 或点单项。以荒野首包检查 6 选 4、只扣已选项目，并在完成时领取一次奖励。完成 **Wildwood Gatherers** 两个子包后，选中背包木材（默认 `4`）在蓝图菜单里建造 Grain Mill。重载同一世界，检查永久奖励与后续阶段仍可用。
2. 按 `I` 打开背包，悬停未完成收集包需要的材料，检查 **Bundle needed** 高亮。按 `U` 看关联组、子包及数量。提交该项或完成子包后，该用途应消失。
3. 建箱子、木地板和加工设施，相邻边相接。打开箱子选择 **Input only / Output only / Input and output**，新箱默认双向。原料和产物应按设定搬运，输出优先归拢已有同类的允许目标。
4. 装满输出箱，再开始加工，确认机器保留整份成品。机器面板可点 **Collect**，或在输出箱腾出空间后自动送回。按 `G` 在光照、影响、自动化和关闭之间循环。自动化图显示连通边界，绿色表示工作中，琥珀色表示成品阻塞。长按鼠标左键拆除中间木地板，核对箱子不再向另一组供料。
5. 运行 `pnpm typecheck`、`node tests/run-unit-tests.mjs tests/bundleMilestones.test.ts tests/floodFillAutomation.test.ts`。构建后运行 `pnpm exec playwright test bundle-automation.smoke.spec.ts transparency.smoke.spec.ts transparency-touch.smoke.spec.ts --timeout=60000`。如默认 4180 被占用，可从 `src/frontend` 启动 `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4195 --strictPort` 并设置 `E2E_BASE_URL=http://127.0.0.1:4195`。

**实现与持久化**

- `bundles.json` 是分组、提交数量、奖励和永久效果的唯一来源。启动时校验引用、选项数和阶段顺序，并建立物品反向索引。存档记录已提交选项、已完成子包和已解锁分组。奖励容量不足时撤销整次提交，旧档从空进度开始。 [bundles.json](../src/frontend/src/data/bundles.json)、[BundleMilestoneSystem](../src/frontend/src/core/bundleMilestoneSystem.ts)
- 按坐标注册容器、加工机和木地板，首次读档建立缓存。放置或拆除只重算触及的组件。设施表配置可切换 4/8 邻域，实际默认 4。0.25 秒一次处理已注册的机器组，休息快进也走同一调度。连接图从建筑重建。箱子方向、已占用原料的订单和待取成品随设施存档保存。 [FloodFillAutomationSystem](../src/frontend/src/core/floodFillAutomationSystem.ts)、[MachineGroupScheduler](../src/frontend/src/core/machineGroupScheduler.ts)、[survivalFacilities.json](../src/frontend/src/data/survivalFacilities.json)
- 预留整份原料前会核对所有输入，写入成品前会核对总容量。拆除加工机时把加工中的原料或完成品并入地面掉落。配方校验拒绝直接或间接的产物投入循环。覆盖层复用原画布，只在坐标视窗、连通组件或机器状态变化时重绘。 [加工结算](../src/frontend/src/core/machineProcessing.ts)、[覆盖实现](../src/frontend/src/survival/CoverageDataLayer.js)

```ts
if (state.job === "ready") {
  if (storeOutput(state, containers, spec.recipe, recipe.count, capacity))
    clearMachineOutput(state);
  return;
}
```

**检查结果**

- 两套 `tsc --noEmit`、Biome、Dependency Cruiser、数据和卫生门禁、483/483 单测、生产构建、Knip 和生产钩子检查通过。包体 gzip 总计 1,943,868 B，最大脚本 315,223 B，均在现有上限内。本轮新增和扩展的功能源码均少于 300 行。
- 9 项新单测覆盖 N 选 M、单项提交、奖励空间与重领奖励、4/8 邻域、环路、局部拆分与合并、输入原子预留、方向分流、同类归拢及满箱重载保留完整成品。
- Chrome 生产构建通过 8/8，含两条新增流程和六条既有键鼠、触屏用例。Firefox 和 WebKit 生产专项各通过 2/2。专项通过实际捐赠、存档重载及建造磨坊，并通过实际拆除与重建地板验证断开和重连。

**仍待验证**　生产浏览器用预置材料完成第一组并实际建造磨坊。后续三组的完整物资节奏、大型路网运行与实机触屏仍待长档验收。 [收集包单测](../tests/bundleMilestones.test.ts)、[自动化单测](../tests/floodFillAutomation.test.ts)、[生产交互测试](../tests/e2e/bundle-automation.smoke.spec.ts)

---

# Survival 完整四季实玩验收

**任务与基线**　基线为 `2096c0fff01703c995c58b975378f1c3f3ed6e08`。开始时工作区已有未提交的模拟内核、地块属性、性能优化、信息透明、生存耦合与周期排期，本轮在这些改动上做实玩复验。未提交或推送。

**复现步骤**

1. 从 `src/frontend` 运行 `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4193 --strictPort`，然后从项目根运行 `node tools/survival-season-playtest.mjs`。本机需要已安装 Chrome。可用 `SEASON_URL` 指向另一个本地 Vite 地址。
2. 脚本创建 Standard 种子 52，以游戏原有步长上限 35ms 加速调用真实的更新入口。种植、烹饪、吃饭、添加燃料、切换和平夜晚及移动均走浏览器界面。开局验证默认供应后一次性准备 18 炭块、28 面包、暖石和寒晶，共用一局连续走到第 12 天。日长、燃料和饥饿消耗率沿用默认值，验收从第 1 天打开 Peaceful nights 以重测营地资源和灾害。
3. 运行 `pnpm build`，用 `pnpm exec playwright test survival-season-events.smoke.spec.ts survival-pressure.smoke.spec.ts --timeout=60000` 复测生产构建。默认生产预览端口为 4180，冲突时可启动独立预览并传入 `E2E_BASE_URL`。用 `E2E_BROWSER=firefox` 或 `webkit` 切换引擎。

**验收标准**

- 同一世界走完平季、严冬、酷暑、风暴季，第 12 天回到平季。初始燃料和饱食度会下降，实际加入燃料和进食分别消耗对应库存，采收可重新供给烹饪。
- 寒潮中让火耗尽，体温跌破冷应激线，再使用柴和炭复燃并靠近营火，确认体温跨回临界线。
- 第 8 天干雷暴点燃营地内干燥可燃地块。玩家离开营地时排期仍生效。炉心、设施、受保护地标与水面继续遵守防火判定。
- 第 2 天与第 6 天实际播出不同的两日预警，静音保留 HUD 预报。低理智低语触发后游戏仍继续，并可补火恢复理智。

**问题与修复**

- 低理智变化原先把 `sanityWhisper` 交给旧采样表，实际浏览器报 `cues[cue] is not iterable`，前进帧中断。Survival 音频把公共表中的合成音效交给 `playContextSfx`，保留游戏现有静音与音频解锁行为。雷暴预警加入一个 580→240 Hz 滤波风声层，使其特征覆盖高于低频下潜的一段频带。 [audio.js](../src/frontend/src/survival/audio.js)、[survivalSfx.json](../src/frontend/src/data/survivalSfx.json)
- 原排期围着玩家选点，Survival 又把整片营地标为防火，雷暴从营内扫向外侧。Survival 现在围绕营火在营地内寻找干燥可燃格。营火等固定地标、设施和水面保留防火，农作物按灌水状态参与判断。Adventure 也用其营火为中心，只尝试可燃格。 [survivalPressure.js](../src/frontend/src/survival/survivalPressure.js)、[survivalEntryEnvironment.js](../src/frontend/src/survival/survivalEntryEnvironment.js)、[adventureSurvivalPressure.ts](../src/frontend/src/core/adventureSurvivalPressure.ts)

```js
thunderStrikes(
  survival.seed,
  day,
  (before - dawn) / run.DAY_SECONDS,
  (age - dawn) / run.DAY_SECONDS,
  run.survivalCamp,
  (tx, ty) =>
    insideSurvivalCamp(tx, ty) &&
    run.elementTerrain.flammable(tx, ty) &&
    run.navigation.ignite(tx, ty, events),
);
```

**四季实测**

| 检查点 | 燃料 | 饱食度 | 体温 |
| --- | ---: | ---: | ---: |
| 第 1 天开局 | 160 | 100% | 66% |
| 第 1 天 45 秒，首次加柴前 | 135 | 87% | 82% |
| 第 2 天初 | 75 | 42% | 82% |
| 第 4 天寒潮，第 100 秒，炉火已熄 | 0 | 81% | 20% |
| 第 4 天补柴、补炭并靠近营火 34 秒后 | 93 | 71% | 44% |
| 第 12 天回到平季 | 106 | 85% | 82% |

- 开局先用原库存烤面包，再完成开垦、播种、浇水、收获 2 小麦并烤第二个面包。完整 2,113 个游戏秒共从背包消耗 2 木材、13 炭块、21 面包，检查点生命维持 6/6。添加木材提供 30 燃料，添加炭块提供 90，均受营火上限约束。
- 第 8 天在营地坐标 `(8,12)` 观察到着火，炉心坐标 `(6,16)` 未燃。生产用例另从营外开始跨过第一雷击时点，读到营地内余烬。
- 浏览器实际事件包含寒潮 620 Hz 警示和干雷暴 145 Hz＋580 Hz 两层警示。静音时 HUD 仍显示预报，音频图没有调度雷暴提示。以同一个浏览器合成器离线渲染，寒潮、雷暴、低语的峰值约为满幅的 7.5%、12.0%、3.8%，三段都低于削波点。
- 双 `tsc --noEmit`、Biome、依赖边界、数据与卫生检查、474/474 单测、生产构建、Knip 和生产测试钩子检查通过。Chrome 生产包通过 21/21 相关用例。5 项事件专项在 Chrome、Firefox、WebKit 各通过 5/5。本机 Windows WebKit 缺少 Web Audio API，覆盖 HUD、静音状态、理智恢复及雷击，实际音频调度由 Chrome 和 Firefox 验证。

**仍待验收**　同一准备档保留 Standard 袭营、原地守营时在第 3 天夜袭被击败。仅用默认开局物资、主动防守并全程自给还未完成。各音效完成浏览器数字波形检查，实际扬声器或耳机的音量及辨识度待验。 [连续四季脚本](../tools/survival-season-playtest.mjs)、[生产事件回归](../tests/e2e/survival-season-events.smoke.spec.ts)

---

# 耦合生存环与周期压力

**任务与基线**　基线为 `2096c0fff01703c995c58b975378f1c3f3ed6e08`。工作区原有未提交的固定步进、地块属性、Canvas 优化和信息透明模块，本轮保留这些改动，接入 Adventure 和独立 Survival 两个入口。未提交或推送。

**复现步骤**

1. 在项目根运行 `pnpm typecheck` 和 `pnpm test`。定向推演用 `node tests/run-unit-tests.mjs tests/survivalCoupling.test.ts tests/runtimeRules.test.ts tests/tensionDirector.test.ts tests/winterSurvival.test.ts`。
2. 运行 `pnpm build`，再运行 `pnpm exec playwright test survival-pressure.smoke.spec.ts --timeout=60000`。若默认端口已占用，可从 `src/frontend` 启动 `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4191 --strictPort`，并在测试终端设置 `E2E_BASE_URL=http://127.0.0.1:4191`。
3. Adventure 开新档观察 HUD 的第 3 天袭营预告。Survival 浏览器用例构造第 4 天的缺温高湿存档，在有燃料的营火旁读档，观察寒潮、潮湿下降、体温回升和暖石充能。

**验收标准**

- 冬雨和涉水提高潮湿并加速散热。潮湿会延长部分工具和攻击的操作间隔。热源按距离烘干并回暖。储热的 Warm Stone 和储冷的 Frost Crystal 在各自需要的环境中缓释，均可重新充能。
- 理智受纯黑、高湿、饥饿和近距离精英威胁影响。日光、火源和配置中的料理允许逐档恢复。60、30、15 三档带恢复滞回，表现为边缘暗角、低语、模糊和去饱和。较低档用种子控制伤害波动。
- 四季调整基准温度、普通天气的下雨权重和 Survival 植被生长速度。默认第 3、6、9 天等触发夜袭，第 4、8、12 天等轮换寒潮与干雷暴。提前两天显示日期、备战建议和事件音效。干雷暴以确定的时间窗和种子选择候选着火点，再按已有地块火反应判断能否点燃。
- 旧存档读入时填充状态默认值。湿度、体温、理智和储能有上限，体温和理智可恢复。浏览器仅表现状态、事件和预报。

**源码摘录**

生存步进的环境输入由两个入口各自采样。核心只接收数值、库存及事件队列。阈值变化通过 `EVT.survivalStress` 切换视觉档位。

```ts
const incoming =
  (exposure.shelter ? 0 : exposure.rain) * wetness.rainPerSec +
  soaked * wetness.groundPerSec;
state.wetness = clamp(
  state.wetness +
    dt * (incoming - wetness.dryPerSec - heat * wetness.fireDryPerSec),
);
```

袭营的间隔至少比预警时间多一天。固定步进在跨日时发布事件，HUD 持续展示距下一次事件的天数。

```ts
intervalDays: Math.max(
  cycle.warningDays + 1,
  Math.round(intervalDays / frequency),
),
```

- [核心生存结算](../src/frontend/src/core/survivalCouplingSystem.ts)、[环境采样辅助](../src/frontend/src/core/survivalExposure.ts)、[周期表与雷击调度](../src/frontend/src/core/cyclePressureSystem.ts)、[平衡参数](../src/frontend/src/data/survival_balance.json)。
- [无头模拟回归](../tests/survivalCoupling.test.ts)、[双入口生产冒烟](../tests/e2e/survival-pressure.smoke.spec.ts)。

**检查结果**

- `pnpm typecheck` 执行浏览器与纯模拟两套 `tsc --noEmit`。格式检查、依赖边界、数据校验、代码卫生、474/474 单测、双入口生产构建、Knip 和生产测试钩子检查均通过。依赖边界检查为 586 个模块、2,159 条依赖、零违例。本轮新增源码均少于 300 行，卫生门禁记录 12 个既有超长文件。
- Chrome、Firefox、Playwright WebKit 对生产构建各通过 2/2 生存压力用例。Survival 读入第 4 天存档后显示寒潮与严冬，在火边湿度降至 80% 以下、体温升至 25% 以上、理智脱离最低档、暖石开始充能。Adventure 开局显示第 3 天袭营及准备建议。
- Chrome 生产构建另外通过 6/6 信息透明回归，含 R/U 返回、批量合成、缺料虚影、拆堆归拢、设施查询、覆盖切换和触屏模拟。

**待验证**　完整季节轮转下的燃料与食物平衡、干雷暴实际烧到营地周围时的操作体验，以及真实音响的低语和警示音量。

---

# Firefox、WebKit 与触屏交互复验

**任务与基线**　基线 `2096c0f`。本轮接续工作区中尚未提交的信息透明模块、模拟门禁及 Survival 性能改动，补验 Firefox、WebKit 和触屏的来源／用途回退、批量合成、拆堆入箱与覆盖层切换。

**复现步骤**　生产构建后运行 `pnpm exec playwright test transparency.smoke.spec.ts transparency-touch.smoke.spec.ts --timeout=60000`。用 `E2E_BROWSER=firefox` 或 `E2E_BROWSER=webkit` 选择浏览器。触屏专项使用 `hasTouch: true`、430 × 850 视口和 Playwright 的 `tap` 输入。键鼠用例与触屏用例分别见 [transparency.smoke.spec.ts](../tests/e2e/transparency.smoke.spec.ts) 和 [transparency-touch.smoke.spec.ts](../tests/e2e/transparency-touch.smoke.spec.ts)。

**验收标准**

- **来源与用途**　关联物品可跳转并退回原条目和原标签页。关闭查询只退回原面板，并恢复按键或触屏操作。触屏选择背包堆叠后可点 Item details。
- **批量合成**　Shift 点击或点 Craft batch 按材料与空间结算。产物优先填已有同类堆叠。材料用完后，配方预览显示缺料虚影。
- **拆堆入箱**　键鼠用右键拖动。触屏选堆叠后点 Split stack，点分配目标，再点 Apply split。Deposit stack 只扣选中的那一堆。Stack matching items 归拢已有同类，保留其余物品。
- **覆盖层**　Survival 按 G 或点击 Coverage 循环光照、影响、关闭。Adventure 按 H 或点击 Coverage 切换光照和关闭，G 仍控制火把调暗。

---

# 背包、合成与建筑信息透明

**任务**　交付 `InventoryCraftUX`、`WorldLookupOverlay`、`CoverageDataLayer` 和启动期反向索引 `LookupIndex`。完整交互覆盖 Survival，Adventure 接入对应的物品查询、营火合成、世界详情和光照层。

**基线和未提交改动**　Git HEAD 为 `2096c0fff01703c995c58b975378f1c3f3ed6e08`。开始时工作区已有未提交的模拟门禁、属性与风险梯度、Canvas 性能和相关测试。本轮在这些改动上接入，未提交或推送。

**复现与验收标准**　从标题页进入 Survival。按 I 打开背包，在种子图标上依次试 R 和 U；用小麦关联条目和 Back 核对跳转栈。Shift 点击种子配方，耗尽小麦后点 Preview，核对虚影角标。右键扫过整理格，建箱后先存入一个堆叠，再用 Stack matching items 验证只转移箱中有的种类。用 F1 检查农作物、敌人、采集物及设施，用 G 查看层级轮换和重叠深度。Adventure 用 H 切换光照层，G 继续控制火把调暗。键鼠步骤详见 [MVP 验收清单](MVP_CHECKLIST.md)。

**实现选择**　Survival 使用现有 Canvas 入口与可复用画布，Adventure 维持 Phaser 3.90.0 与一个 Graphics。Survival 资料沿用稳定的物品与建筑 ID，存档新增可选库存布局和设施状态字段，旧 Survival 存档直接补齐字段。新增箱子、洒水器、哨塔和自动炭窑使用配置表；已有微型信标提供驱怪范围。静态结构显示完好状态，有耐久规则的功能设施显示当前／最大耐久。

---

# 属性反应、空间风险梯度与终局指南针

**任务与基线**　基线 `2096c0f`，承接未提交的模拟门禁与生存性能改动。第 9 批灯光与场景优化在实施期间合入工作区。本轮只改属性、空间梯度、资源/战斗接入、指南针、相关测试和交接。

**复现与验收**　运行 `node tests/run-unit-tests.mjs tests/attributeProgression.test.ts`、`pnpm validate:data`、`pnpm typecheck`。雨灭火后活动光源应消失，高导热冰格及临时霜冰受热后应返回水面状态。同一随机抽样在近区和远区应反映不同的稀有掉落机会。Adventure 获得矿石后，在二级营火用铁锭和余烬粉各一份制作指南针。HUD 应指向 Eastern Beacon，并在靠近时变亮。

**路径与契约**　属性与曲线位于 `elementAttributes.json` 和 `spatialGradient.json`。`core/elementAttributes.ts`、`core/elementGrid.ts`、`core/spatialGradient.ts`、`core/spatialEncounters.ts` 和 `core/anchorCompass.ts` 提供规则与只读读数。现有运行时使用这些规则并保留存档协议。[架构记录](ARCHITECTURE_REVIEW.md) · [MVP 验收清单](MVP_CHECKLIST.md)

---

# 12 月 2 日第 9 批：灯光绘制与远景开销

**任务与基线**　基线 `2096c0f`，加已合入的第 7、8 批与已完成的无头模拟/启动数据门禁。创建隔离快照时保留 52 个相关已有改动，不读取四份本地 context。合入期间另有一批属性、生态、地形和 HUD 改动，原样保留，不计入本批测试数或优化数。

**复现**　生产版从标题进入 Survival，用临时种子 42 存档采样营地 (5, 16) 和 Willowbraid Delta (51, -23)。存档年龄 160 秒、营火燃料 240、Peaceful Night 开启，以固定条件核对灯格及离屏营火。按 E 实际调查 Reedwater Jetty。对照 Canvas 用相同相机整数坐标、透明叠加、灯格和亮度，只切换旧逐格和新分组绘法。

| 优化 | 验收证据 |
| --- | --- |
| 可见灯格按三档颜色合成路径；同一格窗口和可见版本复用路径。 | 两份生产版同样 20 个 rAF 采样窗口：营地逐格填充 1,638 次变为 63 次分组填充，Delta 是 1,449→63。5 组真实 Canvas 对照共 1,720,320 个 RGBA 通道逐值相同。 |
| 相同时间、相同昼夜边界复用光色插值。 | 同时间第二次读取返回同值，相机与天色仍可变化；输入时间或日程边界变化时重新计算。 |
| 渲染和地形工具直接读当前运行状态，去掉每次调用构造的临时快照。 | 保留原读取契约；生产入口核查从营地切到河谷及正常生存、冒险流程。 |
| 远离营火时跳过营火和周边纯装饰绘制。 | 河谷采样，指向屏幕外营火位置的绘制调用 21→0。营地设施、灯光、天气、地面物品和 Adventure 的旧绘制次序保留。 |

**参考**　[Phaser 3.90 Canvas 路径命令](https://github.com/phaserjs/phaser/blob/v3.90.0/src/gameobjects/graphics/GraphicsCanvasRenderer.js)；[PixiJS 显示范围筛选](https://github.com/pixijs/pixijs/blob/dev/src/culling/Culler.ts)。

**实现摘录**　`litTilePainter.js` 用 `grid.viewRevision`、视口格边界与当前网格对象作为缓存键。像素照样按当前整数镜头平移，动态亮度照旧逐帧设定。`lightInterpolation.js` 用原插值公式，缓存键包含时间、日落与入夜边界。`rendererWorldScenery.js` 用由篝火项目尺寸计算的保守余量裁剪 Survival 营火装饰，不裁剪 Adventure 场景。

**格式化行数**　`lighting.js` 156、`litTilePainter.js` 50、`survivalEntryRenderer.js` 134、`timeAndWeather.js` 206、`lightInterpolation.js` 43、`rendererWorldScenery.js` 130、`survivalLightAndScenery.test.js` 186，全部严格小于 240。

**验证**　Biome、类型、依赖、数据、卫生、无头模拟 8/8、全量单测 456/456、生产构建、双入口及包体通过。生产 Chrome 回归 16 项（15 项首轮通过；跨区块用例原样复跑通过）。包体 gzip 1,910,901 字节；最大 JS gzip 315,223 字节。上一轮组合的两个门禁问题在此次独立架构已完成的验证基线上均未出现。此次验收不包含合入时仍变化的下一批并行功能。

**待验证**　减少的是 Canvas 调用，不声明帧率提升。无插桩的三次种子 42 短程步行中位用时旧版 3.43 秒、新版 3.54 秒（顺序执行，未做长局对照）；跨区块用例首次因 5 秒内到达 x=21 而非 x=22 超时，候选包原样复跑通过，未放宽门限。真机、其他浏览器、长局与下一批并行属性和生态功能的整体验收待测。未提交或推送 Git。

---

# 无头确定性模拟与启动数据门禁

**任务与基线**　从 `2096c0f` 和工作区既有的生存性能改动出发，落地玩法前置模拟与数据门禁。开始时已有第 7 批代码、测试、交接和四份 context 文件，实施期间工作区还出现第 8 批优化。本轮交付保留这些改动。

**复现与验收**　从根目录执行 `pnpm test:simulation`、`pnpm validate:data`、`pnpm typecheck`。同种子分段推进 1000 ticks 应产生相同快照。启动入口须在无效 JSON 时显示文件、条目和字段并阻断启动。Adventure、Eternal 和 Canvas Survival 的原有入口、控制和存档可正常使用。

**路径与契约**　`core/simulationClock.ts` 提供 `advance`、`stepTicks`、暂停和 1×／2×／4×。`core/simulation.ts` 复用既有 `core/run.ts`，`state/simulationState.ts` 持有 run 与待消费事件。`core/dataValidator.ts` 与 schema 复用启动及 CLI 数据规则，`data/tiles.json` 固定当前世界编码。工作区的代码文件就是完整实现。[架构记录](ARCHITECTURE_REVIEW.md) · [MVP 验收清单](MVP_CHECKLIST.md)

---

# 12 月 2 日第 8 批：生存地形绘制与生态查询

**任务与基线**　以 `2096c0f` 加已合入、未提交的第 7 批为第 8 批游戏基线。保留 4 个既有 context 文件和独立模组的交接记录。先用 Chrome CDP 采样种子 42 的营地待机、向东跨区块；两段样本中最大的具体 JavaScript/浏览器调用类别是 `drawImage`，随后以单独计数与像素对照验证候选。没有增加运行时依赖。

**复现与验收**　从标题进入 Survival，在 World 新建种子 42。用临时存档把角色放到 (51, -23) 的 Willowbraid Delta 后正常进入，等待镜头稳定，采样 20 帧的主画布 16×16 图块绘制。按 E 调查 Reedwater Jetty，确认原有奖励提示。另在 Chromium 使用真实 Canvas 比较旧、新海岸画法：三种材质、合法水与斜角掩码、两种贴图变体及两种透明度。

| 优化 | 验证结果 |
| --- | --- |
| 裁掉完全在视野外的水与岸线，保留相交的边缘像素。 | 三个相邻图块单测验证视口位移 2 px 后恢复边缘绘制；Delta 的完全在屏幕外的 16×16 贴图绘制从 714 次降为 0。 |
| 复用多边海岸的小贴图。 | 单测验证混合岸线 4 次主画布贴图合为 1 次且内层顺序一致；真实 Canvas 的 564 组、577,536 个 RGBA 通道与旧法逐值相同。非标准混合或半透明仍走原路径。 |
| 视野地形格保存草簇位置、颜色及地形哈希。 | 同一格第二次绘制不重新读取颜色或算偏移，风向变化后倾斜仍从 0 变到 2，坐标与颜色和旧公式一致；树木绘制顺序保留。 |
| 生态读取用实时视图，只在野生动物更新时计算昼夜。 | 31 次种植格查询不再读取日程，换世界后的新植物表立即可见；旧版本每次都计算昼夜。 |

河岸同一站位、各采样 20 帧，新版主画布 16×16 贴图绘制从 **6,468 降到 4,725**，约少 27%；旧、新都可调查遗址，无浏览器运行时错误。此指标不是帧率。

**参考**　[Phaser 3.90 以视口裁剪图块](https://github.com/phaserjs/phaser/blob/v3.90.0/src/tilemaps/components/CullTiles.js)；[PixiJS 复用缓存纹理](https://github.com/pixijs/pixijs/blob/dev/skills/pixijs-performance/SKILL.md)。

**实现摘录**　`rendererTerrain.js` 仅裁掉视窗外且画面不会超出本格的水与岸，演员和树冠保留余量。每块海岸保留原边、角合成顺序，缓存最多 96 项。草簇的倾斜仍按每帧风力和植被冲击计算。`getState` 的 getter 每次读取当前 run，日程仅在 `phaseOfDay` 被读时求值。

**格式化行数**　`rendererTerrain.js` 234、`rendererTileStyle.js` 20、`survivalEntryEcology.js` 103、`survivalShoreArt.ts` 196、`survivalRenderBudget.test.js` 239，均严格小于 240。

**验收**　Biome、类型、检查、依赖、数据、卫生、445/445 单测、生产构建、双入口和包体检查通过。Chrome 生产回归 21/21。资源 gzip 1,908,515 字节，最大 JS gzip 315,223 字节。Phaser 3.90.0、VFX 公共接口、存档结构和奖励不变。未提交或推送。

**并行工作区复验**　含第 8 批与独立架构改动的快照通过类型、依赖、数据、生产构建、双入口及包体检查；Chrome 游戏入口 4/4。组合单测为 451/452，未通过的是原有流场耗时门限（两次重试观察到 3.510 和 2.568 ms，不改阈值）。组合卫生检查另在独立的 loadSurvivalTuning.ts 报告 catch 规则，未改其实现。第 8 批自身的独立验证仍是 445/445 与 Chrome 21/21。

**待验证**　Firefox、WebKit、真机和长距离行走帧率尚未验证。此批仅声明可复现的绘制次数变化和局部像素等价。

---

# 12 月 2 日第 7 批：生存探索渲染与区块性能

**任务与基线**　在 `d12a995`（已合并新地图与植物修复）上继续第 7 批日常优化。开始时游戏源码和暂存区干净，保留四份既有本地 context 文件。合入时仓库已到 `7e0d28c`，该提交仅导入独立模组并更新文档和 README，Emberwood 源码、测试与构建配置未变。仅改 3 个源文件，未改世界生成、存档或 Phaser/VFX 公共接口。

**复现与验收**　用生产构建从标题进入 Survival，在 World 新建种子 42。从 (5, 16) 沿道路向东跨过 x=16，走到 x≥22；继续到 (26, 16) 采样。用一次性 Chrome 存档检查保存和回营重载。地形前后同坐标像素校验值应一致；区块完全就绪后就地转向不再读取预算计时器；移动到新块仍按原次序预生成；野生动物觅食效果和列表顺序不变。

| 优化 | 验证结果 |
| --- | --- |
| 移动摄像机时复用重叠地形，静态底图只绘制新出现的边缘。 | 同一路径离屏底图绘制从 11,933 次减为 513 次贴图＋21 次重叠拷贝，共少约 95.5% 调用。21 个同坐标缓存的 RGBA 校验值一致。旧版专项观察到零次重叠拷贝，候选版通过。 |
| 区块队列完成时不再开帧预算；原地转向不重新扫描当前完整窗口。 | 60 次空队列原地转向的预算时钟读取从 60 次降为 0；进入新块重新启动预算。保留每帧最多 2 块、1.5 ms 目标和未完成队列方向优先。 |
| 连续访问同一区块直接返回上次命中，省去字符串键和 Map 查询。 | 重复访问仍返回同一对象；即使远处窗口已全部驻留、移动后没有替换热缓存，被回收的旧块也不会返回过期对象。 |
| 野生动物觅食贡献一次收集，取消每只动物的临时数组。 | 访问顺序、同格重复贡献和坐标计算次数保持不变。附近群系、跨块植物和营地浏览器用例通过。 |

**参考**　[Phaser 3.90 可见地形范围](https://github.com/phaserjs/phaser/blob/v3.90.0/src/tilemaps/components/CullTiles.js)；[Luanti 最近区段缓存](https://github.com/luanti-org/luanti/blob/master/src/map.cpp#L2235-L2262)；[Luanti 区块生成队列](https://github.com/luanti-org/luanti/blob/master/src/emerge.cpp)。

**实现摘录**　`staticTerrainCache.js` 用两个受限离屏 Canvas 交替重建，只拷贝交集像素，再以原有行序拼合静态格资料；世界或已采资源数改变时不复用。湿泥回退、动态水和演员绘制不变。`survivalChunkStream.ts` 在 `next >= queue.length` 时立即返回，淘汰时同步清最后命中项。`frontierWildlife.js` 按原顺序将活动贡献写入同一结果数组。

**文件行数**　`staticTerrainCache.js` 112；`survivalChunkStream.ts` 154；`frontierWildlife.js` 68；`survivalTerrainOverlap.test.js` 77；`survivalChunkWork.test.ts` 62；`survival-terrain-reuse.smoke.spec.ts` 63。全部严格小于 240 行。

**验证**　Biome、类型、检查、依赖、数据、卫生、单测（441/441）、生产构建、双入口和包体检查通过。`pnpm test` 与浏览器并行时，既有 Weighted Flow Field 计时上限一次波动；关闭浏览器回归后单独复跑通过，未改阈值。生产 Chrome 专项及周边回归 21/21。资源 gzip 1,908,157 字节，最大 JS gzip 315,223 字节。

**剩余验证**　探索样本的 p95 帧间隔仍约 41.7 ms，这一批证明的是减少重复操作，尚未证明帧率提升。远距离、多群系湿泥场景和真实手机长局待测。未提交或推送 Git。

---

# 合并生存源码与植物修复

**任务与基线**　把 `Emberwood-survival-source-plan-plant-fix.zip` 合并到 `25c957f`。压缩包的共同基线是 `d996e16`。开始时游戏源码和暂存区干净，工作区已有四份本地 context 文档。本次纳入奇遇、野炊、商队、三种群系、固定开局营地、区块流送及植物保留修复。用共同基线合并制作和食物护理，保留已有键盘焦点行为。

**复现**　打开 Survival，在 World 创建种子 42。准备一株人工种植的浆果苗，从 (5, 16) 沿道路向东跨过 x=16，再回营保存。重新载入后再次保存，检查两次存档都包含该幼苗。旧存档回归使用正式版世界目录与第 3 代种子 52，在生产入口载入、保存、重载。

**验收**　人工种植和正在再生的植物保留，生态窗口外未受改动的野生植物可回收。新世界使用第 5 代槽位。正式版旧世界仍可使用原地形版本并保留进度，迁移时保留原存档记录。制作结束和吃完最后一份补给后的键盘焦点保持正确。后续方案收录为[设计建议](../生存模式修改建议.md)。

以下是压缩包随附的历史记录，本次合并的验证见文末。

---

# 生存源码、植物修复与后续计划

**合并基线**　Git 基线 `d996e16` 的区块流送工作树。把植物误删修复、读档与跨区块回归合入附带计划的源码包。437 项单测、生产构建和双入口检查通过。

**实施顺序**　先做分汊河谷与断脊高原，在河谷完成从营火传闻、寻桥到修桥的首条区域远征。随后加入动物预警、寒潮及营地用途，再扩展商队、夜袭和双出口矿洞。 [生存模式修改建议](../生存模式修改建议.md)

**首批验收**　复查相同种子的出生物资、必需资源与地标可达性。从不同方向加载区块时桥位应对齐，区块回收、返程和读档后修好的桥仍可通行。

---

# 修复区块切换和读档时的植物误删

**任务与基线**　在 Git 基线 `d996e16` 的区块流送工作树快照上修复植物状态，变更包含生态回收逻辑和对应测试。

**复现与验收**　Survival 新建种子 42。从营地附近有人工种植的浆果苗的存档进入，沿 y=16 向东跨过 x=16，再回到营地并保存、重载。人工种植的浆果苗在两次存档中均应存在。仍在生态范围内的野生植物、正在再生的野生植物和人工种植的植物应保留。范围外未受改动的野生植物仍应回收。

**最小改动**　`ecologyPlantSeeding.js` 将 `plantRegistry.delete(plant.key)` 移入 `isPristineWildPlant(plant) && far(...)` 分支。移除固体植物时同步使碰撞缓存失效。沿用第 5 代存档槽和原植物序列化格式。

**验证**　两条新增单测在原版复现误删，修复后均通过。全量单测 437/437。生产版 Chromium 验证跨区块、回营、保存、重载后再次保存，另通过 7 项耕作、群系与世界存档回归。类型、Biome、依赖、数据、源码卫生、生产构建、入口和包体预算均通过。

**验证范围**　专项浏览器测试使用种子 42 的独立存档。先前已从存档写掉的植物记录无法从该存档恢复。

---

# 生存地图的按需区块流送

**任务与基线**　在固定出生营地与三种新生态的源码包上，实现按玩家位置预加载、缓存和卸载区块。Git 基线为 `d996e16`，本轮追加了区块调度、自然生态读取与回归测试。

**复现与验收**　进入 Survival → World 新建种子 42。从 (5, 16) 沿路向东走到 (22, 16) 左右，跨过 x=16 的区块边界，再返回营地并保存。地形绘制、碰撞和小地图应继续更新，重载后恢复在保存位置。再次进入远处已回收的区块时，应恢复同样的种子地形，并叠加已采集矿点等世界改动。

| 区块规则 | 行为 |
| --- | --- |
| 地形生成 | 每块 16×16 格。绘制和碰撞的直接查询得到即用地形。种子、气候、道路和奇遇模板仍参与生成。各区块只处理与自身相交的奇遇。 |
| 预加载 | 以玩家所在块为中心，横纵方向各延伸 3 块。近处优先，同一圈优先面对的方向。绘制结束后每帧最多生成 2 块，生成一块后检查 1.5 ms 的目标预算。 |
| 自然生态 | 自然植被和野生动物在玩家周围 2 块内读取已就绪的区块。岸边植物还等到相邻区块可用于判断水域。 |
| 回收 | 缓存最多 64 块。进入新块时释放保留范围之外的地形，缓存有压力时优先回收预加载窗口之外最久未读的区块。重新进入时从同一世界种子重建。 |

**实现摘录**　`getChunk` 处理马上需要的地形。`peekChunk` 仅查询已驻留区块，生态代码读取缓存修订号后重试等待中的区域。`advanceChunkStream` 在游戏绘制结束时消化准备队列。固定营地投放与存档使用上一版格式。

设计参考了《我的世界》的渲染与模拟距离、Luanti 的区块生成队列和 Paper 的生成速率配置。 [Minecraft 文档](https://learn.microsoft.com/en-us/minecraft/creator/documents/simulationrenderdistanceguide) · [Luanti GitHub 源码](https://github.com/luanti-org/luanti/blob/master/src/emerge.cpp) · [Paper 配置](https://docs.papermc.io/paper/reference/global-configuration/#chunk-loading-basic)

**验证结果**　435 项单测和 9 项 Chromium 生产测试通过。单测覆盖方向优先、帧预算、世界边缘、64 块缓存压力下的本地保留、重新生成的确定性、采集改动叠加，以及画面绘制后执行预加载。浏览器验证实际走过地图区块边界、返回营地和存档重载，也覆盖远处群系和地标。类型检查、Biome、依赖、数据、源码卫生、生产构建和包体预算通过。

**待验证**　真机触屏和长距离探索的帧时间尚未量化。

---

# 固定出生营地与种子地图

**任务与基线**　在原有生存世界生成上固定开局营地，并将本次新增群系和生态用于种子地图。上传工作树的 Git 基线为 `d996e16`，开发以商队版源码包为起点。这次使用第 5 版独立存档槽，旧数据留在浏览器原有槽位。

**复现与验收**　进入 Survival，在 World 中分别新建种子 42 和 2026。出生点都在 (5, 16)，营火在 (6, 16)，井在 (10, 13)。营地固定区域为 x=2–16、y=11–22。两座营地都有同样的道路、围栏、两处木材、两处石头、一处煤矿，以及 (5, 15) 和 (8, 19) 的两丛浆果。可点击出生点北边的浆果丛，靠近拾取。浆果按原有野生植物周期再生。营地以外的地图、资源和遗址由种子生成。相同种子和设置可重现同一区块。

**实现**　`terrainPass` 给固定边界内使用同样的气候属性，`roadPass` 预留固定营地并接入周围的种子道路，`featurePass` 放入两丛浆果。浏览器的世界列表、最近世界和存档记录使用同一个第 5 版前缀。

《我的世界》的种子重现、《饥荒联机版》的出生门及开局物资、GitHub 开源项目 Luanti 的固定出生点与程序化地形为本次设计提供参考。 [Minecraft 种子](https://help.minecraft.net/hc/en-us/articles/34467817926925) · [Don't Starve Together 出生区选项](https://dontstarve.wiki.gg/wiki/World_Customization/Don%27t_Starve_Together) · [Luanti 出生算法](https://docs.luanti.org/for-creators/spawn-algorithm/)

---

# 生存模式的三处群系与野生动物

**任务与基线**　在营地商队源码包上扩展生存地图与生态互动。上传工作树的 Git 基线为 `d996e16`，本轮在已有奇遇、营火野炊和商队改动上追加群系、地标、动物行为和验证。

**复现与验收**　从标题进入 Survival，选 World 新建一个未占用的种子。第 5 版世界的生物群系图例列出 12 种群系。种子 42 的三处地标见下表。靠近后，小地图导航应出现地标。按 E 调查，奖励和已调查记录应随存档保存。生存模式启用第 5 版独立槽位和世界列表。相同种子可在新版重新开始，原槽位的数据留在浏览器中。

| 群系 | 种子 42 地标 | 地形与生态 |
| --- | --- | --- |
| Willowbraid Delta | Reedwater Jetty (51, -23) | 低地水汊、泥岸、黏土和盐。下雨时泥岸移动速度额外乘 0.8，沿主路可以绕开泥地。芦蛙的兽穴紧邻水，降雨时它会到成熟芦苇附近觅食。 |
| Lamploom Hollows | Sporewatch Garden (-19, -73) | 潮湿的紫色林地与小水池，出产寒晶和铁。灯蛾在黄昏或夜间寻找成熟菌菇，暴雪时返回出生点附近。 |
| Glasswind Ridge | Glasswind Quarry (-48, -81) | 石脊、岩壁和石英、铁、煤矿。玻角山羊在晴朗的白天取食成熟草丛。调查采石架会惊动霜鸦。 |

三种动物有独立的像素轮廓和食物、产物。附近成熟的目标植物让活动中的动物离开出生点。动物到达后，对三格内的相应幼株带来 30% 的生长加成。采掉目标后，下一次搜索会寻找另一株成熟植物或返回出生点。天气影响生长，下雨利于三角洲芦苇，冻雾利于洼地菌菇，晴朗利于山脊草丛。

地形和奇遇共用群系分类。主道路在铺水域及岩壁后再生成，遗址通过既有连通性检查。新增地标模板由 `introducedIn: 5` 控制。动物搜索限制在出生格周围四格，并在秒数或活动条件变化时重新找植物。新世界局部加成接入 `tickPlants(..., canMature, localGrowth)`，植物存档沿用现有序列化格式。

**参考**　《我的世界》的蛙类栖息地参考自官方介绍，《饥荒联机版》的农耕参考土壤环境对生长的影响。Luanti 的邻水放置与模板生成作为开源参照。 [Minecraft 青蛙](https://www.minecraft.net/en-us/article/mob-menagerie--frog) · [Don't Starve Together 农耕](https://dontstarve.wiki.gg/wiki/Farm_Plant) · [Luanti 地图装饰](https://api.luanti.org/decoration-types/)

**验证结果**　431 项单测、8 项 Chromium 生产测试通过。测试覆盖固定营地、跨种子采摘、独立存档槽、三种群系的地标和兽穴、雨天芦蛙对植物的反馈，以及前几版的发掘、料理和商队回归。类型、Biome、依赖、数据校验、源码卫生、未使用代码检查、生产构建、入口和包体预算通过。

**待验证**　尚待长局生态平衡和触屏实测。浏览器通过预置角色坐标验证地标，野生动物反馈由规则测试验证。

---

# 两条商队路线及营地交付

**任务与基线**　在营火野炊版本上增加跨日贸易和独立路线进度。沿用上传工作树的 Git 基线 `d996e16`，累计包含 14 种奇遇和四道营火料理。本次新增商队规则、订单面板和回归用例，扩展营地配置、存档加载及操作入口。

**复现与验收**　进入 Survival，在营火旁按 T，打开 Caravan orders。当天可在两条路线中交付一单。材料不足或离营地太远时按钮会显示原因。交货后，库存、路线交付次数及已交货日期一起保存，面板展示次日两张订单。睡到次日即可继续交货。同一路线累计交付 2 单升至第二级，5 单升至第三级。其他路线的等级独立。旧存档首次加载时从零次交付开始。

| 路线 | 初级 | 中级 | 高级 |
| --- | --- | --- | --- |
| Hearth Caravan | 小麦、浆果、柴薪 | 麦粥、蜂蜜草药、烤鱼 | 勘测队烤饼、冬叶暖饮、冰鱼浓汤 |
| Ridge Caravan | 石头、树脂、纤维 | 石英、铜、黏土 | 旧铜铃、余烬粉尘、旧怀表 |

每条路线每一级有三张固定订单。世界种子决定各组的起始顺序，游戏日期推进轮换。当天可跳过，不扣信誉。升到最高级后仍可交易。每天共用一次交付机会，所以冲单线等级和同时经营两线会有不同的资源需求。

**参考来源**　[《我的世界》村民补货与信誉](https://www.minecraft.net/en-us/article/village---pillage-out-java-)、[《饥荒》遗物交换](https://dont-starve-together.fandom.com/wiki/Trinkets)、[Cataclysm-DDA 的 JSON 任务定义](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/MISSIONS_JSON.md)。

**实现**　`survivalCampProjects.json.supplyRoutes` 定义消耗和奖励，构建时检查库存引用。纯规则通过 `settleSupplyOrder(seed, day, ledger, stock, routeId)` 完成扣料、入库与登记。交付入口重读当前日期、模式和营地距离。存档增加 `supplyLedger.lastDay` 和 `supplyLedger.deliveries`，旧库存无需转换。

**验证结果**　427 项单测通过，其中两项新增规则测试覆盖七天轮换、各级晋升、缺料、独立信誉及读档防重复。8 项 Chromium 生产测试通过，含旧档交付并过夜升阶、新世界缺料拒绝，以及 6 项营火烹饪和添柴回归。类型、Biome、依赖、数据、源码卫生、生产构建、入口与包体预算通过。尚待验证触屏手感与长期经济平衡。

---

# 营火野炊与遗址食谱

**任务与基线**　在上版 14 种生存奇遇的源码包上增加四道营火料理和两处食谱发现。上传工作树的 Git 基线为 `d996e16`，本轮修改叠加在前一版未提交的改动上。

**复现与验收**　进入 Survival，在有燃料的营火旁打开背包。1 小麦和 1 水可以制作 Hearthgrain Porridge。新建种子 42，前往 (12, 45) 的 Abandoned Survey Camp，调查主道具并拾取浆果。带 2 浆果和 1 小麦回营，应能烙 Survey Griddlecake。Winterleaf Shelter 的药草盆对应 Winterleaf Infusion。发现地点后还须调查一次才能学会食谱。Field Supplies 和 Herbalism 分别提供这两道料理的科技解锁途径。此前已经调查过对应地点的存档可直接使用调查记录。

| 料理 | 材料 | 饱食增量上限 | 抗寒秒数 |
| --- | --- | ---: | ---: |
| Hearthgrain Porridge | 小麦 1、水 1 | 18 | 18 |
| Icefish Chowder | 荧光冰鱼 1、银叶草 1、水 1 | 40 | 40 |
| Survey Griddlecake | 浆果 2、小麦 1 | 38 | 25 |
| Winterleaf Infusion | 银叶草 1、蜂蜜 1、水 1 | 14 | 75 |

四件成品有各自的像素图标和固定的库存 ID。抗寒使用现有计时器，吃下较短时效的料理会保留较长的剩余保护时间。

**参考**　营火烹饪参考 [Minecraft](https://minecraft.wiki/w/Cooking)，多材料成菜参考 [Don't Starve](https://dontstarve.wiki.gg/wiki/Crock_Pot)，配方和条件的声明方式参考 [Cataclysm-DDA](https://docs.cataclysmdda.org/JSON/JSON_LOADING_ORDER.html)。

**实现摘录**　`survivalRecipes.json` 的勘测烤饼含有以下字段。制作入口根据当前世界的已调查站点判断科技替代条件，沿用原有材料、营火、库存和进食规则。

```json
{ "tech": "foraging", "learnAt": "abandoned_survey_camp" }
```

**验证**　425 项单测通过。两项新 Chromium 生产测试覆盖实际调查、营火制作与食用、旧库存补全、科技解锁及读档。另有 6 项发掘和补给回归通过。类型、静态检查、依赖边界、数据、源码卫生、生产构建、入口及包体预算通过。移动设备手感与长期数值平衡尚待试玩。

---

# Emberwood 交接 · 生存奇遇扩展

## 任务与基线

在《余烬林》生存模式新增六种可探索的奇遇。基线为 2026-12-02 上传的工作树，`SOURCE_SNAPSHOT.json` 记录 Git 基线 `d996e16ff370d8edfd50968165ff2a5d762a130d` 和已有的未提交改动。本轮叠加修改的文件可用源包清单核对。

## 复现与验收

1. 进入 Survival，选择 World，新建一个未使用的种子。种子 42 的 Buried Waystation 在 `(26, -52)`。靠近后，导航列表应出现地点。
2. 在驿站中心附近按 E。没有铜镐时会提示先研究 Copperworking，再制作 Copper Pickaxe。未满足条件的尝试不消耗发掘机会。
3. 带铜镐再次按 E。应掉落 2 个 Pine Resin，另有概率掉落 Ember Dust，并显示已清理的像素造型。拾取后读档、再次调查，奖励数量应保持不变。
4. 旧版种子世界继续用存档中记录的版本生成。第 3 版的道路、奇遇位置和站点 ID 可用原始快照校验。

## 新地点

| 地点 | 作用 |
| --- | --- |
| Buried Waystation | 用铜镐清理被埋的路标，获得树脂和可能掉落的余烬粉尘。 |
| Rime-Seal Vault | 用铜镐凿开冰封石窖，获得余烬粉尘和可能掉落的石料。 |
| Abandoned Survey Camp | 调查遗弃的勘测包，获得浆果、纤维和可能掉落的绷带。 |
| Siltchoked Sluice | 踩上或调查松动水闸会损失 1 点生命，并掉落芦根与纤维。 |
| Ash Signal Post | 调查信号钟会引出一只 Cinder Husk，并掉落树脂和余烬粉尘。 |
| Winterleaf Shelter | 调查药草盆最多恢复 2 点生命，并掉落药草，有概率获得种子。 |

像素道具和小地图图标对应各自地点。发掘地点具备完成后的独立造型。模板使用地形网格、道具、实体、掉落表、权重、限额和生态区限制，世界生成继续检查道路连通性。

发掘借鉴《我的世界》用工具调查掩埋遗址的节奏。遗弃物资、陷阱和伏击借鉴《饥荒联机版》的随机布景。模板使用 Emberwood 原有的放置器，编排参考 Cataclysm-DDA 的 JSON mapgen 及 Luanti 的图样居中放置。

- [Minecraft Java 1.20](https://feedback.minecraft.net/hc/en-us/articles/16499677456781-Minecraft-Java-Edition-1-20-Trails-Tales)
- [Don't Starve Together Set Pieces](https://dontstarve.wiki.gg/wiki/Set_Piece/DST)
- [Cataclysm-DDA JSON mapgen](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/MAPGEN.md)
- [Luanti Schematics](https://api.luanti.org/schematics/)

## 源码与验证

`encounters.json` 为六个新增模板声明 `introducedIn: 4`。路线规划缓存以种子和生成版本为键。筛选规则如下。

```ts
const templates = encounterTemplates.filter(
  (piece) => (piece.introducedIn ?? 3) <= generation,
);
```

`activateEncounter` 先检查发现记录，再判断发掘条件。满足条件才写入 `spent`，并返回由世界种子确定的奖励。

```ts
if (site.trigger.event.kind === "excavate" && !hasCopperPickaxe) {
  return { status: "needs-pickaxe" } as const;
}
progress.spent.push(site.id);
```

- 单测 425/425。种子 0、42、2026 均生成 14 种奇遇，并通过生物群系、间距、离营地距离与可达性相关断言。第 3 版同种子奇遇清单的 SHA-256 全部与上传基线相同。
- 类型、Biome、依赖拓扑、数据校验、hygiene、生产构建、入口检查和 gzip 包体预算通过。
- 生产版 Chromium 冒烟验证新建种子、发现路标、定向、铜镐提示、掉落拾取和读档幂等。相邻的 4 项生存 HUD 回归及 1 项世界存档失败回归通过。
- 触屏、其他浏览器和长期平衡尚未试玩。浏览器回归使用已布置的存档检验实际交互，因此铜镐的研究及制作过程由原有配方和入口提供。

---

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

---

## 本次合并的关键改动与验证

- `ecologyPlantSeeding.js` 在跨块时只回收满足 `isPristineWildPlant(plant) && far(...)` 的植物，删除固体植物前标记碰撞地图需要刷新。区块驻留发生变化时继续补种。
- `save.js` 在生产版读取原正式版世界目录和槽位。新版存档优先读取 `emberwood-survival-1:g5` 槽位。`saveCodec.js` 保留旧版时间和作物迁移。`survivalEntryModes.js` 把存档记录的地图代数传给生成器，经典无种子存档继续使用经典地形。
- `campCrafting.js` 同时保留遗址解锁配方和制作完成后的焦点规则。`farmCareAndFood.js` 纳入新食物，并保留吃完补给后切换到下一条的焦点规则。

**本地门禁**　类型检查、Biome（含 `pnpm fix`）、依赖和依赖预算、数据校验、源码卫生、Knip、生产构建、双入口和包体预算均通过。合并后的全量单测通过 437/437。首轮在浏览器并行运行时，既有流场耗时用例有一次超过阈值，之后单独运行全量套件通过。最终生产 gzip 总计 1,907,705 B，最大 JS 315,223 B。

**浏览器回归**　最终生产构建的 26 项 Chrome 测试全部通过，覆盖跨块种植、正式版存档、群系、风物调查、野炊、商队、耕作、添柴、键盘焦点、HUD 更新和存档失败时的世界切换。

**待验证**　真机触屏、Firefox/WebKit 和长途探索时的帧耗时。先前已经写丢的植物需要从未受影响的备份恢复。

---

## 无头模拟与启动门禁的实现和验证

- `createSimulation({ seed })` 复用 `createRun` 和 `step`，为无头运行提供确定性默认 run ID。`SimulationClock` 从调用方获得时间，默认以 1/60 秒固定推进，并受配置的最大步长限制。`stepTicks(n)` 忽略暂停和变速，供测试直接推进。移动样本与按键边沿分别处理，边沿留到下一个实际 tick 消费一次。浏览器适配层限帧处理异常长的单帧。
- `SimulationState` 集中持有 run 与待消费事件，`snapshot()` 为世界、英雄、实体、时间、元素和待消费事件提供分离的只读类型投影。浏览器的 `RunSession` 把逐 tick 规则调度交给模拟层，继续处理保存、成就与 UI 输出。`GameScene.update` 调用 `SceneRunInput` 并消费输出，清除暂停前的待处理输入。
- `validateGameData` 先收集结构错误，再校验可安全读取的数据引用。保留首个错误的文件字段前缀，附上可定位的条目 ID；同阶段的多个注册表错误和引用问题会合并。Adventure 在加载 App 前校验，Canvas Survival 在启动前共用校验，CLI 继续检查辅助 JSON 和素材。可选的常规网络调参读取位于 `game/runtime/loadSurvivalTuning.ts`。
- `pnpm test:simulation` 8/8。种子 42 在 Node 推进 1000 ticks，分段重放和变帧率重放相同，短日夜配置经过四次黄昏及黎明。Node 检查没有 `window`、`document`。常规与无 DOM 的 `tsc --noEmit`、Biome、依赖、数据、卫生、Knip、453/453 单测和生产双入口构建均通过。首次全套检查有一个既有流场最大耗时断言波动，单独复跑通过，阈值沿用原值。
- Chrome 生产冒烟 29/29，覆盖冒险启动、剧情门禁、键盘暂停、触控移动与攻击、永夜备战、生存农事和存档失败恢复。开发版冒烟 2/2，覆盖视图生命周期、键盘输入、帧限制和零启动错误。拦截开发版 `tiles.json` 并注入 `door: -1` 后，`/` 和 `/survival.html` 均显示 `tiles.json.door` 并阻断入口。
- 本轮变更的代码文件均在 300 行以内。Canvas Survival 的既有规则仍走其旧帧循环，其他旧有超长文件由仓库门禁追踪。未进行长时手玩、Firefox/WebKit 或真机验证。

---

## 属性反应与梯度的变更及验证

- `resolveElementReaction` 以 `max(地表湿度, 降水湿度, 邻域湿度 × 扩散系数)` 计算可燃性。升温采用温差与导热系数。达到相变阈值时，`ElementGrid` 写入既有融水格并发出 `element.steam`，达到饱和条件时清除火光。地块、交互物和临时冰层各提供对应属性。五字段元素存档行沿用原格式。
- `assessHarvest` 比对工具等级与目标硬度并计算工作时长倍率。Survival 采集把倍率应用到动作间隔。铁矿沿用普通镐可采，霜晶矿和开掘遗址需 Copper Pickaxe。Adventure 采集入口用同一规则检查手持能力。
- `spatialTier` 取距离与深度进度的较高者，再映射到连续 Tier 1–5。普通敌人的成长取出生坐标，Adventure 掉落则取死亡坐标。Adventure 敌人和 Survival 有种子敌人的血量、攻击与警觉可随位置增长。Survival 矿种选择与遗址掉落按位置加权，必掉物品仍为必掉。旧档保留已保存的生命值、已采集和已触发记录，新的血量上限可通过原存档读入器。
- `readAnchorCompass` 在持有道具时返回方向、距离和信号。HUD 接收纯数据，按方向旋转并随接近加强光晕。Adventure 配方收集矿石后解锁，需二级营火、铁锭和余烬粉各一份。
- 专项单测 8/8，覆盖雨水灭火、邻格饱和、热融原生冰和临时冰、工具门槛、连续曲线、真实掉落、缩放血量存档、指南针与无效配置。`tsc --noEmit` 的前端和无 DOM 入口、Biome、依赖、卫生、数据、Knip、464/464 单测、双入口和包体预算均通过。
- Chrome 生产冒烟 9/9，覆盖制作指南针并显示方向、制作窗口、遗址开掘与保存、边疆生成和旧存档重载。最终生产构建复查指南针和遗址 2/2。实际远区战斗的长时平衡、Firefox/WebKit 及真机触控待验证。Eternal 使用其现有波次生命成长。距离矿种权重会影响旧世界中尚未开采的矿种分布。

---

## 本轮信息透明模块源码与验证

| 职责 | 完整源码 |
| --- | --- |
| 启动期反向索引 | [LookupIndex](../src/frontend/src/core/lookupIndex.ts)、[Survival 数据接入](../src/frontend/src/survival/survivalLookupIndex.js)、[Adventure 数据接入](../src/frontend/src/game/scenes/adventureTransparency.ts) |
| 背包、合成和箱内归拢 | [InventoryCraftUX](../src/frontend/src/survival/InventoryCraftUX.js)、[存储规则](../src/frontend/src/systems/survival/packStorage.ts)、[Survival 合成](../src/frontend/src/survival/campCrafting.js)、[Adventure 合成](../src/frontend/src/systems/crafting.ts)、[存档](../src/frontend/src/survival/saveCodec.js) |
| 只读世界详情 | [WorldLookupOverlay](../src/frontend/src/shared/WorldLookupOverlay.js)、[Survival 详情读数](../src/frontend/src/survival/survivalWorldDetails.js)、[生长倍率](../src/frontend/src/systems/survival/plantGrowth.ts) |
| 覆盖与设施 | [CoverageDataLayer](../src/frontend/src/survival/CoverageDataLayer.js)、[Adventure Graphics](../src/frontend/src/game/scenes/adventureCoverage.ts)、[覆盖网格](../src/frontend/src/shared/coverageGrid.ts)、[设施规则](../src/frontend/src/systems/survival/facilities.ts)、[数据表](../src/frontend/src/data/survivalConfig.json) |

```ts
// LookupIndex 读取时只按键取表，不扫描配方、订单或敌人数组。
get(id: string, mode: "sources" | "uses"): readonly LookupRow[] {
  return this[mode].get(id) ?? [];
}
enemyDrops(id: string): DropTable {
  return this.drops.get(id) ?? [];
}
```

- 单元测试覆盖反查、概率、合成容量、拆堆、匹配入箱、重叠色阶、灌溉、哨塔命中与处理器耗损。用 `node tests/run-unit-tests.mjs tests/transparency.test.ts` 定向运行。
- 最终门禁通过。`pnpm typecheck` 两套 `tsc --noEmit`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test` 468/468、`pnpm build`、`pnpm knip` 和 `pnpm check:production`。
- Chrome 生产构建专项 4/4，覆盖反查回退、批量合成、虚影、拆堆重载、作物与炉子读数、三档覆盖、实际建箱、同类堆叠及 Adventure 的 H 光照与 G 调暗。相关合成、键盘及快捷栏回归 10/10。浏览器用例在 [transparency.smoke.spec.ts](../tests/e2e/transparency.smoke.spec.ts)。
- 跨浏览器和触屏模拟结果见文末本轮复验。实机触屏和长时游戏内平衡仍待验收。

---

## 本轮跨浏览器复验结果

| 生产浏览器 | 键鼠 | 触屏模拟 |
| --- | ---: | ---: |
| Firefox 146.0.1 | 4/4 | 2/2 |
| Playwright WebKit | 4/4 | 2/2 |
| Chrome | 4/4 | 2/2 |

最终构建运行同一套 18 项用例，全数通过。触屏模拟使用 Playwright 的触摸事件，覆盖 Survival 查询回退、批量合成、拆堆、选中堆叠入箱、只归拢同类、重载与 Coverage 轮换，也覆盖 Adventure 的 Coverage 按钮。桌面用例在 R、U 两种标签页分别验证关联跳转与 Back，并检查 Adventure 关闭查询后还能立即用 H 切换光照。

**修复与关键路径**

- WebKit 关闭原生查询弹窗后，焦点可能仍短暂停在弹窗里的按钮上。关闭时同步移出焦点并恢复触发控件；弹窗只在打开时拦截键盘。见 [lookupDialog.js](../src/frontend/src/shared/lookupDialog.js)。
- 触屏使用同一套合成和拆堆规则。入箱按选中的格子扣减，验收用例把木材分成 2 和 1，存入 1 后验证另一格仍有 2，再用匹配入箱归拢。见 [InventoryCraftUX.js](../src/frontend/src/survival/InventoryCraftUX.js)。
- 合成和取回补入物品时先填同类未满堆叠，再占空格。包里已有种子 4 时，批量合成 4 份能合并为种子 8。定向单测还覆盖只有原堆叠剩余空间时的一批合成。见 [packStorage.ts](../src/frontend/src/systems/survival/packStorage.ts)。

```js
dialog.addEventListener("keydown", (event) => {
  if (dialog.open) event.stopPropagation();
});
```

**项目检查**　`pnpm typecheck` 两套 `tsc --noEmit`、`pnpm fix`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test` 468/468、`pnpm build`、`pnpm knip`、`pnpm check:production` 均通过。当前 Windows 沙箱里 Firefox 原生进程无法完成启动，最终验收使用普通 Windows 用户环境。

**待验证**　物理触屏、iOS/Android 实机滚动和长时多设施覆盖。浏览器触屏模拟结果见上表。
