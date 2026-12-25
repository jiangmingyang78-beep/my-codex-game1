# 逐项裁决对照

[返回审议说明](README.md) · [原所有者记录](../../OWNER_DECISIONS.md) · [存量审计](../../audits/CONSTITUTION_LEGACY_AUDIT.md) · [原宪章批准范围](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L172-L185) · [脊柱原勾选记录](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L115-L121)

以下 73 行是同一历史决定中可分别审议的部分及现行约束。编号沿用前稿，仅用于此次答复。链接定位原条款。所有者已答复。除 T1、C6 按批注修改及 D3b 明确拒绝解除外，其余建议均同意，包括 D1a。原文列保留历史依据，建议列反映答复。维持原状不续期，正式文本仍待核对。落实时若采纳部分内容，核对 P1/P2/P4 与 R3、P5 与 X1、D1a 与 D6、D1b 与 C2/B4、D5b 与 C7b、D7 与 FD1/FA/FB 的关系。

## 主游戏与开发自由

产品方向有所有者问答。过渡条件、现有工程约定及新建议单独标注。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [P1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L35-L41) · 明确裁决 | **生存是否唯一** 冒险与 Forest Edge 并入生存，生存是唯一主游戏。 | **调整** 保留现在的生存体验及三时代叙事。生存为当前主线，允许独立、并列或融合模式，取消“只能有一种主游戏”的长期限制。 |
| [P2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L35-L41) · 明确裁决 | **过去、未来的入口** 现在的营地为出发点，从营地前往过去和未来。 | **调整** 保留现在作选择、过去留痕、未来回响。营地往返为当前方案，也允许其他进入和返回方式。 |
| [P3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/SURVIVAL_MERGE.md#L41) · 明确裁决 | **Eternal** 去留另议，当前入口及配装受保护。 | **保留** 仍单独待议。本轮不决定最终去留，继续保护当前入口及配装。 |
| [P4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md#L5-L11) · 现行规则 | **新玩法归属** 新玩法默认在生存主线，冒险与 Forest Edge 只修缺陷。 | **调整** 解除路径限制。根据玩法目标选择合适的运行时与入口，避免重复开发。Tidal 仍按直接替换探索部分处理。 |
| [P5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/SURVIVAL_MERGE.md#L43-L48) · 现行规则 | **旧功能对等** 区域退役前必须在生存中功能对等并通过测试。引文未逐条确认该条件。 | **调整** 保留行为验对等，改变行为验新目标，明确淘汰的行为验依赖清理及对剩余功能的影响。适用门禁及删除授权继续有效。 |
| [P6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md#L75-L78) · 现行规则 | **旧入口生命周期** 切换前维护三个入口，切换后旧地址须重定向。 | **调整** 切换前仍可用。切换时按已确认的入口方案验证继续、旅行、回退和旧地址处置。区分旧链接的访问承诺和输出文件数量。旧地址仍有调用方时保持可达或安全引导，替换构建和检查需单独验证。 |
| [T1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L5-L9) · 明确裁决 | **自主技术创新** 开发期禁止擅自尝试未经验证的原创技术，创新研究需事前单独授权。 | **调整** 先搜索开源游戏并核实源码，确认需求超出已有实现直接提供的能力后，AI 可自主研究并验证原创技术，见 T4。研究不得自动进入主线。 |
| [T2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md#L75-L78) · 现行规则 | **引擎与工具链** React、Phaser、Canvas、Vite、pnpm、Node 及现有加载方式受约束。 | **调整** 记录为当前可复现环境，允许按任务替换引擎、渲染、构建或工具链。实际替换时交付等效构建、验证、资源加载和回退证据。 |
| [T3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md#L48-L57) · 现行规则 | **客户端与数据实现** 纯客户端、localStorage、JSON、现有接口与分层路径。 | **调整** 保留状态归属、数据一致性、可测试性和存档安全。允许更换存储、接口与目录。引入联网服务、数据外发或费用仍需相应授权。 |
| [T4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/GOVERNANCE.md#L5-L10) · 现行规则 | **技术调研与实施权限** 选型须广泛检索，重大变更须隔离验证并单独核权。 | **调整** 保留项目核查、成熟方案比较、许可和失败证据。在生效技术政策允许的范围内，任务内可自行做可逆实验，结论有足够依据即可停止扩搜。T1 未采纳时，原创研究仍须事先授权。重大实施、破坏性操作仍按授权范围处理。 |

## 旧玩法与胜利条件

Task 09 的 D1–D6 经采纳，D7 有后续收窄。将玩法条件和既得权益分开，避免以重做玩法为由清除数据。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [D1a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L45-L50) · 明确裁决 | **两枚余烬印** 保留磨坊与山顶两枚指定印。 | **调整** 解除双印的永久绑定，保护已获双印进度与胜利。未来可用其他机制表达同一大纲。与 D6 联读。 |
| [D1b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L49) · 明确裁决 | **星环与点灯次序** 东端既有灯塔先对准星环，再重燃，完成理解步骤。 | **调整** 保留灯塔前身及理解或修复的体验。允许替换地点交互、操作和结算顺序，不抹去观天台历史。 |
| [D1c](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L17) · 明确裁决 | **已获胜利** 保留已取得的胜利。 | **保留** 新规则不反向取消已有胜利。与存档版本支持分开。 |
| [D2a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L50) · 明确裁决 | **灯塔核心** Beacon Core 作为可选历史证据。 | **保留** 保留可选历史证据。未来若更换道具载体，先说明对现有道具和记录的影响。 |
| [D2b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L50) · 明确裁决 | **击败守塔人与获得塔芯** 二者都不得成为必要胜利条件。 | **保留** 维持两项非必需条件。玩法自由本身不能证明需要新增通关门槛。 |
| [D3a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/audits/CONSTITUTION_LEGACY_AUDIT.md#L11-L17) · 明确裁决 | **七类相遇的生态成因** 雪鼬、霜鼠、灰狼、影猞猁、霜鸦、磨坊蜘蛛、冰原公羊有生态解释与回响。 | **保留** 这些相遇存在时保留生态关联与可观察的原因。未将七个物种列为全部新模式的必备清单。 |
| [D3b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L51) · 明确裁决 | **七类相遇的战斗和掉落** 保留原战斗和掉落。 | **保留** 所有者拒绝解除。过去模式采用地牢、肉鸽式纯战斗玩法，七种相遇均保留战斗和掉落。 |
| [D4a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L52) · 明确裁决 | **Gale 解锁** 设备级解锁，现条件是击败磨坊监工。 | **调整** 条件和保存载体可更换，保护已有解锁和有效进度。 |
| [D4b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L52) · 明确裁决 | **Corvus 解锁** 设备级解锁，现条件是累计击败 15 名敌人。 | **调整** 允许改成其他成长或发现条件，保护已有解锁和有效进度。 |
| [D4c](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L17) · 明确裁决 | **已获解锁** 保留全部已有解锁。 | **保留** 不得借重构清档、撤销权益或把已取得的解锁改成未取得。 |
| [D5a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L53) · 明确裁决 | **旧探险狼压力** 保留 Forest Edge 的旧狼压力，针对独立人类探险。 | **调整** 解除旧狼压力作为必备玩法的要求。Tidal 可由猎物、饥饿、季节与栖息地自然产生风险，也可有无狼压力的区域。 |
| [D5b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L53) · 明确裁决 | **未来鹿形态** 鹿形态保持非战斗。 | **保留** 建议在该形态存在期间继续非战斗。可有觅食、逃避与被追逐。若想开放战斗，需同时处理 C7b。 |
| [D6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L54) · 明确裁决 | **冰峡印记** 冰峡印仅为历史物品，不能替代指定双印。 | **保留** 双印机制存在期间维持用途。D1a 若改变，重新核查本条适用性与既有记录。 |
| [D7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L55-L64) · 明确裁决 | **新增观察事件** 先审兼容，暂不批准新观察事件类型。 | **保留** 保留兼容审查及新观察事件待议状态。隔离原型可模拟生态内部状态，不能改写正式事件或证据。 |

## 思想内核与主题审查

宪章 v1.0 明确记录 C1–C9、N-1 至 N-4 及存量例外机制获批。这里细分约束，便于单独选择。第 1 节原文不动。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [C1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L52-L57) · 明确裁决 | **禁止道德计分** 禁止用显性或隐藏累计值评价玩家善恶。 | **保留** 保留。水量、植被、养分、个体健康等可用于模拟与观察，避免换算成玩家道德评价。 |
| [C2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L59-L65) · 明确裁决 | **理解与修复** 主线结局和阶段完成都必须包含理解或修复，不能只靠击败。 | **调整** 主线结局及承载核心揭示的阶段继续满足。普通战斗、支线、单局挑战可有独立胜负条件。 |
| [C3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L67-L72) · 明确裁决 | **主干历史** 过去的干预不得改写既定灾难、主线人物命运或产生分支历史。 | **保留** 保留主干稳定。互动和观察方式可变化，知识、锚点与外观回响按叙事边界设计。 |
| [C4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L74-L79) · 明确裁决 | **中性叙述** 系统和叙述者不作价值评判，限制评价词和跨时代因果结论。 | **调整** 保留不评判与留给玩家推断。词表只提示上下文审查，角色立场、操作说明可正常表达。 |
| [C5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L81-L86) · 明确裁决 | **跨时代回响粒度** 每项新内容声明时代问题及至少一个回响，纯工程和辅助功能豁免。 | **调整** 在有完整叙事意义的玩法、区域或章节说明关联。单个动作、物种、数值和独立小游戏无需各增事件或数据键。 |
| [C6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L88-L93) · 明确裁决 | **生态退化与失败** 未来生态退化须可理解、可恢复，禁止恐吓、即死、强制失败或警报惩罚。 | **调整** 保留生态退化不直接惩罚玩家及生态可恢复。允许自然竞争、个体死亡、物种灭亡与普通生存风险。可通过刷新机制重新生成已灭亡物种。 |
| [C7a](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L95-L101) · 明确裁决 | **动物的生态角色** 动物有生态成因与角色，不能只服务经验和掉落。 | **保留** 保留。饥饿、气候、栖息地和捕食可作为可观察原因。 |
| [C7b](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L95-L101) · 明确裁决 | **未来玩家动物形态** 未来玩家不得对动物造成杀伤，狼、鸟等可玩形态不能成为战斗形态。 | **调整** 解除对全部未来形态的统一战斗限制，按形态和玩法决定。仍有效的 D5b 单独约束鹿。本项不要求引入战斗。野生动物捕食原本不受此禁令约束。 |
| [C8](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L103-L108) · 明确裁决 | **生态视听反馈** 恢复和退化不得带奖惩评价，中性确认必须同音色、同动效、同句式。 | **调整** 保留不评价，允许根据环境与操作区分声音、画面和文字，检查实际感受与可读性。 |
| [C9](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L110-L115) · 明确裁决 | **未来有人类痕迹** 未来保留人与自然共处的可观察痕迹，避免将人的消失写成恢复原因。 | **保留** 保留未来世界层面的要求，具体载体可变。 |
| [N1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L121) · 明确裁决 | **灾难成因** 多因共同作用，不设单一反派，不写成报应。 | **保留** 保留火巡年代人们为生存而行动的动机。 |
| [N2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L122) · 明确裁决 | **火网救人** 避免把古人与今人作绝对对立，保留火网救人的事实与刻名。 | **保留** 保留事实与刻名，展示位置及发现路径可变。 |
| [N3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L123) · 明确裁决 | **新增背景与图谱** 优先挂接六项揭示，不能挂接的内容须说明并经所有者批准。 | **调整** 独立支线、生态观察和风土记录可独立成立。仅改写既定大纲、内核或新增冲突时提交所有者。 |
| [N4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L124) · 明确裁决 | **允许错过** 主线通关不能依赖收齐全部揭示。 | **保留** 保留，允许多种理解途径。 |
| [X1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L136-L143) · 明确裁决 | **存量合规处理** 已有内容可重新诠释、补条件或登记有期限例外。新增内容不能申请例外。 | **调整** 在现有程序旁补充重做、替换和退役路径。保留限期例外及到期复查，禁止借“重做”绕过核心原则。 |

## 叙事大纲

脊柱 v1 的签署区勾选了第 3 节及第 4 节，签署人、日期栏留空。每条均保留叙事事实，具体载体由玩法决定。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [S1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L24) · 勾选记录 | **周期长寒** 长寒是周期性的自然现象，观天者曾记录其节律。 | **保留** 保留。不锁定天气算法、时长与季节曲线。 |
| [S2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L25) · 勾选记录 | **火的两面** 火网救人，也削弱了迁移、储备与让出水林的习惯。 | **保留** 保留次线及真实获救者。 |
| [S3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L26) · 勾选记录 | **失听** 观天知识被遗忘，古仪被拆，观天台改作灯塔。 | **保留** 保留主线及四象古仪的意义，允许更换交互。 |
| [S4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L27) · 勾选记录 | **依赖** 火网、磨坊、林木与水渠改道形成依赖。 | **保留** 保留历史关系，不约束模拟内部实现。 |
| [S5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L28-L33) · 勾选记录 | **断裂** 燃料断绝、火站熄灭、三里火、风暴断路与失联。 | **保留** 保留历史因果及两条底线，详见 N1、N2。 |
| [B1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L39) · 勾选记录 | **曾经的长寒** 观天者知道长寒的周期。 | **保留** 保留揭示，玩家可用不同线索发现。 |
| [B2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L40) · 勾选记录 | **让出水林** 观天者在长寒时让出水和林。 | **保留** 保留季节性选择及其痕迹。 |
| [B3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L41) · 勾选记录 | **水渠改道** 火巡年代为磨坊改道，季节闸门被焊死。 | **保留** 保留史实，未来水流与植被的表现可由新生态产生。 |
| [B4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L42) · 勾选记录 | **灯塔前身** 灯塔建在观天台旧基座上。 | **保留** 保留，是否必须操作星环由 D1b 决定。 |
| [B5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L43) · 勾选记录 | **古树年轮** 古树记得每一次长寒。 | **保留** 保留，年轮如何被发现可变。 |
| [F1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L44) · 勾选记录 | **火救人与遗忘征兆** 火带人渡过危难，也让人停止读征兆。 | **保留** 保留双重意义。此编号指叙事揭示，不等于批准 F1 工程任务。 |
| [S6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L46-L51) · 勾选记录 | **留白** 下次长寒何时来、当时能否兼顾人和水林，刻意留白。 | **保留** 保留征兆与开放问题。允许玩家错过线索。 |

## 当前存档与事件证据

这些决定保护用户成果和历史事实。可替换存储与算法，仍须兑现当前有效版本的承诺。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [W1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L11-L19) · 明确裁决 | **开发测试范围** 包括 Pages 在内均为开发测试，只维护最新有效版本，不承诺跨旧试玩版本迁移。 | **保留** 保留，明确不兼容数据安全隔离或拒绝，不自动覆盖。 |
| [W2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L15-L19) · 明确裁决 | **当前存档和恢复** 保障保存、恢复、确定性重放和同世界原始回执语义。 | **保留** 保留，不绑定特定格式或存储库。已获胜利及解锁另见 D1c、D4c。 |
| [FD1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L57-L61) · 明确裁决 | **F0-D 观察事实** 记录的动作、旅行归属、重建状态和真实目击分别判定，后续修复不得追认。 | **保留** 保留。仅凭一条观察命令无法证明距离、主动检查、水流或鹿的目击。证据不足留未知。 |
| [FA1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/F0_EVENT_BASELINE.md#L76) · 明确裁决 | **F0-E 知识发现** 显式父事件仅可指同英雄本次有效过去旅行的出发。 | **保留** 保留当前事件协议。父引用可选。 |
| [FA2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/F0_EVENT_BASELINE.md#L77) · 明确裁决 | **F0-E 修渠** 父引用仅可指先前同山谷受损水渠的闸门知识发现。 | **保留** 保留。可跨日，省略父引用仍要求图纸。 |
| [FA3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/F0_EVENT_BASELINE.md#L78) · 明确裁决 | **F0-E 未来观察** 父引用须为本次鹿旅行出发。带父引用且使用 observe: 前缀时核对出发交易、当日、山谷与水渠。 | **保留** 保留原条件及普通命令边界。缺少父引用不能证明真实目击。 |
| [FA4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/F0_EVENT_BASELINE.md#L79-L84) · 明确裁决 | **F0-E 其余九类** 过去修复、现在伐木和补种、修台、日推进、三种降临与扩容均禁填父引用。 | **保留** 保留现有九类的逐类规则，未来新类型单独定义。 |
| [FB1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L72-L73) · 明确裁决 | **F0-E 首次交付与重试** 首次派发、历史恢复与 v6 重建执行同口径校验。相同重试先于当前旅行检查。 | **保留** 保留，避免重复结算或重试误拒。 |
| [FB2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L73) · 明确裁决 | **F0-E 原子拒绝** 整批拒绝无效历史，保护原数据和可恢复状态，不能重排、丢弃、清空、改写或覆盖。 | **保留** 保留。数据结构可以演进，旧事实不受损。 |

## 协作、表现与阶段性约束

现行条文和候选提案单列，不假定每项都曾由所有者逐字裁决。没有一项把修改政策等同于给予操作权限。

| 依据 | 当前内容 | 建议 |
| --- | --- | --- |
| [G1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L23-L33) · 明确裁决 | **项目事实来源** GitHub 为项目事实来源，跨会话固定版本和证据。 | **保留** 保持。所有者当前指令可发起修订，记录已批准范围及生效条件。 |
| [G2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L78) · 请求有记录 | **三级交接** 所有者要求任务、里程碑、跨工具三级交接。具体治理和长期授权仍待确认。 | **保留** 保留分级，沿用现有交接，文档和提示词工作不追加代码索引。 |
| [G3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/HANDOFF_PROTOCOL.md#L21-L28) · 现行规则 | **交接锁定接口** 交接列明下一次不得破坏的接口或约定。 | **调整** 记录真实调用方、保持理由和解除条件。无有效依据的内部细节不自动永久冻结。 |
| [G4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md#L20-L25) · 现行规则 | **审查与执行权限** 独立审查、主题审查、专项门禁、所有者验收和逐项操作授权。 | **保留** 继续执行适用要求，按受影响范围复用证据。实验、集成、切换、删除、发布权限分开。 |
| [G5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/OWNER_DECISIONS.md#L79-L81) · 明确裁决 | **版本发布延期** v5.1.0 在 Android 测试和新一轮定时 E2E 前暂缓，未确认全项目冻结。 | **保留** 保留该版本的发布条件，不扩为开发冻结，不代签设备验收。 |
| [V1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L128) · 现行规则 | **色调** 三时代指定色调及未来调色方式。 | **调整** 保留时代辨识和无奖惩表达，具体色板与环境变化交由美术设计。 |
| [V2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L129) · 现行规则 | **暖光** 火为现在唯一高彩度光源与希望符号。 | **调整** 保留火的叙事意义，其他光源按场景设计。 |
| [V3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L130) · 现行规则 | **声音** 生态退化只能减少自然声层，不加入警报。 | **调整** 允许自然音景随世界变化，保留不把退化渲染为惩罚。 |
| [V4](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L131) · 现行规则 | **地标** 同一地标跨时代必须可辨认。 | **调整** 承担回响的同一地标保持可辨认，允许换坐标、视角和识别手段。 |
| [V5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md#L132) · 现行规则 | **可访问性** 核心线索不能只靠颜色或声音，尊重减少动态和关闭闪烁设置。 | **保留** 保持，验证不同输入与感知方式可用。 |
| [R1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md#L97-L101) · 现行规则 | **图谱与首批节点** 脊柱 §8 指定 revealId、首批节点及时代覆盖。 | **调整** 把批次数量、字段名和具体节点列为该版实现。保留事实可追溯，独立观察不虚构跨时代关系。 |
| [R2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/scripts/check-hygiene.mjs#L105-L113) · 现行规则 | **300 行与卫生检查** 文档要求规划拆分，脚本对纳入范围的文件按默认 300 行或存量基线阻断。 | **调整** 先让文档准确写明现行门禁。将来若需改变行数策略，单列维护性证据与等效方案，本轮不改变阈值。 |
| [R3](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/docs/prompts/survival-era-amendment.md#L5-L13) · 候选待批 | **v1.1 与时代绑定** v1.1 候选称批准前沿用 v1.0 与脊柱 v1，已合入但未查到单独批准。 | **另拟** 不追认 v1.1。以已批准 v1.0 和脊柱 v1 为底稿，审议 v1.2。保留三时代，解除对模式名、章节布局和固定入口的绑定。 |

## 不随本次修订续期

C0-min 的临时指派、#19 暂缓和 #66 单次授权按原记录结束。F0-D 的父引用建议已由 F0-E A/B 具体化，F0-E C 仅适用于指定候选。Android 设备验收、发布、Eternal、实际角色开放及数据格式切换分别决策。没有替任何人签署。

D3a 的七类来源见存量审计。D4a、D4b 的当前条件另见 [Gale](../../../src/frontend/src/data/heroes.json#L54-L57) 与 [Corvus](../../../src/frontend/src/data/heroes.json#L118-L121)。
