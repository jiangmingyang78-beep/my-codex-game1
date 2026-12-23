# F1–F3 完整性审查与开发交接

| 字段 | 记录 |
| --- | --- |
| 仓库 | jiangmingyang78-beep/my-codex-game1 |
| reviewedSha / testedSha / baseSha | `4d869647ae88730ddfd21f76a28ca783dcecf0b6`（main 合入 #121 后） |
| 审查者与范围 | Codex · 源码、交接、默认生产版可玩性与 [v2.3 第七步](../EMBERWOOD_ROADMAP_v2.3.md#L311-L358) 对照 |
| 结论 | 水渠首轮流程可玩。F1–F3 均有部分实现，未达到整批验收条件。建议保持关闭。 |
| 证据边界 | 本文记录一次完整性审查。独立 Prompt R、所有者验收、功能启用、合并和部署须分别核实。 |

## 接手先读

默认生产版可以从营地回到过去取得水渠图纸，返回现在修渠，再以鹿形态前往未来东岸观察，并带着回执返回。
[三个开关](../../src/frontend/src/core/features/flags.ts#L1-L16) 均为 false。营地图谱和鹿形态的两张地标卡片在这次生产构建中不可用。旧版东端灯塔仍可交互。

下一项建议优先核对 **F1-C 的八项事实及其证据来源**。先用“先观察干渠 → 后修渠 → 没有再观察”检查历史记录是否仍然描述干渠。
下文 C/D/E 后缀是本轮建议的拆包名。本文不授予开发、增加事件、开启开关或发布权限。
后续 AI 应先比对当前 main 与 reviewedSha 的差异，重查[所有者裁决](../OWNER_DECISIONS.md)、[事件基线](../F0_EVENT_BASELINE.md)、[叙事脊柱](../NARRATIVE_SPINE.md)与[主题宪章](../THEME_CONSTITUTION.md)。新证据须标明对应版本。

## F1 · 溯源图谱

[营地入口](../../src/frontend/src/adapters/campPanel.ts#L87-L96)打开[双语对话框](../../src/frontend/src/adapters/traceGraphPanel.ts)。
[投影](../../src/frontend/src/timeline/projections/traceGraph.ts)读取已验证事件，输出旧地窖、营地、东岸三个节点，显示未发现、传闻、已记录。
节点之间的虚线只分隔时代。采伐不证明修渠，修渠也不证明鹿群出现。

| 路线图事实 ID | 当前证据与缺口 |
| --- | --- |
| `aq.clue.dry_channel` | 可按历史前缀推算当时干涸，缺独立线索。 |
| `aq.clue.leyline_reading` | 未接入地动仪读数。需核实可用记录。 |
| `aq.obs.blueprint` | 旧地窖节点显示取图记录，缺独立证据序号输出。 |
| `aq.obs.past_flow` | 图纸提到冬季放水刻痕，不能据此认定亲眼看过当时水流。 |
| `aq.act.can_repair` | 营地已有修渠操作，图谱缺实时重算的可行动事实。 |
| `aq.obs.repaired` | 营地节点有修缮记录，尚未单列。 |
| `aq.obs.future_east_bank` | 记录鹿形态出行中的水渠观察行动，渠况由当时记录推算。 |
| `aq.obs.deer_path` | 尚无独立鹿迹证据。保留未知，采伐记录不能代替观察。 |

**证据约束**　按 [D7 与 F0-D](../OWNER_DECISIONS.md#f0-d-observations-and-parents) 分开处理记录行动、出行归属、推算状态、实际所见。
[实时交互](../../src/frontend/src/adapters/futureAdapter.ts)检查靠近东岸，持久化的观察命令本身无法证明位置、可见水流或鹿迹。
当前投影使用已结束行程内唯一匹配的观察，截取该事件为止的历史。后来的修渠不能改变此前观察。
[回归测试](../../tests/canalObservationHistory.test.ts)覆盖同日多次行程、重载、错误归属和孤立命令。

**待开发与验收**

- **F1-C**　逐条确定来源、揭示 ID、可用条件和缺证时的表现。补齐 clue、observed、actionable。所有 observed 输出 evidenceSeq。actionable 随条件重算，禁止写入完成事件。
- [内容校验](../../scripts/lib/nested-content.mjs#L141-L166)已有文件、ID、揭示字段与双语文本检查。补死节点、不可达、环、评价词和错误证据依赖检查。独立采伐对照保持独立。
- **F1-D**　将当前纵向按钮列表扩展为像素节点图、正交连线、三级提示及可关闭的中性记录反馈。保留键盘、触控、窄屏和中英文可读性。
- 补 1,000 组固定种子属性测试，预写完成事件为零，观察证据覆盖 100%，面板开关零写账。实测投影每 100 事件低于 1 ms，启用 UI 的 gzip 增量不超过 15 KB，注明设备、基线和统计方式。

交接依据　[#86 图谱](../handoffs/pack-f1-graph.md) · [#94 记录措辞与年轮修订](../handoffs/pack-prompt-r-traces.md)

## F2 · 古树 T1「根脉」

[古树数据](../../src/frontend/src/data/landmarks/ancientTree.json)关联 B5。[投影](../../src/frontend/src/timeline/projections/ancientTree.ts)根据谷地覆盖度低于、等于、高于 50 显示半枯、基础、新苗。
[鹿形态卡片](../../src/frontend/src/features/forestEdge/view/AncientTreeCard.tsx)有分叉树干、护根石圈、双语文案。三种状态均保留等距窄年轮。

**阻塞项**　[时间线类型](../../src/frontend/src/timeline/types.ts#L28-L65)与[校验器](../../src/frontend/src/timeline/validate.ts#L120-L146)将现有知识和地标修复载荷限定为 sluice 与 canal。
古树水脉图、引水护根需单独审查身份和证据契约。复用水渠载荷会混淆取图、施工资格及历史回执。
[谷地生态](../../src/frontend/src/timeline/projections/futureEcology.ts)从 50 开始，每个经过的营地日自然恢复 1，最高 100。[东岸防护林](../../src/frontend/src/adapters/futureAdapter.ts#L30-L45)从 100 开始。两项基准各有用途。自然恢复也能出现新苗，无法反推护根行为。

- **F2-C**　先审查古树知识、护根操作、同世界归属及事务恢复。授权后再扩展契约，验证重试幂等、回放及与水渠、G3 补种的隔离。
- **F2-D**　过去在根部发现守林人刻下的水脉图，现在于营地选择引水护根，未来以鹿形态走近古树，观察石圈、新苗、年轮和鹿群休憩痕迹。现有侧栏缺地图探索和主动观察。
- **F2-E**　补共享剪影、三时代差分、未来两套 LUT、树冠摆动、木质共鸣及叶层音量。验证未干预、引水、过度采伐、采伐后恢复四组对照。未来睡眠和重复进出不得催熟。

交接依据　[#87 数据](../handoffs/pack-f2a-ancient-tree.md) · [#88 鹿形态展示](../handoffs/pack-f2b-ancient-tree-view.md) · [现有单测](../../tests/ancientTree.test.ts)

## F3 · 东端灯塔

沿用 [final_beacon](../../src/frontend/src/data/landmarks/lighthouse.json)，关联 B4 与叙事揭示 F1「火的两面」。
[刻痕投影](../../src/frontend/src/timeline/projections/lighthouse.ts)对传入历史按层去重，依次显示观天台星纹与火巡刻名。
[鹿形态卡片](../../src/frontend/src/features/forestEdge/view/LighthouseCard.tsx)展示修补过的塔基，覆盖度低于 50 时灯光不透明度为 0.55，恢复后重新变亮。

**两个独立缺口**

1. [点灯结算](../../src/frontend/src/systems/world/interactionReceipts.ts#L28-L60)检查运行状态、距离和两枚指定余烬印后直接点亮并胜利。[现有单测](../../tests/adventureInteractionTarget.test.ts#L43-L60)也按此断言。所有者已采纳的 [D1 星环对准](../OWNER_DECISIONS.md#task-09) 尚未接入。
2. 卡片固定传入 observatory 与 fireWatch 两层历史刻痕。[现有测试](../../tests/lighthouse.test.ts)验证输入顺序、去重和亮度恢复。无法据此证明玩家发现、幸存者添名或 v6 重载后保留了玩家新增刻痕。

- **F3-C**　同一东端灯塔中接入检查基座、对准星环、重燃及原胜利结算。覆盖取消、重复、存读档和既有胜利。保留旧磨坊与山顶印记要求、冰峡印记不可替代、守塔人和 Beacon Core 可选、原战斗数值。
- **F3-D**　先确认固定历史层、发现记录和玩家添刻的证据来源。实现过去检查刻名、现在添名、未来观察。仅刻痕按层永久保留，灯光与生态可逆。验证历史前缀、乱序输入、重复和恢复，补 3–4 个有证据的图谱节点。
- **F3-E**　补塔影避风、共享轮廓、锈蚀苔藓与修补差分、空钟和风声。与 G3 余烬灯芯夜间光径联合回归，保持各自事务和回执语义。

交接依据　[#89 刻痕投影](../handoffs/pack-f3a-lighthouse.md) · [#91 鹿形态展示](../handoffs/pack-f3b-lighthouse-view.md)

## 本轮实测与复核范围

Linux、Node 24.22.3、pnpm 10.26.1、系统 Chromium 无头。默认开关。以 reviewedSha 导出的隔离副本构建，数据校验另用相同版本的完整 Git 工作区。以下为本地结果。

| 检查 | 结果与范围 |
| --- | --- |
| pnpm build | 通过。三个生产入口存在。生产扫描覆盖 62 个 F1/F2/F3/G3 标记、72 个文本文件，其中 56 个 JS，命中 0。仅执行生产检查脚本的扫描和模块归属部分。 |
| pnpm validate:data | 导出副本缺 Git 历史，C4 对照失败。完整仓库复核通过。 |
| 定向单测 | 49/49 通过，含运行器附带的数据检查。覆盖水渠历史、事件父关系、恢复、灯塔目标和交互。 |
| 首轮与营地 | 5/5 通过。取图、修渠、砍树、鹿形态东岸观察、返回、读档。首轮自动操作约 33.7 秒，不代表真人用时。 |
| 灯塔目标与缺印提示 | 3/3 通过。首次启动时预览端口被上一组占用，释放后正常完成。未验证完整战斗通关。 |

复核命令选录。先完成构建，再顺序运行浏览器组。

```sh
pnpm validate:data
pnpm build
node tests/run-unit-tests.mjs tests/{canalObservationHistory,adventureBeaconObjective,adventureInteractionTarget,eventBaseline,semanticParents,timelineRecovery}.test.ts
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
pnpm exec playwright test first-cycle.smoke.spec.ts present-camp.smoke.spec.ts --retries=0
pnpm exec playwright test adventure-beacon-objective.smoke.spec.ts adventure-missing-seal.smoke.spec.ts --retries=0
```

[开发版夹具](../../tests/e2e/world-v6.dev.spec.ts)会在页面内替换开关模块，本轮只阅读。未运行启用专项、全量单测、完整 E2E、远端 CI 或部署。历史专项仅适用于原候选。
查阅 #86、#87、#88、#89、#91、#94 的 PR 描述、讨论与正式 Review，未找到足以确认最终整合版独立 Prompt R 通过的证据。#94 是问题修订记录。Android E0 签字及真人理解度仍待补证。

## 建议顺序与共同关口

1. 先 F1-C，再 F1-D。缺证节点保持未知或暂缓，不能为凑齐八项补造观察。
2. F2-C 与 F3-C 可并行。各自完成契约或结局审查后再接 D、E。同一时间最多两个内容包。连续两轮同指标失败或工作量超过预估两倍时交所有者裁决。
3. 每包核实自动门禁、独立 Prompt R、所有者视听审查。F2/F3 补时钟与重放、三时代 × e∈{0, 0.5, 1} 截图、色板与预算，轮廓辨识建议目标 ≥80%。
4. 经授权后在同一隔离候选开展 F 批次试玩。按 [E 判定规则](../EMBERWOOD_ROADMAP_v2.3.md#L240-L253)预先冻结标准，5 名新玩家，至少 1 台 Android 触屏，保留 E 全部五项条件。
5. [F 追加指标](../EMBERWOOD_ROADMAP_v2.3.md#L347-L358)要求到达者中 ≥4/5 无提示复述取图、修渠与东岸变化，带好坏道德归因者 ≤1/5，自发提及 N0 痕迹者 ≥2/5。报告实际人数与分母。样本只用于发现问题。
