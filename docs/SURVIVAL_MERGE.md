# 生存主线迁移清单

> 下表记录当前建设路径和覆盖缺口。[P5 与 X1 提案](proposals/design-freedom/README.md)未生效时，继续执行本页原删除条件。直接替换的目标不代表旧玩法已获准退役。

基线为 [main @ fe2cef0](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/fe2cef0374533607a4a96e044ef020f957946846)。目标见 [PR-A](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/128)。迁移期间保留三个入口，过去与未来从生存营地进入。Eternal 独立待议。

每个迁移 PR 更新对应行。把状态改为“迁移中”“已验证”或“已切换”时，附上 PR、受测提交和新入口测试结果。跨区域改动逐行更新。下表链接指向现有回归或相关夹具，尚未证明新入口功能对等。表中没有已获准删除的区域。

## 入口与证据

- [路由](../src/frontend/src/adapters/launchIntent.ts)区分首页、直接入口和世界旅行。冒险可由 `/#adventure` 进入，林缘直达 `/forest-edge.html`。表中“过去”和“未来”指营地发起的旅行，复用相应页面。直接打开页面不能验证带世界身份的旅行。
- [冒险区域](../src/frontend/src/data/regions.json)按实际 ID 列出。[林缘地标](../src/frontend/src/data/forestEdge.json)和[水域](../src/frontend/src/data/forestWater.json)按相连地点分组。独立林缘探险和未来鹿形态分别验收。
- [功能开关](../src/frontend/src/core/features/flags.ts)控制的增量继续默认关闭。沿用[所有者裁决](OWNER_DECISIONS.md)对当前存档、已获胜利、设备解锁、动物形态和回执的保护。

## 区域与切换条件

