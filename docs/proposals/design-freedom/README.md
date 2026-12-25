# 开发自由与思想内核 · v1.2 审议稿

**当前状态：待所有者审议，未生效。** [宪章草案](THEME_CONSTITUTION.md) · [叙事脊柱草案](NARRATIVE_SPINE.md) · [逐项裁决对照](decisions.md) · [生效记录](../../OWNER_DECISIONS.md)

游戏大纲和主题约束玩家最终能理解的世界。入口、玩法、地图、奖励、引擎与算法解决具体问题。只要不触碰仍有效的专项决定，在任务范围内可以重做、替换、合并或退役实现。用已有 PR、交接和测试记录证据，无需为每个新点子建立一套审批流程。

## 先看哪些决定

| 事项 | 候选方向 | 本次未授权的动作 |
| --- | --- | --- |
| P1、P2、P4 | 生存作为当前主线。允许模式独立或融合，三时代可由多种入口呈现。 | 不改标题页、营地旅行或 Eternal。 |
| P5、P6、X1 | 按行为区分迁移、替换与退役。保留原承诺的部分验对等，变化部分验新目标。 | 不删除入口、用例或存档，不自动迁移状态行。 |
| T1–T4 | 任务范围内允许隔离研究，允许替换技术，重大集成按权限和证据处理。 | 不切换引擎，不增加服务、生产依赖或开销。 |
| D5a、D5b、C7b | 生态压力可由环境产生。分开审议人类探险、鹿与其他未来形态。 | 不开放新战斗，不关闭旧狼压力，不把野生捕食当成玩家杀伤。 |
| C2、C5、C6、C8、N3、V1–V4 | 从单个零件移到完整体验审查，保留叙事事实、中性反馈、恢复路径与可访问性。 | 不豁免主题审查，不引入新历史分支。 |
| R3 | 单独审议 v1.2，保留历史批准记录，避免用文件摘要推断批准。 | 不代签、不覆盖已跟踪的候选文本或机器字段。 |

## GitHub 源码与反例

先独立核对开源游戏和引擎，再对照本项目。按能否直接检查设计说明、实现与失败边界选择案例。以下链接固定到本次读取的提交。均为静态研究，未移植代码或宣称性能收益。