| 区域 | 内容 | 当前入口 | 状态 | 现有相关测试 | 删除旧实现前还需验证 |
| --- | --- | --- | --- | --- | --- |
| 营地与往返 | 新建、占验、修台、修渠、结算 | 首页 `/` → 生存营地 | 已接通部分流程 | [重复出发与已结算链接](../tests/e2e/camp-travel-contract.smoke.spec.ts)、[中断恢复](../tests/e2e/world-transitions.smoke.spec.ts)、[first-cycle](../tests/e2e/first-cycle.smoke.spec.ts)、[present-camp](../tests/e2e/present-camp.smoke.spec.ts) | 覆盖返营、强制刷新、单次扣费与回执重放，区分旅行与目击 |
| 独立生存 | 种子世界、地图、存读档 | `/survival.html` | 保留 | [survival-map-receipts](../tests/e2e/survival-map-receipts.smoke.spec.ts)、[survival-pause-focus](../tests/e2e/survival-pause-focus.smoke.spec.ts) | 验证独立世界恢复与营地档隔离，确认新地址能安全继续 |
| camp_edge | 林边营地、旧地窖图纸 | 过去 | 已接通取图 | [past-anchor](../tests/e2e/past-anchor.smoke.spec.ts) | 再次取图与刷新不得重复授予图纸或结算 |
| frozen_brook | 伐木营地、冰面、爪痕车 | 营地降临台 → Frozen Brook，保留冒险 | 候选接入，待审查 | [营地往返](../tests/e2e/frozen-brook-camp.smoke.spec.ts)、[滑行与装备](../tests/frozenBrookCamp.test.ts)、[adventure-ice-footing](../tests/e2e/adventure-ice-footing.smoke.spec.ts) | 验证冰面滑动、装备差异和车旁线索 |
| burnt_caravan | 商队残骸、树脂桶、火披风记录 | 冒险 | 待迁移 | [adventure-barrel-journal](../tests/e2e/adventure-barrel-journal.smoke.spec.ts) | 核对桶的可及距离、使用结果与日记 |
| old_mill | 二级营地门、磨坊中继、余烬印 | 冒险 | 待迁移 | [adventureSealPickupObjective](../tests/adventureSealPickupObjective.test.ts) | 覆盖门禁、中继、拾取后重载及目标切换 |
| deep_woods | 霜沼、中继、药篮 | 冒险 | 待迁移 | [ldtkAdapter](../tests/ldtkAdapter.test.ts) | 补足真实地图路径、碰撞、中继和药篮交互，夹具只验证映射 |
| herbalist_hollow | 药师谷小径、石臼 | 冒险 | 待迁移 | [adventureMarshglassSnail](../tests/adventureMarshglassSnail.test.ts) | 验证沼泽边界、生态点、石臼及返回路径 |
| ice_gorge | 冰峡门、守卫、中继、历史印记 | 冒险 | 待迁移 | [dataValidator](../tests/dataValidator.test.ts) | 校验磨坊印前置、守卫和 D6 历史印记不可代替指定印记 |
| blackened_outpost | 北哨门、镜灯、第 17 页 | 冒险 | 待迁移 | [adventure-mirror-lamp-index](../tests/e2e/adventure-mirror-lamp-index.smoke.spec.ts) | 验证开门、最后一盏灯及记录恢复 |
| frost_ridge | 山脊门、风暴、山顶火守与印记 | 冒险 | 待迁移 | [adventureStormDrainJournal](../tests/adventureStormDrainJournal.test.ts)、[adventureSealPickupObjective](../tests/adventureSealPickupObjective.test.ts) | 验证装备对耗光的影响、山顶印获取与重载 |
| beacon | 三级营地门、两枚指定印、东端灯塔 | 冒险 | 待迁移 | [adventure-missing-seal](../tests/e2e/adventure-missing-seal.smoke.spec.ts) | 按 D1、D2 验证缺印、对准星环及重燃，保留胜利记录，不强制取得核心 |
| 未来东岸 | 鹿、林间穿越、主动观察与返营 | 未来 | 已接通鹿形态 | [future-deer](../tests/e2e/future-deer.smoke.spec.ts)、[first-cycle](../tests/e2e/first-cycle.smoke.spec.ts) | 覆盖干渠和通水、观察距离、独立时钟、非战斗与返营 |
| 木屋与伐木点 | 木屋、伐木选择、黄昏到达 | 林缘 | 待迁移 | [forest-logging-arrival](../tests/e2e/forest-logging-arrival.smoke.spec.ts)、[forest-edge](../tests/e2e/forest-edge.smoke.spec.ts) | 保留时间边界、夜狼压力与清晨恢复 |
| 花园与林下 | 围栏、蕨丛、浆果地 | 林缘 | 待迁移 | [forest-garden-centers](../tests/e2e/forest-garden-centers.smoke.spec.ts)、[forest-edge](../tests/e2e/forest-edge.smoke.spec.ts) | 核对采收、碰撞、重载及围栏位置 |
| 瞭望台与南岭 | 移动、地形与动物踪迹 | 林缘 | 待迁移 | [forest-held-movement](../tests/e2e/forest-held-movement.smoke.spec.ts) | 补齐两地的到达和观察用例，保留键盘、触屏与松键行为 |
| 河岸与小岛 | 北浅滩、南芦苇岸、出航窗口 | 林缘 | 待迁移 | [forest-keyboard-shoal](../tests/e2e/forest-keyboard-shoal.smoke.spec.ts)、[forest-island-departure](../tests/e2e/forest-island-departure.smoke.spec.ts) | 验证两岸涨落水阻挡、通行和出发预报 |
| 地下河 | 水门、高岸井、石井道、上下层 | 林缘 | 待迁移 | [forest-edge](../tests/e2e/forest-edge.smoke.spec.ts)、[forest-cavern-cache](../tests/e2e/forest-cavern-cache.smoke.spec.ts) | 覆盖两条出入口、井绳、夜间提示及洞内重载 |
| 芦苇堰与回湾 | 两条支流、回流及苗圃 | 林缘 | 待迁移 | [forest-weir-next-flow](../tests/e2e/forest-weir-next-flow.smoke.spec.ts)、[forest-nursery-wood](../tests/e2e/forest-nursery-wood.smoke.spec.ts) | 复核分流预报、材料不足及建造结果 |
| 栖息地 | 北坡、南洼、溪边果丛与南草甸 | 林缘 | 待迁移 | [forest-nursery-wood](../tests/e2e/forest-nursery-wood.smoke.spec.ts) | 补齐生长、鸟群时段、动物活动与人类痕迹的观察测试 |
| 探险传承 | 继承、重启、失效标签页 | 林缘 | 待迁移 | [forest-edge](../tests/e2e/forest-edge.smoke.spec.ts)、[forest-stale-checkpoint](../tests/e2e/forest-stale-checkpoint.smoke.spec.ts) | 覆盖中断重试与过期写入，保留原探险数据 |
| 溯源图谱、古树与灯塔 | 证据、年轮、刻痕 | 营地与未来 | 默认关闭 | [world-v6](../tests/e2e/world-v6.dev.spec.ts) | 分别验证开启只读、关闭产物无泄露，保留既有目击语义 |
| 狼与鸟 | 气味和领地、飞行和林冠 | 未来 | 默认关闭 | [wolfScentView](../tests/wolfScentView.test.ts)、[birdCanopyView](../tests/birdCanopyView.test.ts) | 保留非战斗约束，补齐新入口启用和禁用路径 |
| 机制武器 | 器物和跨时代线索 | 冒险与营地 | 默认关闭 | [mechWeapons.js](../tests/mechWeapons.test.js) | 保留器物语义与现有战斗契约，验证开关隔离 |
| Eternal | 独立配装与竞技场 | 首页 | 待所有者裁决 | [first-cycle](../tests/e2e/first-cycle.smoke.spec.ts) | 保留入口及配装，等待单独裁决 |

## 变化类型与验收依据（待批）

在受影响行的证据中标明变更类型、继续保护的行为、预期差异、对应测试和回退办法。混合变更按行为拆分。一个 PR 可以同时替换地图、保留旅行并淘汰某项操作。

| 类型 | 评审要回答的问题 | 验证与旧覆盖 |
| --- | --- | --- |
| 保留行为，迁移实现 | 什么操作及失败结果必须一致？ | 同一候选比较旧路径与新路径。保留语义、桌面、触控与恢复验证。 |
| 直接替换或重做 | 新目标是什么，哪些旧要求有依据地改变？ | 给出新体验的成功、受阻与恢复证据。未变行为继续回归。混合用例拆出存档、输入、身份等持续风险。 |
| 获准退役 | 哪些行为确认结束，谁还依赖它？ | 查引用、动态发现、旧地址、数据、关卡、资源与剩余操作。只处理无剩余用途且获批的断言和实现。 |
| 隔离试验 | 要验证的假设和反例是什么？ | 记录对照、失败与成本，不改生产入口、状态列或用户数据。原型结果不能证明集成通过。 |

若旧、新目标互斥，先在固定旧提交留存风险对照，再在同一切换候选验证新目标及持续承诺。缺少替换依据时不要靠删除失败断言解决冲突。旧入口存续期继续运行原用例。以下第 2–4 项所涉数据、审查、回退与授权要求不随类型改变。

### 探索替换示例

- [入口门禁](../tests/e2e/quality-gate.spec.ts)核对 Forest Edge 标题及地图画布。保留旧入口时继续检查。若获批改名或更换视图，在新目的地验证可见、可操作、首个有效输入及失败恢复，不制造占位画布。
- [围栏与重载](../tests/e2e/forest-edge.smoke.spec.ts)混合了具体建造动作和持久化。若建造被替换，用新玩法中的真实状态变化复验重载、触控、异常数据与恢复。
- [独立探险会话](../src/frontend/src/features/forestEdge/view/session.ts)与[未来适配器](../src/frontend/src/adapters/futureAdapter.ts)共享模拟和存档解析。分开验证直达、营地出发、鹿形态、观察、刷新、返营和回执。旧压力与新生态发生冲突时核对 D5，不能以共享代码推定两个体验同步退役。

## 每行共同的删除条件

下列为现行条件。若 P5 生效，第 1 项中的入口和对等要求仅适用于保留行为的迁移，其他类型按上表验证。若 P6 另行生效，按获准的地址处置验证旧链接和失败恢复。

1. 先在生存入口增加对应测试，覆盖原行为、失败分支、桌面和触屏。对照旧路径验证功能对等，提供同一候选的通过证据。旧测试在此之前继续执行。
2. 涉及旅行时核对出发、返营、刷新、恢复、重复操作与原始回执，防止跨世界写入。涉及入口切换时先增加[路由测试](../tests/launchIntent.test.ts)和浏览器重定向测试，覆盖旧地址、必要查询参数、片段、续玩和无重定向循环。
3. 查清动态加载、共享数据、存档读取、启用与禁用路径和剩余调用方。保留可恢复版本，记录回退办法。待迁移的冒险与林缘代码不纳入 Knip 清理，继续执行现有检查。渲染路线裁决前暂缓批量 JS → TS 转换。
4. 对照[宪章](THEME_CONSTITUTION.md)和[叙事脊柱](NARRATIVE_SPINE.md)复核内容，完成适用的独立审查与门禁。获得对应切换和删除授权后，才移除已被覆盖的旧实现与用例。