| 项目与实际证据 | 对本方案的影响 | 不直接照搬的做法 |
| --- | --- | --- |
| Thrive 的[独立原型仓库](https://github.com/Revolutionary-Games/thrive-prototypes/blob/e81c7d780d5c4600a91ce0a5e75b6778fe82e50a/README.md#L1-L10)按实验分目录。[AutoEvoRun](https://github.com/Revolutionary-Games/Thrive/blob/30161e867840151b90abb8129fb33ac26b6298a8/src/auto-evo/AutoEvoRun.cs#L313-L329)在应用结果前检查计算是否结束。 | 分开验证“新生态能否运行”和“何时可写入世界”。失败试验不能损坏当前进度。 | 不沿用原型仓库直写主线的权限，也不推断计算结束即代表生态平衡。 |
| Cataclysm-DDA 的[内容退役文档](https://github.com/CleverRaven/Cataclysm-DDA/blob/c8dcaf5826ff960c757917331dc077e885fd3c36/doc/JSON/OBSOLETION_AND_MIGRATION.md#L39-L43)区分移除与替换。[物品工厂](https://github.com/CleverRaven/Cataclysm-DDA/blob/c8dcaf5826ff960c757917331dc077e885fd3c36/src/item_factory.cpp#L4720-L4743)按标识查找替换关系，特定变体另行处理。 | 删除功能前追踪残余引用、数据身份与消费路径。地图可以换，新旧对象的意义需说明。 | 不引入跨历史试玩版本的永久迁移义务。 |
| Endless Sky 的[贡献说明](https://github.com/endless-sky/endless-sky/blob/a7adf423583b4b9b0cdfada68e0a123ea1d8121a/docs/CONTRIBUTING.md#L16-L20)要求解释对游戏体验的价值。[测试代码](https://github.com/endless-sky/endless-sky/blob/a7adf423583b4b9b0cdfada68e0a123ea1d8121a/source/test/Test.cpp#L470-L547)执行条件断言、输入和导航。 | 旧标题和画布检查之外，验证玩家能做什么、做完后发生什么。 | 不以逻辑测试取代浏览器、触屏或视听验证。 |
| Widelands 的[回归程序](https://github.com/widelands/widelands/blob/c5ceba048802cea09929a668f1750eca3ea051f9/regression_test.py#L254-L267)加载测试产生的存档，并继续追踪后续存档。 | 对有多段恢复的玩法，验证操作、保存、重载、再次操作与重载，核对同一世界和回执。 | 不要求每个纯外观变更重复完整恢复矩阵。 |
| Godot 的[提案说明](https://github.com/godotengine/godot-proposals/blob/77947dca0c03fe6d79ea0a780a14182b0b34bce1/README.md#L60-L71)要求先说实际问题，再列具体方案和替代办法。 | 先说玩家遇到什么问题，再比较复用或重写。 | 不新增外部提案平台或强制模板。 |
| Bevy 的[RFC 指南](https://github.com/bevyengine/rfcs/blob/a210713fbc969c71e4ea8b9d64a61d0eaccee1a4/README.md#L7-L13)区分重大设计与日常迭代，[接受设计后仍需实现](https://github.com/bevyengine/rfcs/blob/a210713fbc969c71e4ea8b9d64a61d0eaccee1a4/README.md#L35-L41)。 | 专项裁决用于冲突和重大取舍。普通改动沿用原有任务及审查，方案认可和集成结果分开记录。 | 不移植其团队投票机制。 |

## 比第一稿更具体的取舍

1. **玩法自由与已有决定。** 第一稿广泛建议解锁通关条件。这里保留 D2 的可选证据地位和 D6 在双印仍有效时的约束。只有具体方案需要改变它们才处理对应差异。保留 D4 既得权益，取得方式另议。
2. **替换可以发生在同一个测试内。** 围栏操作和重载连续性可以有不同去留。[切换清单](../../SURVIVAL_MERGE.md)给出具体拆分例子。无需保留失去产品意义的容器，也不能只因测试失败就宣布旧行为过期。
3. **实验需要退出路径。** 先描述不成立时如何停止或回退。测量结果、集成通过、采用产品设计、授权切换是四件事。小改动复用现有交接。完整审议表只服务这次治理修订。
4. **正式事件与内部状态分开。** 本稿维持 D7 对新增观察事件的限制。原型可以研究内部生态状态，不能借机修改世界事件、真实目击证据或 v6 回执。

## 用探索替换检验规则

Tidal 2.4 的目标是直接替换探索模式部分。保持仓库外实验隔离。以 2.3 对照、v8 为研究基线，观察跨季食物链、繁殖与死亡、植被和养分循环。对照多种子种群轨迹、CPU、水沙守恒、镜头独立性、保存恢复和离线演化。沿用各自有效指标，不把其他模块数字当作阈值。

检查旧入口和新体验时，分别追踪 [旅行路由](../../../src/frontend/src/adapters/launchIntent.ts)、[会话](../../../src/frontend/src/features/forestEdge/view/session.ts)与[未来适配器](../../../src/frontend/src/adapters/futureAdapter.ts)。如果新食物链不再产生原定狼压力，提交 D5a 差异。若重载能进地图但重复发放旅行回执，属于持续承诺的回归。二者不能用同一个“旧测试失败”结论处理。

## 生效与回退

1. 使用[固定主线规则](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md)和[已批准宪章](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md)审查。仓库文件 v1.1 仍标明待批，见 [#132](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/132)。本次不追认它。
2. 所有者可按编号采纳、保留、改写或暂缓。未答项维持原范围与期限。核对互相依赖的选择，去掉未获采纳的例外，修订实际条文后再核对差异。记录裁决来源、生效日和替代关系。不要将本草稿原样作为已生效文本。
3. 仅所有者可正式修宪。批准后成对更新正式宪章与脊柱，按目标路径调整相对链接，复核 §1、§12、版本、LF 摘要和 AGENTS 字段，同时校准 PR 自查表和审查提示词。修宪与游戏内容分离。仍须完成适用审查与门禁。
4. 讨论未通过时现行规则继续适用。该文档候选没有改变运行时或存档。后续若切换失败，恢复已验证入口、保留数据与失败证据，按当前授权处理。
