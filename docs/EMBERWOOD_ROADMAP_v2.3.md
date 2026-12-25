# 《余烬林：最后一炬》后续流程与一键式提示词 v2.3（PR #52 合并后 → 阶段 G）

> **派发前先核对版本。** 本文保留历史计划、设计和任务原文。进度以固定提交、PR 与 [所有者裁决](OWNER_DECISIONS.md) 为准。D1–D6 已采纳为设计，实施须逐项核实。按[开发版本裁决](OWNER_DECISIONS.md#development-builds-and-saves)，仅维护最新有效版本，含 Pages 的所有既有构建均为试玩。旧版试玩存档兼容不作为准入条件。D7 保留当前世界的历史证据和 v6 回执，未经新裁决不得新增观察事件。E0、Android 实测和发布许可分别取证。
> [#73](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/73) 已集成 F0-A。先核对 [#74](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/74) 的 F0-B 归属，禁止按下方 F0 旧稿重复开工。
>
> 核心主题（不可变）：**“过去留下痕迹，现在作出选择，未来给予回响。”** / “过去不可遗忘，现在可以改变，未来尚未注定。”
> 审核基线：[PR #52](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/52) 已于 2026-12-16 08:52:12 UTC 合并，合并后 `main` 为 `a6d6e66c`。主线 [Pages 工作流 #57](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49757648538) 显示成功：12 个生产分片共 1,221 项通过，另有 2 个视觉用例，总耗时 2h27m。工作流成功不等于部署步骤已执行，E0 仍须核对 deploy 作业与 page_url。
> 取代：v2.2 与 v2.2.1。v2.3 = v2.2.1 全文 + 2026-12-16 审查补丁（存量合规、叙事脊柱、宪章条款修订、试玩判定、包顺序与层次、提示词精简）。
> 校订日期：2026-12-16｜本版只改方案，不代表已执行以下任务。

---

## 版本差异与研究边界

**v2.3 相对 v2.2.1 的改动（审查补丁）**
- **新增 C1 存量合规审计、N0 叙事脊柱**，放在 C0 之后、F0 之前。原因：现有 Adventure 有 7 种动物敌人、以击败两名 Boss 为主线结局、按击杀数解锁英雄；Forest Edge 夜间狼会追击咬伤。宪章只约束新内容会导致上线即冲突。另外仓库没有任何文档写明“灾难是什么”，图谱无处收束。
- **宪章条款**：修订 C2、C7、C8，新增 C9（人不缺席）。C8 改为“禁止效价、允许中性确认”。
- **试玩判定**：改为试玩前签字冻结的分级规则；第 0 轮只诊断；区分“未到达东岸”和“到达但说不出因果”；主题门槛从“至少 1 人”提高到 ≥3/5；同一指标连续 2 轮失败即停。
- **顺序与层次**：狼前移为 G1、鸟改为 G2（B41 已查明是装饰鸟，“先做鸟”的理由不成立）；F3 灯塔建在现有东端灯塔上，不另建；G3 在现有战斗与装备系统上扩展，不在 `timeline/` 另建能力系统；F0 拆出 F0-min。
- **提示词与交接**：公共约束只写在 `AGENTS.md`；统一交接规则，使其与 `AGENTS.md` 一致；新增停止条件与在制品上限。
- **存量冲突结论来自**：本地 `AGENTS.md`、`docs/LORE_AND_HEROES.md`、`docs/BESTIARY_AND_NOTES_DRAFT.md` 与构建产物 `dist/assets`；`src/`、`tests/` 源码未读，C1 须在源码中逐条复核。

**v2.2.1 相对 v2.2 的改动（保留）**

- **E0、L2**：第 1 步从“再合并”改成“核验合并后的发布”。[PR 检查 #117](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49747768851) 成功：6 个生产分片共 1,221 项，另有 2 个视觉用例；[健康检查](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49747768737) 与 [主线 Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49757648538) 分开核对。截至 2026-12-16 11:15 UTC，主线 Pages 运行仍未结束，不能记作已发布（v2.3 更正：#57 已成功，见页首；部署步骤仍待 E0 核对）。1,040 是历史样本，不能当当前清单。
- **C0、E、F、G、V**：保留原主题、三支柱、C1–C8、十步顺序及玩法方向。补足宪章初审、试玩分母、观察证据与事件契约，区分装饰鸟与可玩形态，补上 V3 的交付要求。
- **怎么读**：现状按上述提交与第 5 节出处核对。代码框都是供后续授权使用的任务单，其中新增路径、类型和字段均为提案，先查是否已有对应实现。旧版部分游戏案例来自二手资料，只供启发。设计阈值（ΔL、增量、帧率、试玩比例等）保留为原方案建议，试验前由所有者确认；既有工程门槛不得调低，不能事后改口径。

---

## 一、对 v2.1 方案的调整（v2.2 共 6 处，v2.3 追加 4 处）

1. **先立宪章，再派任务。** 实施前按 [AGENTS.md](../AGENTS.md#theme-constitution) 与[所有者裁决](OWNER_DECISIONS.md)核对已批准的文本与生效范围。旧任务中的版本、文件路径与摘要沿用当时语境。候选合入及文件摘要一致均不足以证明采纳。
2. **试玩门槛从 2 人提高到累计至少 5 人。** NN/g 的 5 人规则针对发现可用性问题，不能证明主题已传达；先用 2 人找阻断问题，再按 RITE 方法每轮修完换新玩家复测。
3. **F1 之前新增 F0 工程门禁包**：特性开关、内容 schema、内核自动检查、单变量 golden 重放、色板检查。
4. **G 阶段先做狼，再做鸟（v2.3 改）。** 远端 B41 是 Adventure 装饰鸟，并非未来可玩鸟，原排序理由不成立。狼在过去（灰狼）和未来（`ecology.ts` 狼离林、夜间狼）都已有基础，又是存量冲突的中心。
5. **机制武器放最后，且必须两个不同审查席位都审过。** 四类扩展中它最容易把重心拉回“击败敌人”。
6. **美术、音效、动效单独成视听线（V1–V3），与代码包并行。** 代码只引用资源清单中的稳定 ID，美术替换文件不改 ID；风格指南在阶段 E 后冻结为 v1。

7. **（v2.3）先审存量，再立新规。** C1 把现有敌对动物、Boss 结局、击杀解锁、未来伤害逐条登记处理方案；可把“过去被灰烬扭曲的灰狼 → 未来调节生态的狼”变成一条回响。
8. **（v2.3）先写叙事脊柱。** 已选定主线 B「失听」+ 次线 A「火的两面」，采纳“灯塔原为观天台”“长寒为周期性自然现象”；N0 定稿灾难成因与 6 个核心揭示（B1–B5、F1），F1 图谱节点必须挂到某个揭示上；灾难成因不得简化为“人类作恶遭报应”。
9. **（v2.3）同一座灯塔。** F3 以 Adventure 主线要重燃的东端灯塔为同一座塔。
10. **（v2.3）机制武器扩展现有战斗系统**，规则结算留在模拟层，`timeline/` 只接收跨时代意图。

**席位分配**
- **Codex**：实现。
- **Claude Code**：主控汇总或只读审查，审查资格按宪章第 0、9 节核对。
- **Kiro**：不可用时由主控代写规格，不假定当前额度状态。
- **AWS Quick**：经所有者同意，按最小范围提供脱敏差异供只读审查；不默认放开目录或发送私有代码。席位是职责，不代表工具已接入。六个同型号子代理可交叉校对，不能代替另一模型或所有者的审查。

---

## 二、总流程

| 顺序 | 包 | 可并行 | 关口 |
|---|---|---|---|
| 1 | E0 部署核验 | — | 历史条件裁定 + deploy 作业 + 真机 + 线上冒烟 |
| 2 | C0 宪章（C1–C9）与视听宪章 v0 | — | 所有者批准 |
| 3 | **C1 存量合规审计 + N0 叙事脊柱** | E1 试玩工具、L1 资产审计、L2 CI 配对 | 所有者逐条批注 / 选定脊柱版本 |
| 4 | 阶段 E 试玩（人工）+ E-report | — | 预先登记的分级 Go 规则 |
| 5 | E2 试玩修订（≤3 轮） | V1 风格冻结 | 新玩家复测；同一指标连续 2 轮失败即停 |
| 6 | F0-min 最小门禁 | V2 视听引擎 | 对抗审查 |
| 7 | F1 溯源图谱（依赖 N0） | F2 古树、F3 灯塔（现有灯塔）、F0 视觉门禁 | 三道关 + F 批次试玩 |
| 8 | **G1 狼**（含灰狼回响） | V3 正式贴图与音色 | 单变量 golden |
| 9 | **G2 鸟** | — | 同上 |
| 10 | G3 机制武器（扩展现有战斗） | — | 双席位审查 + G 收口试玩 |

**停止条件（每个 F/G 功能）**：连续 2 轮试玩在同一指标上失败，或实现工作量超出预估 2 倍，就停下交所有者决定缩小、重做或砍掉。同一时间最多 2 个内容包在进行中（视听线 V 与遗留项 L 不计入）。

**内容包的三道关**
1. 自动化门禁全部通过；
2. 涉及面向玩家的内容时，按宪章第 0、9 节执行只读内核审查（提示词 R）；
3. 视听风格审查：AI 列差异，仓库所有者拍板。

**顺序与例外**：E0 核验通过再开 C0；C0 与 E0 不并改同一文件。宪章尚未批准时，E0 依原设计复核，C0 用本稿 C1–C9 对照拟议宪章；两者均标明依据，不能补签历史审批。E1、L1、L2 和其余并行包先分配唯一写入人，约定共享清单与注册表的合入次序；各自通过后，还要在同一整合版本复测。

现行公共约束见 [AGENTS.md](../AGENTS.md)，交接见[协议](HANDOFF_PROTOCOL.md)。

---

## 三、一键式提示词

新包统一使用[英文任务模板](prompts/README.md)。下列旧稿中的启动、阶段、权限和交接说明仅供追溯。审查 R 的适用范围与独立性按[生效宪章](../AGENTS.md#theme-constitution)第 0、9 节执行。G3 双席位是该历史方案的专项安排，不是通用审查条件。

### 第 1 步 · E0：核验 PR #52 合并后的主线部署（Codex）

```text
【E0｜核验 PR #52 合并后的主线部署与线上版本】
读：AGENTS.md、docs/HANDOFF.md、docs/handoffs/pack-d-cutover.md。
做：
1. 核对 main 顶端 SHA 与 Pages 工作流 #57（run 49757648538）：确认 deploy 作业实际执行而非跳过或被取代，记录 page_url 与部署产物 ID；PR 检查结果不替代主线结果。
2. 对 page_url 跑只读冒烟：首页三按钮、/survival.html、/forest-edge.html、关键资源响应、控制台无加载错误；不读页面源码。
3. 输出 Android 真机手测清单（chrome://inspect）：横竖屏、点按/长按/拖动、系统返回手势、切后台返回、存档读档与强刷 Continue、音频首次解锁、连续 20 分钟；等所有者回填，不代填。
4. fc435eab 祖先链：列证据（#53 head 2ca90c1 与 97d11cb5 树同为 4ef0b01c…，证明快照相同、不证明历史保留），请所有者裁定是否接受“快照等价”；未裁定则阻断。
5. 版本：当前 package.json 为 5.0.0，未查到 v5.1.0 标签；只给打标与 CHANGELOG 建议，不自动打标。恢复方案=在当前主线准备最小恢复差异走新 PR，不重跑旧标签。
不做：重开或重合 PR、改历史、打标签、部署。
验收：deploy 作业日志链接 + 冒烟结果 + 手测回填 + 所有者裁定。
交接：docs/handoffs/pack-e0-verify.md。
红线：不弱化断言、不改存档键与回执语义、不提交/推送/发布/触发远端任务，除非另行授权。
```

### 第 2 步 · C0：思想内核宪章与视听宪章 v0（Codex，文档与必要校验）

```text
【一键任务｜C0：思想内核宪章与视听宪章 v0（文档、模板与必要校验脚本）】
通用约束同上；交接写 docs/handoffs/pack-c0-constitution.md；不改任何 src/ 与 tests/e2e/。

1. docs/THEME_CONSTITUTION.md 已由所有者批准（v1.0，2026-12-16，UTF-8/LF SHA-256 77e9f1730ed87c1b69d5fb635384523e4ccad922f48c7cbd7aa9a56412d27ac3），docs/NARRATIVE_SPINE.md 已签署；两份文件已在仓库中，只核对、不改写正文。原草案说明：把本包附带的 THEME_CONSTITUTION.md 草案（v1.0-draft，已含 C1–C9、叙事底线 N-1~N-4、视听原则、存量例外与修订规则）写入 docs/THEME_CONSTITUTION.md，不改写正文；只核对其中引用的文件路径与术语是否与仓库一致，不一致处列出交所有者。所有者批准后把状态改为 v1.0 并填修订记录。草案要点（供核对）：
   - 核心主题原文：“过去留下痕迹，现在作出选择，未来给予回响。”/“过去不可遗忘，现在可以改变，未来尚未注定。”
   - 三时代问题：过去=世界为何走向灾难（灾难起源与失落文明）；现在=人如何延续希望、作出选择；未来=这些选择留下了怎样的世界（自然如何被改变、生命如何恢复）；四象古仪=古代文明观察与理解世界的知识。
   - 叙事原则：求生→追问世界为何如此→意识到恢复世界是重新理解并修复人与自然的关系，不只是击败某个敌人；以长期可观察的自然与遗迹变化叙事。
   - 三支柱：痕迹 / 选择 / 回响。
   - MUST 条款：
     C1 不得有 karma/morality/good/evil/alignment/virtue 类累计分；
     C2 主线结局与阶段完成条件不得只由击杀或击败构成，必须同时包含至少一项“理解”或“修复”条件；存量 Adventure 结局（两枚余烬印 → 重燃灯塔）由 C1 审计补充理解条件，或登记为有期限的例外；
     C3 过去降临不得改写主干事件，只产出知识、锚点事件与 VisualEchoDelta；
     C4 UI/文案不得对玩家行为下价值判断，只描述可观察事实；
     C5 新内容必须声明所属时代问题与至少一个跨时代回响；
     C6 未来退化必须可恢复、可理解，不得以恐吓、即死、强制失败、红色警告表现；
     C7 动物必须有生态成因与生态角色；过去可出现被灾难扭曲、具威胁的动物，但敌意须有可观察成因（饥饿、灰烬、寒潮）并在未来有对应恢复回响；不得仅作经验或掉落来源；未来时代玩家不能杀伤动物，被捕食者追击属于生态压力，不算敌对；存量条目由 C1 审计逐条登记；
     C8 生态结果的反馈不得带好坏效价：允许中性的“已记录/已发现”确认，但恢复与退化必须用同一套确认（同音色、同动效、同句式）；禁止只在“好结果”时出现的奖励音、闪光、得分弹字；操作手感反馈不受此限；
     C9 人不缺席：未来时代必须保留人与自然共处的可观察痕迹（被维护的水渠、后人标记、刻名等），不得表现为“人类消失后自然才恢复”。
   - 修改规则：仅仓库所有者可改；改动须升版本号。
2. AGENTS.md 保留已有约束，写入第二节“公共约束”与“交接规则”（同步修改其“验证与交接”一节，使 docs/handoffs/ 与 AI_HANDOFF.md 索引规则一致），补宪章引用、版本与正文的 UTF-8/LF 字节摘要，按 package.json 对照 pack-d-cutover.md 列出确实可用的门禁；CLAUDE.md 若已有内容，只补引用，不覆盖。
3. 提案：tools/check-constitution.mjs 校对摘要和版本，优先接入已有检查脚本，不修改受保护工作流。经确认后为宪章、DESIGN.md 和规则文件本身配置真实的 CODEOWNERS。摘要与正文可被同时改写；还须核验受保护分支、必需所有者审查、更新后撤销过期批准及必需检查。没有配置权限则交设置清单，不能宣称已锁定。
4. .github/PULL_REQUEST_TEMPLATE.md 核对现有模板后增加“内核声明”：服务支柱 / 所属时代问题 / 跨时代回响（数据键）/ 玩家获得的是知识·世界状态·资源 / 是否含评价性文案 / C1–C9 逐项自查。
5. DESIGN.md：
   a) 核对实际语言规则；如仍写着 “Game text is Simplified Chinese”，改为 “Game text defaults to English source strings with i18n; Simplified Chinese via locale mapping”。勿改玩家文案。
   b) 只列出疑似无关听写残句及其上下文，所有者确认后再逐句删除，保留原有设计规则；
   c) 新增“三时代色调宪章 v0”章节骨架（9 节：内核与颜色即剧情 / 各时代 OKLCH 主色·辅色·ramp / 未来生态值 e∈[0,1] 连续插值与音景·物种同步 / 暖光稀缺与灯数预算 ≤4 / 地标不变锚点 / 禁用项：大面积红警、奖励闪光、色板外颜色 / 技术：LUT pipeline 为主、ColorMatrix 有上限微调、Light2D 环境光定基调 / 质量门禁 / 语言规则），数值先标“v0 待阶段 E 后冻结”；
   d) 新增“声音与动效宪章 v0”：篝火=现在时代声音锚；同一 4–6 音动机三时代变奏（过去冷玻璃铃、现在篝火暖垫、未来由自然声演奏）；生态用连续音景层，退化只抽层不加警报；juice 只用于操作手感；prefers-reduced-motion 与“关闭闪烁”开关；表现层不得回写模拟状态。
先回复 ≤5 行计划；完成后列出 DESIGN.md 删除的每一句原文供我确认。
```

### 提示词 R · 面向玩家的内容审查（合并前由另一模型或所有者执行）

```text
Prompt R · Independent read-only review of theme and presentation. Do not modify files.
Input: PR or diff, full baseSha and headSha, candidate docs/handoffs/pack-<id>.md.
Read AGENTS.md, DESIGN.md and the approved constitution and spine. Verify the effective revision, scope and owner decisions. Under §§0 and 9 check player-facing scope, base and head, reviewer independence, contrary evidence and actual coverage. Candidate rules cannot approve themselves.
Return PASS / FAIL / 待补证 / 不适用 per item with severity (block, change, suggestion) and file:line or run links. Explain N/A. Missing evidence precludes approval.
1. Review C1–C9 individually. For legacy content check the applicable owner rulings, their scope and any explicit successor.
2. Inspect new win/loss values, moral scoring and hidden repair meters. Distinguish observable world state and ordinary counts from moral evaluation.
3. Check all endings and stage goals covered by C2. Trace combat rewards and test whether a kill alone bypasses required understanding or repair.
4. Apply C5 at its approved granularity. Explain trace, choice and echo, or cite an applicable exemption. A proposed scope change does not waive the current requirement.
5. Review new player-facing language in context for judgment, including praise, blame or directives. Do not block on a repository-wide word match.
6. Check the applicable palette, light, warning and flash rules. Identify whether a difference violates a current requirement or belongs to an approved alternative.
7. Compare sound, wording and motion for reward or punishment. Check the full effective C8 requirements, reduced motion, flashing controls and redundant cues.
8. Test causal claims and timing. For the canal and felling paths isolate each change and verify both clocks. For other mechanics test their actual variables and counterexamples.
9. Check storage keys, LaunchIntent, receipt idempotence, thresholds, assertions and snapshot baselines. Trace each change to authority and replacement evidence. Keep all applicable gates.
10. Verify lore and graph links under the effective N3, including required approvals. Preserve the six revelations, multiple causes and the absence of a single villain or retribution.
Recommend approval, revision, more evidence or rejection. List the three likeliest failure points. Recheck new revisions by SHA. Preserve separate specialist review requirements and the owner's final decision.
```

### 第 3 步 · C1 存量审计、N0 叙事脊柱，与 E1 / L1 / L2 并行

#### 3-0a · C1：存量内核合规审计（只读，v2.3 新增）

```text
【C1｜存量内容对照宪章 C1–C9 的合规审计（只读，只产出报告）】
读：AGENTS.md、docs/THEME_CONSTITUTION.md、data/ 下敌人·区域·英雄·lore JSON、docs/LORE_AND_HEROES.md、docs/BESTIARY_AND_NOTES_DRAFT.md、features/forestEdge 的狼与夜间逻辑、adapters/futureAdapter。
做：
1. 逐条登记存量冲突：敌对动物（图鉴中 Snow Weasel、Frost Rat、Ash Wolf、Shadow Lynx、Frost Crow、Mill Spider、Ice Ram 等）、按击杀解锁（如 Corvus 击败 15 个敌人、Gale 击败旧磨坊监工）、以击败 Boss 为完成条件的结局、未来时代对玩家的伤害、评价性文案。每条附 文件:行号。
2. 每条给出三选一方案：①重新诠释（补生态成因与未来回响，例：灰狼→未来的狼）②补“理解/修复”条件 ③有期限的例外；标出对存档、metaUnlocks、测试的影响。已解锁状态必须保留。
3. 专项：东端灯塔、Beacon Keeper 与两枚余烬印主线，给出与 F3 合并为同一座灯塔的方案。
4. 专项：Forest Edge 夜间狼追击咬伤，判断属于“被捕食者的生态压力”（可保留）还是“敌对”（需修改），并给理由。
不做：任何代码、数据、文案修改。
验收：docs/audits/CONSTITUTION_LEGACY_AUDIT.md，所有者逐条批注“采纳 / 改为 / 例外至某阶段”。
交接：docs/handoffs/pack-c1-legacy.md。
红线：不弱化断言、不改存档键与回执语义、不提交/推送/发布/触发远端任务，除非另行授权。
```

#### 3-0b · N0：叙事脊柱落地（方向已选定：B 为主 + A 的火为次线）

```text
【N0｜落地已选定的叙事脊柱 v1（主线 B「失听」+ 次线 A「火的两面」）】
读：AGENTS.md、宪章、本包附带的 NARRATIVE_SPINE.md（所有者已选方向）、docs/LORE_AND_HEROES.md、docs/BESTIARY_AND_NOTES_DRAFT.md、data/lore.json、data/heroes.json、C1 审计报告（如已有）。
做：
1. 把 NARRATIVE_SPINE.md 写入 docs/NARRATIVE_SPINE.md，内容不改写。
2. 逐条核对第 0 节/第 6 节引用的现有事实与 lore.json、heroes.json、enemies.json 原文是否一致；不一致处列出 文件:行号 与原文，交所有者决定以哪边为准。
3. 检查第 4 节 6 个揭示（B1–B5、F1）需要的痕迹在现有地图与数据中是否已有可挂载位置（水渠、湖岸断碑、灯塔基座、古树、中继火站），列出缺口。
4. 检查是否有现有文案与第 7 节措辞规则冲突（评价性词语、跨时代因果连词），只列出，不改。
不做：改 lore.json 或任何游戏文案；改写脊柱内容。
验收：docs/NARRATIVE_SPINE.md 与附件一致；核对清单交所有者签署第 10 节。
交接：docs/handoffs/pack-n0-spine.md。
红线：不弱化断言、不改存档键与回执语义、不提交/推送/发布/触发远端任务，除非另行授权。
```

#### 并行 · 三包

#### 3a · E1：阶段 E 试玩工具包（Codex）

```text
【一键任务｜E1：阶段 E 试玩工具包】
先读 docs/THEME_CONSTITUTION.md 与 AGENTS.md，按其中约束执行。内核锚：痕迹→选择→回响；不说教不计分。交接写 docs/handoffs/pack-e1-playtest.md。

1. playtestLog 仅在 ?playtest=1 且明确同意后启用，使用独立测试来源与临时用户配置。独立键 emberwood.playtest.<sessionId>，与 env+worldId+shard+slot、v6 清单、metaUnlocks 完全隔离。NDJSON {t, tsMono, sessionId, device, era, event, payload}，设备只记粗分类，随机会话号，字段用白名单，禁记录原始按键、真实身份或存档内容。仅订阅既有事件。提供导出和按会话清除按钮（英文源 + i18n），不接遥测。配额不足或存储被拒时停记并提示，不中断游戏。
2. 事件：session_start/end、spawn_campfire、omen_open/close（停留时长、clue_id）、altar_repair、descend_start（era/hero/form）、blueprint_pickup、return_settlement_card、canal_repair_attempt/done、east_bank_view（时长）、return_present、idle_gap（60 秒以上无有效输入，仅区域）、ui_misclick/backtrack；主持人快捷键打点 hint_given、causal_moment（原话另行获准后记在脱敏观察表）；区分系统事件、派生观察和人工标记，未发生不补造。
3. 测试：同起点、同种子、同输入与时钟，在两份隔离的运行中分别关闭与开启日志；对比终点存档、v6 清单及归返回执字节。合法游玩当然会改变存档。调试时在回调、导出和清除前后另校验投影、回执与 RNG 不变，不把逐帧哈希带进发布版。覆盖未同意、关闭、异常与清空，验证关闭时日志零写入、导出格式正确。
4. 文档 docs/playtest/：
   - STAGE_E_RUNBOOK.md：准备 5 分钟（清日志、新 worldId、如已同意录制，再开 OBS 或 Android 录屏、显示触摸操作并同步拍手）；开场语逐字稿（不提“因果”“过去影响未来”“自然”“恢复”）；自由试玩 20–30 分钟，主持人不说话，卡住 3 分钟以上才给一次中性提示，先打点再提示，提示前原话不覆盖；试后访谈 8 题，顺序从开放到具体，第 1 题结束锁定无提示回答，第 4 题仅在前面未提及时才问；导出与记录。
   - CONSENT.md：分别征得日志、录音录像、引语引用与 AI 分析许可；写明保管人、用途、留存期、撤回与删除办法。原始录像、日志和访谈在仓库外受限保存，到期清除。
   - OBSERVATION_SHEET.md：在原 5 个维度上新增“主题感受”“视听感知”；字段含编号、设备、漏斗各环节用时、卡点、提示次数、首次因果理解时间、因果原话（自发/提示后）、主题原话、有无说教感、时代辨别线索、存档与强刷结果、P 级、Issue 号；原话编码 T1（痕迹）/ T2（行为与后果相连）/ T3（理解与修复而非打败）/ N1（攒好坏分）/ N2（打怪才是目标）/ N3（觉得被说教或惩罚）。
5. .github/ISSUE_TEMPLATE/playtest.yml：漏斗环节、最小复现、脱敏时间码与摘要、P0/P1/P2、修复方向（只能选 可读性/引导/视听反馈/稳定性）、复测结论；核对已有标签，缺少则建议新增，不自动发 Issue 或附原始日志、转写、可识别原话。
跑标准门禁全套。
```

**试后访谈 8 题（供 RUNBOOK 使用）**
1. 用你自己的话讲讲刚才发生了什么。
2. 有哪些地方你去过不止一次？有什么一样或不同的地方？（若已到过东岸，可追问东岸；不预设变化发生。）
3. 你觉得是什么造成了你刚才说的现象？（没有提到现象就跳过。）
4. 你在过去、现在、未来各做了什么？它们之间有关系吗？（前面未自发谈到三环才问；此后只记为提示后理解。）
5. 如果再玩一次，你会做出不同的选择吗？为什么？
6. 玩的时候你在想什么、有什么感受？游戏想对你说什么吗？
7. 你怎么知道自己在哪个时代？（先记原答，再追问颜色、声音、画面；追问结果单列。）
8. 有没有哪里让你困惑或想放弃？

#### 3b · L1：资产审计（Codex，对素材只读）

```text
【一键任务｜L1：资产审计，只新增审计脚本、报告与交接】
先读 AGENTS.md（含禁止删除清单）。交接写 docs/handoffs/pack-l1-assets.md。
新增 tools/audit-assets.mjs：扫描 Phaser load.*、启动文件表、JSON、图集、manifest、动态路径与同 SHA 的 dist；核对现有分析工具，仅用已安装且获准的脚本，不为报告新增运行时依赖。
产出 docs/ASSET_AUDIT_V2.md，表格列：路径 | 大小 | gzip | 分类（确认使用 / 动态引用需复核 / 疑似闲置）| 证据(file:line) | 时代归属（过去/现在/未来/通用）| 备注；单列四象古仪素材；单列每时代主要色板来源。
硬性要求：脚本只写报告，不删除、不搬移、不重编码素材；动态引用无法证实时列为待核，不据此清理。运行仓库已配置的卫生检查、未用引用检查与 build；缺项明列。
```

#### 3c · L2：包 7 CI 配对均衡（Codex，不碰 src/）

```text
【一键任务｜L2：包 7 Playwright 分片配对均衡】
先读 docs/ci-balancing.md、docs/ci-timeline.md。交接写 docs/handoffs/pack-l2-ci.md；不改任何 src/ 与玩法测试断言。
1. 先读 scripts/ci/balancing/，核对 #106、#107 是否仍有可用计时产物；失效即另选可追溯样本。优先用现有整文件 native / balanced 计划，核对 node scripts/ci/balancing/run-plan.mjs 6 paired 的本地输出；生成计划不等于触发 CI 或拿到计时样本。
2. 经授权后，按预先确定的版本取得 ≥10 对完整可比的生产样本。每对同 SHA、同构建、同浏览器与 runner 规格、同 6 片，固定 worker=1、重试=0。记录 run/attempt、计划与实际模式，缺片、过期、回退 native、拼接重跑不算有效对；故障与剔除原因必须单列。
3. 每臂取 6 个生产 job 同一口径耗时的最大值和总和，不含排队；跨有效对分别算中位数。相对 native，最慢片中位数降低 ≥10%，总工时中位数增幅 ≤5%；附逐对差值中位数与预先约定的单侧 Wilcoxon 符号秩检验（p 值仅供参考）。
4. 每臂按本次 discovery 验证分片两两不交、并集完整、无重复、无静默跳过；同套件只改调度才直接比原生 ID。视觉与开发检查按各自工作流单列，不重复计入生产。若仍需拆文件，另立候选，预先建立允许路径映射的项目/标题/参数唯一指纹，核对用例数、断言、fixtures、钩子与执行顺序；新候选两臂须重新同 SHA 配对。
5. 未达标就如实报告，不得放宽阈值。
```

### 第 4 步 · 阶段 E 试玩（人工）与 E-report

所有者按 RUNBOOK 组织试玩。**第 0 轮**：2 位新玩家（Windows、Android 各 1 位），只做诊断找阻断点，不做 Go 判定。**判定轮**：同一候选版本 5 名新玩家（≥1 台 Android 触屏）。判定规则在试玩前由所有者签署冻结，本轮内不得修改。收集前先确认许可。

```text
【E-report｜试玩结果分级与 Go/No-Go（规则须在试玩前签署冻结）】
只读分析，不改代码。输入：经同意、脱敏的本轮日志摘要、回填表与可用访谈记录。docs/playtest/ 只放模板和无个人信息的汇总；无 AI 分析许可的记录不得交给 AI。
1. 列出版本、设备、有效人数/计划人数、未完成与缺证；计算漏斗各环节转化、用时、首次因果理解时间和卡点。先分两类：A 未到达东岸（漏斗问题）；B 到达但说不出因果（理解问题）。
2. 按 T1/T2/T3/N1/N2/N3 编码，附允许引用的脱敏原句或证据编号。每个指标列分子/分母；中断也列入预定队列，不能为达标剔除；记录缺失与明确失败分开。
3. 分级：P0=漏斗中断、须操作提示才能继续、追问后仍无法口述因果、存读档或目标设备流程失败；P1=能完成但卡顿超过 3 分钟、仅在第 4 题定向提问后才答对、无人提及时代视听线索；P2=打磨。输出脱敏 Issue 草稿，修复方向限定可读性/引导/视听反馈/稳定性。
4. Go 须同时满足（判定轮 5 人）：①无未关闭 P0；②到达率：≥4/5 在修渠后亲眼看到东岸；③因果（只计到达者）：自由回忆或第 2–3 题中性追问说出“过去取图→现在修渠→未来东岸水流或芦苇变化”三环 ≥4/5，其中第 1 题自由回忆 ≥2/5，第 4 题定向提问后才答出的不计入；④主题：T2 或 T3 ≥3/5，N1/N2/N3 任一 ≤1/5；⑤视听：≥4/5 能说出至少 2 条辨别时代的线索。鹿迹随采伐独立变化，不是修渠证据。
5. 不满足为 No-Go，给最小修复清单；样本或记录不足为待补证，同样不放行。同一指标连续 2 轮不达标，停止修补，回到设计层面重审竖切。不得用解释因果的旁白、评分或评价提示补救。调整阈值须所有者签字，并在下一版本试玩前登记。
```

### 第 5 步 · E2 试玩修订（≤3 轮）与 V1 风格冻结

```text
【一键任务｜E2：试玩修订（RITE 循环 第 N 轮）】
先读 docs/THEME_CONSTITUTION.md、AGENTS.md 与本轮 E-report。交接写 docs/handoffs/pack-e2-rN.md。
只修 P0 与 P1；修复手段限定为：可读性（地标轮廓、对比度、镜头取景）、引导（光线指向、路径、环境线索）、视听反馈（水声、色调、动效）、稳定性。
禁止：新增解释因果的旁白或文本、道德分、对错提示音、奖励特效。
每个修复都对应一个 Issue，并说明为何不违反 C4、C6、C8。跑标准门禁全套 + first-cycle、future-deer、world-transitions。
第 0 轮诊断后最多 3 轮 E2 修订；每次由预先约定的新玩家复测，保留版本与设备分组。同一指标连续 2 轮不达标，或第 3 轮仍未通过，就停止修补，回到设计层面重审竖切。
```

```text
【一键任务｜V1：三时代视听风格冻结 v1（文档 + 参考图，不改玩法）】
先读 docs/THEME_CONSTITUTION.md、DESIGN.md 宪章 v0、E-report 中的视听感知结论、docs/ASSET_AUDIT_V2.md。
1. 填写 DESIGN.md 三时代色调宪章：每时代 1 主色相 + 1–2 辅色 + ramp 的 OKLCH 表（过去冰蓝/灰紫/稀缺暖光；现在深蓝寒夜/篝火暖橙；未来 e=0 去饱和灰褐，不用 hue 0–30 高彩红，e=1 翠绿/暖金/湖蓝）；e 连续插值规则；与音景层、物种数量的同步表；暖光灯数 ≤4；地标不变锚点清单（古树：树干分叉轮廓与根部刻纹；灯塔：塔顶形状与基座石纹）。
2. 填写声音与动效宪章：三时代基础音色、环境层、转场音、动机音高序列；四条音量总线 Master/Music/Ambience/SFX；声音字幕规则；屏幕震动仅限过去时代机制武器命中，≤2px、≤80ms，受 reduced-motion 控制。
3. 用 tools/ 现有管线输出三时代参考色卡 PNG 与同一测试场景的三时代对比图到 docs/art-reference/（不进运行时包）。
4. E2 期间可并行准备，只有阶段 E 通过且所有者审过图像与听感后才冻结为 v1；之后任何变更走“风格 RFC”，由所有者批准。
```

**三时代视听速查（V1 填表依据）**

| 时代 | 色调 | 基础音色 | 环境层 | 转场 | 动效语汇 |
|---|---|---|---|---|---|
| 过去 | 冰蓝、灰紫、深夜，稀缺暖光 | 冷三角波、玻璃质铃音、长混响 | 冰裂、高频风、滴水 | 下行冰晶琶音后冻结 | 慢速、少粒子、冷色 |
| 现在 | 深蓝寒夜 vs 篝火暖橙 | 篝火噼啪 + 暖低垫音（动机原型） | 寒风对篝火，远处狼嚎 | 火星上升 + “呼”声 | 步进动效，火光是现在场景唯一发光源（≤4 约束同时启用的暖光灯数） |
| 未来 | e=1 翠绿/暖金/湖蓝；e=0 去饱和灰褐（不用红） | 木管/口哨质感正弦演奏动机 | 水声、鸟鸣、鹿群、叶响分层，随 ecology 连续变化 | 动机升调，加入自然层 | 色温随 e 连续插值，不跳变 |

### 第 6 步 · F0 门禁基建与 V2 视听引擎（并行）

```text
【一键任务｜F0：内容扩展工程门禁】
范围分两批（v2.3）：F0-min = 第 1、2、3、4、5 项，在 F1 前完成；第 6、7 项（视觉门禁、AI 素材规则）在 F2/F3 美术入库前完成，可与 F1 并行。
先读 docs/THEME_CONSTITUTION.md、AGENTS.md、DESIGN.md v1、src/frontend/src/timeline/ 契约。交接写 docs/handoffs/pack-f0-gates.md。
1. 特性开关 flags.ts（提案）：graph、ancientTree、lighthouse、bird、wolf、mechWeapon 全部默认关闭；注明 owner、移除阶段与过期检查。设备级调试不得改变世界规则。需要世界级持久化时，先单独审查 v6 清单、当前版本恢复与不兼容数据隔离；未获批不写新字段，只用隔离夹具。禁止同一 worldId 运行中因设备切换改变开关。
2. 内容 schema：landmarks/*.json、traceGraph/*.json、forms/*.json、abilities/*.json，在构建期校验（校验器不进运行包，实际数据计入包体），现有 scripts/validate-data.mjs 只扫描 data/ 顶层；显式登记四个嵌套目录，分别用故障夹具证明会命中，覆盖空集／漏扫、重复 ID 和悬空回响。必填 era、eraQuestion、crossEraEcho（须指向存在的回响键）。
3. 内核 lint：结构化校验新增内容和规则树，按完整语义字段识别 karma、morality、virtue 等累计分，不能用 sin 之类的子串全库匹配。仅击杀过关、动物缺 ecologyRole、退化即死或强制失败、采伐与修渠共用回响键、未来内容缺 C9 人类痕迹声明则拦截；C1 审计登记的存量例外按批注列入白名单并带到期阶段。评价词只标记新增玩家文案供人工复核；加入误报、嵌套条件、绕过别名和合法反例。
4. 契约基线：past.knowledge_discovered 现有分支绑定 sluice / damaged；修渠走 present.landmark_built_or_repaired，landmark 为 canal，投影为 visualEcho.canal = restored。不得假设已有 hydrologyDelta、通用生态增量或通用时代推导函数。新增地标按独立版本提案，先列前置知识、事件身份、时代与有效负载、开关、投影、回执、同版恢复和不兼容输入的安全处理。原 canal / grove 行为逐项回归。
5. 在 tests/forestFutureDeer.test.ts 现有四组对照之上，补会暴露差异的固定事件流与投影 golden：未干预 / 仅修渠 / 仅采伐 / 两者。核对保存恢复、请求重复与非法前缀。已收事件以相同 seq、eventId、commandId 和规范载荷重投时无副作用，复用回执。首次事件缺序或乱序、不同身份占同一序号、错世界、日期倒退、缺父或错父、同 ID 异载荷均整批拒绝且保留原日志；禁止排序或静默丢弃来掩盖错误。
6. 视觉门禁：art-manifest.json 登记 id、era、state、palette_id、来源、授权、法线图与体积。检查原色纹理非透明像素，独列余烬光白名单、法线、遮罩与 LUT。OKLCH ΔL ≥0.15、色盲模拟、固定种子及环境下三时代 × e∈{0,0.5,1} 截图；不把截图哈希当所有设备的绝对门槛。差异先查根因。现有 /approve-snapshots 仅覆盖 opt-stack 的指定快照路径，并会向同仓开放 PR 分支推送。只有所有者另行批准后才由有权维护者操作，核对工作流记录的 head、提交与重跑；新增截图若不在覆盖范围，单列差异并另行审批入库。标签不能代替批准，默认不触发。
7. AI 生成素材只能作为草稿；入库前必须重绘为色板内的硬边像素，并在 manifest 登记来源与授权。
跑标准门禁。所有开关关闭时，现有 E2E 行为不变；逐项开关与组合检查，关闭后不残留写入。F0 与 V2 先对齐共享字段和资源登记责任人，整合后再复测。
```

```text
【一键任务｜V2：视听引擎（独立表现开关，默认关闭，不写世界清单）】
先读 docs/THEME_CONSTITUTION.md、DESIGN.md v1。交接写 docs/handoffs/pack-v2-av.md。
1. AudioDirector：复用已有 Web Audio 上下文和设置，分 Master/Music/Ambience/SFX 四总线。时代切换曲段，生态值驱动分层增益并平滑过渡。仅在可信手势和用户设置允许时解锁；静音与 Music=0 应立即生效。后台暂停，回前台仅恢复原本允许播放的内容，拒绝解锁可静默重试，防止叠播及监听器泄漏。
2. 内容：现在时代篝火声音锚；一个动机的三时代变奏；未来水声层与鸟鸣层，与水渠和 ecology 挂钩；声音字幕（如 [Distant water rising]，英文源 + i18n）。纯合成优先（ZzFX 风格参数）；合成不足时才评估少量有授权、原生支持且有静默回退的 Opus 短循环，不下载解码器。不引入 Tone.js。
3. 色调：按 e 在两张 LUT 间插值，限制在 V1 批准的色域与明度范围，不要求混合后仍逐色命中离散色板。ColorMatrix 仅作有上限的微调。仅在适用的 Phaser WebGL 路径评估 Light2D；Canvas 用预烘焙层或等义替代，保留同样可读的叙事线索。
4. 动效：时代转场与降临台点亮；prefers-reduced-motion 时关闭震动与视差、转场改淡入淡出、粒子降到 30% 以下；新增“关闭闪烁”开关，同时关掉 animate-flicker。
5. 确定性：tween、粒子、音频只读模拟状态、绝不回写，使用表现层独立 RNG；重放测试中开关音频与动效，模拟状态哈希必须一致。
6. 预算：gzip 增量 ≤30 KB（纯合成）或 ≤80 KB（含 Opus），同时满足原仓总预算；移动端 4× CPU 节流下 ≥50 fps，固定设备、场景、种子、预热与测量时段，报告帧时间分布，另做真机复测。生态反馈无离散奖惩音。
跑标准门禁及 pnpm check:runtime-perf --mobile --check --seed=42；该项不能替代 4× 节流下的帧率实测。
7. 篝火声盲听对比（v2.3）：准备 2–3 个合成版本与 1 个已登记授权的录音版本，由所有者盲听选择；若选录音，按 Opus 短循环入库并登记来源与授权，计入 ≤80 KB 预算。
```

### 第 7 步 · F1、F2、F3 并行（每包过提示词 R）

```text
【一键任务｜F1：溯源图谱（flag: graph）】
前置（v2.3）：N0 叙事脊柱已由所有者签署；每个节点在数据中声明所挂的揭示 ID，挂不上的节点不进首批。
先读 docs/THEME_CONSTITUTION.md、AGENTS.md、DESIGN.md v1、F0 交接。内核：图谱只陈述玩家亲眼所见，不判定、不灌输结论。交接写 docs/handoffs/pack-f1-graph.md。
1. 数据模型：借鉴社区文档的 Entry/Fact 组织方式（rumor→clue，explore→observed），新增 actionable。拟议 TraceFactRule {id, entryId, ruleKey?: LegacyOmenRuleKey, kind: clue|observed|actionable, revealWhen, availableWhen?, derivedFrom, textKey}。
2. timeline/projections/ 纯函数 projectTraceGraph(rules, events, conds)，无 DOM。observed 必须有真实观察或该动作的直接事件及 evidenceSeq，并只用截至当时的事件前缀求证。现有 future.observe 只携带 canal、区域、日期、命令标识等，不证明具体水态或鹿群。先看干渠→修渠→未再看，同一世界的早期记录不能自动变成“已见水”。缺证据则保持未知，新增契约走 F0。actionable 每次重算，不进存档，不生成完成事件。
3. 首批 8 个节点（7 个水渠相关节点、1 个采伐对照）：aq.clue.dry_channel / aq.clue.leyline_reading / aq.obs.blueprint / aq.obs.past_flow / aq.act.can_repair / aq.obs.repaired / aq.obs.future_east_bank / aq.obs.deer_path（独立对照，不连到修渠）。观察文本只写所见、所闻与记录，不宣告因果。
4. 提示三级：此处尚有未见之处（只标位置）→ 相关时代或古仪键名 → 条件满足时的可行动提示。
5. 内容 lint：死节点、不可达、环、评判词、observed 缺 revealWhen 或证据、把 actionable 当作证据均需核查。每条完整叙事链覆盖三时代；独立采伐对照不得为凑三时代硬接到修渠。
6. UI：Phaser/Canvas 手绘像素图，坐标写死在内容 JSON 中，正交折线，按 DESIGN.md 硬边与 steps() 逐帧点亮；节点按 V1 色板（过去冰蓝描边、当前选择唯一余烬色、回响翠绿/金、退化中性灰，不显示对错）；节点点亮时给中性“已记录”确认（按修订后 C8：恢复与退化同一音色、同一动效、同一句式），可在设置中关闭。不引入 elkjs/cytoscape。
7. 验收：属性测试 1,000 例（优先用已有工具和固定种子）预写完成事件为 0；observed 100% 带 evidenceSeq；开关面板零写账；每 100 事件的投影算术平均耗时，冷启动 <2 ms、热运行各场景 <1 ms；UI gzip 增量 ≤15 KB。列出设备、样本和统计口径。
   运行 node tools/trace-graph-benchmark.mjs。冷启动取 10 个独立进程首次投影，热运行按同历史恢复、重复读取、交替历史、交替恢复和持续失配分组，每组预热 1,000 次后测 10,000 次。只测投影墙钟耗时，模块加载、账本恢复和绘制不计入。各组独立判定，保留全部正式样本，均值达到预算即失败。另报中位数、P95、峰值和达到或超过各组预算的次数，单次超限只作诊断。
```

```text
【一键任务｜F2：古树地标 T1“根脉”（flag: ancientTree，6A 可恢复）】
先读 docs/THEME_CONSTITUTION.md、DESIGN.md v1、F0 交接、水渠实现与 pack-d-* 交接。交接写 docs/handoffs/pack-f2-tree.md。
因果链：过去，守林人在古树根部刻下水脉图（由 F0 审过的古树知识事件承载，不复用水渠专用载荷）→ 现在，依图引水护根；当期采伐过度时树进入半枯，之后可恢复（不评分）→ 未来，鹿看到树冠下的新苗圈与鹿群休憩痕迹。
实现：landmarks/ancient_tree.json（mode: recoverable，有限变体 3–4 个，规则表驱动）；变体由未来生态投影阈值重新派生；只影响 forestCover 与恢复天数，无善恶标签；沿用水渠的分层做法，独立校验古树知识与地标身份，检查 6A 恢复和存档重放。未来须有人与自然共处的痕迹（C9），例如护根石圈或后人的标记。
美术：一张共享剪影主稿 + 三时代差分层 + 2 张未来 LUT（e=0/1），不变锚点为树干分叉轮廓与根部刻纹；声音为低频木质共鸣，叶层增益挂 ecology；树冠摇摆幅度随生态值变化。
测试：golden（未干预 / 引水 / 过度采伐 / 采伐后恢复）；属性测试验证幂等；双时钟（未来本地睡眠、重复进出不催熟）；三时代 × e∈{0,0.5,1} 固定环境截图；色板 lint 零违规；轮廓盲测时 ≥80% 测试者能认出是同一棵树（建议值，交给 F 批次试玩验证）。
```

```text
【F3｜灯塔地标：以现有东端灯塔为同一座塔（flag: lighthouse，6B 刻痕永久留痕）】
读：AGENTS.md、宪章、N0 叙事脊柱、C1 审计中的灯塔专项、F0 交接、F2 交接。
做：
1. 灯塔就是 Adventure 主线要重燃的东端灯塔，不另建。过去：塔壁刻有遗民名字，余烬印线索与守塔人（Beacon Keeper）的痕迹并存；现在：幸存者添刻名字；未来：鹿看到苔藓下的两层刻痕，塔影成为避风处。
2. 主线“集齐余烬印重燃灯塔”按 C1 采纳的方案补“理解”条件，不删除现有战斗、不改 Boss 数值。
3. 实现：landmarks/lighthouse.json（mode: permanent）；仅刻痕层取 max，用属性测试检查历史前缀及重载后单调不降；不要把 max 引入 canal / grove，灯光亮度与生态不进入永久层。未来退化时灯光减弱但不熄灭为全黑。
4. 未来须有人与自然共处的痕迹（C9），例如被维护的塔基、后人的刻名。
5. 美术：共享主稿 + 差分层（锈、苔、修补层），不变锚点为塔顶形状与基座石纹；声音为风吹空钟的回响与低语般的风声。
验收：沿用 F2 的时钟、重放、轮廓盲测、视听与预算口径，另测两层刻痕顺序、重复事件和恢复；新增 3–4 个只写观察的图谱节点，挂到 N0 某个揭示，在独立数据片登记，由整合人统一汇入 F1。
交接：docs/handoffs/pack-f3-lighthouse.md。
红线：不弱化断言、不改存档键与回执语义、不提交/推送/发布/触发远端任务，除非另行授权。
```

**F 批次关口**：F1–F3 各自通过后，用隔离测试世界在同一整合版本开启功能，按第 4 步的判定轮（5 名新玩家，规则预先签署）复测。E 的五项 Go 条件仍须满足，另加 F 追加指标：
- 到达者中 ≥4/5 不看提示说出“图纸 → 修渠 → 东岸”的因果；
- 复述中出现“好/坏”道德归因的人 ≤1/5；
- ≥2/5 能自发提到至少一个 N0 揭示涉及的痕迹（不念给玩家）。

比例均附实际人数；小样本用于暴露问题，不推断总体通过率。适用范围有歧义时按较严项暂不放行，交所有者裁决。

**备选因果链（后续数据扩展用）**
- 古树 T2“焦痕”（狼观察裂口狼巢）、T3“种囊”（鸟观察子树与鸟群迁飞）；
- 灯塔 L1“透镜”（鸟观察夜间绕塔迁徙）、L2“警钟”（狼对钟存废的中性生态差异）。

### 第 8 步 · G1：狼形态（Codex，v2.3 前移）

```text
【G1｜狼形态（flag: wolf）：从过去的灰狼到未来的狼】
读：AGENTS.md、宪章（C7、C9）、N0、C1 审计中的狼条目、features/forestEdge/sim/ecology.ts、Forest Edge 夜间狼逻辑、pack-d-4-future.md。交接写 docs/handoffs/pack-g1-wolf.md。
0. 叙事：过去的灰狼因灰烬与饥饿而具敌意（沿用存量 ash_wolf，不改战斗数值）；未来的狼是生态调节者。两者在图谱中各有一个只陈述痕迹的观察节点，挂到 N0 揭示。
1. 契约与形态：定义数据驱动 FormDef {id, physicsLayer: ground|air, colliders, senses, camera, palette, audioBus, observableVars} 与手写形态状态机 deer | wolf | transitioning，供 G2 鸟复用；wolf 作为新增契约逐项审查类型、启动校验、事务、恢复、渲染分支、同版重载与异常输入隔离。
2. 狼只读“谁来过、多久前、往哪去”：嗅觉模式下视野半径缩小、背景去饱和；鹿、人、狼三层气味，每物种一种颜色并辅以纹理，越旧越淡；足迹热力图（访问次数取 log1p，含零访问）；领地边界为狼气味的等值线。
3. 数据：每物种一个 Float32Array 网格；只在表现层按可证据化的经过记录派生，离散 tick 衰减，每 N tick 一次 3×3 扩散；用低分辨率 Canvas 层渲染（Forest Edge 为 React + Canvas）。“几日前”只读跨时代结算值，本地昼夜只负责短期气味淡出，表现网格不反向写入长期生态。
4. 生态：每个有效 presentDay 仅结算一次，按日重放；离散捕食与被捕食模型（K 由林冠决定，狼上限由领地覆盖决定，取整、夹上下限、保底残存种群）；结果只驱动路径、领地、数量等可见表现，不显示数字。
5. 硬约束：狼形态无攻击键、无伤害结算、不作掉落来源（代码规则断言）；与鹿相遇只表现为鹿群警觉散开；狼嚎是群体定位音。鹿形态被夜间狼追击，按 C1 结论保留为生态压力或修改。
6. 控制变量：同种子、同天数、同初态，比对未干预 / 仅采伐 / 仅修渠 / 两者；仅采伐领地退缩，仅修渠领地不变；本地睡眠与重进不改跨时代生态投影。
验收：属性测试通过；128×128 气味场每帧 <1 ms（另报扩散帧）；试玩中 ≥3/5 自发把“鹿进菜园”与“狼离开”联系起来（不念给玩家），先登记能排除林冠等共同原因的控制场景，条件不足列待补证。
红线：不弱化断言、不改存档键与回执语义、不改 Adventure 灰狼战斗数值、不提交/推送/发布/触发远端任务，除非另行授权。
```

#### 并行 · V3：正式贴图与音色（不改玩法）

```text
【一键任务｜V3：按冻结版风格交付正式资源】
先读 V1、V2、资产审计与 F0 清单。仅用授权明确、已登记来源的资源替换对应占位文件，稳定 ID、锚点、碰撞与触发条件不变；新增资源先审查清单，不复制参考项目素材。
按同种子、同场景记录替换前后差异和 gzip 变化。分别检查适用的 WebGL 与 Canvas、静音、Music=0、减弱动效、关闭闪烁与开关关闭；确认投影、回执、RNG 不变，关键线索不只靠颜色或声音。预算和审批沿用 V1/V2 与 F0；交接写 docs/handoffs/pack-v3-assets.md。
```

### 第 9 步 · G2：鸟形态（Codex）

```text
【一键任务｜G2：鸟形态（flag: bird）】
先读 docs/THEME_CONSTITUTION.md、DESIGN.md v1、pack-d-4-future.md、G1 狼交接与 FormDef。交接写 docs/handoffs/pack-g2-bird.md。
0. B41（084628dd）已查明为 Adventure 装饰鸟 Frostbark Nuthatch，与本包无关；如本地另有未来鸟分支，先报告 SHA 与测试结果再决定是否复用。
1. 当前未来形态 kind 为 deer，转场经 present 往返。先核对真实的类型、启动校验、事务、恢复与渲染分支；bird 作为新增契约逐项审查，不以改一处类型代替同版恢复与非法输入测试。
2. 复用 G1 定义的 FormDef 与形态状态机，新增 bird.perched | bird.low | bird.high；降临与归返仍走四步事务。
3. 鸟只读宏观格局：林冠斑块、水系走向（修渠变量的宏观形态）、栖木、风；不显示气味与足迹；无攻击输入。
4. Forest Edge 现用 React 与手绘 Canvas，按现有地图坐标处理：飞行层不受树和地形阻挡，仍受世界边界限制；只在有效栖木范围吸附。high 用 600 ms 过渡到 0.5 倍，perched 回到 1.0，减弱动效时省去移动过渡；地面阴影帮助定位。仅真实观察入账，不直接套用 Phaser 碰撞或相机 API。
5. 环境鸟群用 boids，只在表现层，不进存档；栖息分布随林冠健康度变化（无 UI 数字）。
6. 视听：高饱和大地色块按 V1 色板；风声为主音床；鸣叫音高随高度变化；地面声随高度衰减。
7. 验收：合法飞行路径零误阻挡，边界不越界，固定有效栖木用例吸附成功率 100%，非法位置不吸附。鹿→现在→鸟→现在→狼→现在→鹿 ×50，在同一跨时代结算日比较独立生态投影；合法观察、事务与游标变化另列。high 状态 5 秒内可辨水系差异（真机盲测）；gzip 增量 ≤15 KB；卫生检查不退步。
```

**三形态分工（避免功能重叠）**

| 形态 | 物理层 | 独占揭示的信息 | 主观察的变量 |
|---|---|---|---|
| 鹿 | 地面 | 植被可食性、水源、鹿群路径 | 修渠（河岸）、采伐（路径） |
| 狼 | 地面 | 谁来过、多久前、往哪去；领地边界 | 采伐（领地、气味） |
| 鸟 | 飞行层 | 林冠斑块、水系走向、栖木、风 | 修渠（宏观水系） |

### 第 10 步 · G3：机制武器（Codex 实现，双席位审查）

```text
【一键任务｜G3：机制武器首批三件（flag: mechWeapon）】
先读 docs/THEME_CONSTITUTION.md（重点 C2、C8）、AGENTS.md（模拟层与数据权威规则）、现有武器/装备/战斗代码与 data/ 敌人与平衡 JSON、F0–F3 交接。交接写 docs/handoffs/pack-g3-weapons.md。
0. 先产出现有武器、装备、战斗结算的结构说明，标出可扩展点；本包在现有系统上扩展，不新建平行框架。
设计规则：武器=作用于世界的动词（guide / mend / illuminate / listen），伤害只是例外且只在过去时代有效；一件武器一个动词、对应一类锚点；能力只提出待校验的意图，绝不直接写投影；修饰链最多 3 节，乘法叠加必须有 cap；相位靠知识或图纸解锁，不用资源购买；武器本体不跨时代，只有不带数值、只授予标签的“相位信物”能进信物槽（占 1 格）；不得改写天气或灾候（Weather.Override 只允许墨术持有）。
1. 能力扩展（v2.3 改层）：引渠钩、听木铃、余烬灯芯作为现有武器/装备系统中的数据定义实现，规则结算留在模拟层（core/、systems/），以 data/ JSON + 现有 core/schemas 校验。timeline/ 只接收跨时代意图事件，由现有 journal 与事务链校验并生成合法事件、分配序号与事件 ID；不在 timeline/ 新建能力系统。
2. 引渠钩（痕迹，挂钩水渠）：过去拉开淤石 → ChannelSilt.Cleared + Know.Channel.Route；现在修渠多一条“顺古道”选项（耗料少、工期多 1 天，是取舍而非纯收益）；命中时冰蓝粉尘，古渠线显现 2 秒，音效为水滴加低频空响。
3. 听木铃（选择，挂钩古树）：只读动词 listen，零新事件；预演 2–3 个补种点各自对鹿群路径的影响；年轮按年代变色；补种由正常事件写入；不出现好/坏字样。
4. 余烬灯芯（回响，挂钩灯塔）：过去点亮 → Lighthouse.Wick.Lit；在现在确认后由事务写入新灯塔回响层；未来夜里有迁徙光径，只读外观、不改生态数值；作为相位信物占 1 格，走四步提交与 7 类故障矩阵。
5. 每次真实用户意图获得唯一、可持久复用的意图 ID，绑定世界、事务和规范化载荷；同日同技能对同一地标的不同操作不能碰撞。一个意图产生多条 Command 时按稳定子序号派生不同 commandId，同一 txId 原子提交；重试按同一意图重建相同序列和 ID，只重显已通过请求的回执。同 ID 异载荷拒绝；暂存阶段不结算。
6. 离线平衡：先核对现有平衡工具入口，按获准范围扩展，新增 ability-sim，断言四点：在现在和未来两时代主动提交伤害型能力意图，断言零伤害命令、零相关状态变更；任何组合都不跳过前置事件；同一 commandId 重放 N 次投影哈希不变；乘法叠加不超过 cap。
7. 验收：听木铃反复开关零写账、零推进随机游标，补种点单点选择不超过 70%；灯芯光径归因正确率 ≥50%；本地睡眠与重复进出不改变光径。列样本、选择分布、正确归因人数与分母；5 人时 ≥50% 至少为 3/5。现有 Adventure 战斗回归测试零变化。
合入前必须有两个不同模型分别跑提示词 R，并由我做最终裁决。
```

**G 收口**：在隔离候选上做一轮新玩家试玩。通过后由所有者另批正式开关、版本和发布；目标为 v6.0.0。复用第 1 步的发布验收清单，不重做 PR #52，不自动打标。

---

## 四、风险与护栏速查

| 扩展 / 方向 | 最可能偏离内核的方式 | 护栏 |
|---|---|---|
| 机制武器 | 强度曲线把进度拉回“击败敌人” | 解锁来源为遗迹知识；C2 lint；伤害型动词在现在/未来使用率为 0 |
| 狼 | 做成纯敌人、击杀得资源 | C7 要求 ecologyRole；无攻击输入；不作掉落来源 |
| 溯源图谱 | 变成解说词，直接给出“正确答案” | 只记录亲眼所见的证据；允许错过；C4 文案扫描 |
| 古树 / 灯塔 | 隐性“修复值”变成道德计分条 | 只表现物理状态；C1 字段黑名单 |
| 未来退化 | 惩罚性恐吓（压迫音效、即死、警告弹窗） | C6 lint；音景“稀疏”而非“威胁”；不用大面积红色 |
| 美术 / 色调 | 色调变成奖惩信号 | 色调只随世界状态；不叠加评分 UI |
| 音效 / 动效 | 胜利号角绑定击杀；修复配“正确”提示音 | C8；中性确认，恢复与退化同一套反馈 |
| 存量内容（v2.3） | 现有动物敌人、Boss 结局、击杀解锁与宪章冲突，宪章沦为空文 | C1 审计逐条批注；例外带到期阶段并进 lint 白名单 |
| 叙事（v2.3） | 灾难成因写成“人类作恶遭报应”，整体变成说教 | N0 多因成因、不设单一反派；R 第 10 项 |
| 未来（v2.3） | 只有动物，被读成“人类消失后自然才恢复” | C9 人类痕迹；F2/F3 各有共处痕迹 |
| 流程（v2.3） | 门禁和关口过重，功能长期不落地或事后改口径 | 停止条件、在制品上限 2、F0-min、判定规则预先签署 |

---

## 五、参考来源（节选）

### v2.3 审查所据

- 本地仓库：`AGENTS.md`、`docs/LORE_AND_HEROES.md`、`docs/BESTIARY_AND_NOTES_DRAFT.md`、`src/frontend/dist/assets/`（构建产物中的 `ash_wolf` 刷怪与 Forest Edge 夜间狼字段）。
- [Pages 工作流 #57（run 49757648538）](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49757648538)：主线 12 片共 1,221 项通过、2 个视觉用例、总耗时 2h27m。
- [Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172)：长上下文中部的信息更易被忽略，支持精简提示词。
- [Outer Wilds Steam 讨论](https://steamcommunity.com/app/753640/discussions/0/2518023667592665824/?l=french)：学到新知识时有“Ship Log Updated”提示，支持中性确认。
- [The Escapist: Terra Nil](https://www.escapistmagazine.com/terra-nil-hopeful-climate-fiction-dark-side-technocracy/)：对“人类从未进入等式”的批评，支持 C9。

### 校订所据：仓库与开源实现

- **E0**：[PR #53](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/53) 与 [PR #52](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/52) 用于区分提交祖先与内容快照；[部署路径限制](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/.github/workflows/deploy-pages.yml#L32-L41)、[发布条件](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/.github/workflows/deploy-pages.yml#L143-L190)、[Pages 输出](https://github.com/actions/deploy-pages#outputs-)用于确定发布验收方法。
- **C0、R**：[GitHub Spec Kit 宪章模板](https://github.com/github/spec-kit/blob/main/templates/commands/constitution.md) 用于版本和原则的一致性核对；[仓库截图审批](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/.github/workflows/approve-visual-snapshots.yml#L10-L40) 是视觉差异的实际审批入口。
- **E1、L2**：[OpenRA 的非模拟回调检查](https://github.com/OpenRA/OpenRA/blob/b70cab2b43d831039b21528ac88f46180ae02b88/OpenRA.Game/Sync.cs#L183-L203) 启发隔离回调前后的状态对照；[Playwright 分组代码](https://github.com/microsoft/playwright/blob/v1.58.2/packages/playwright/src/runner/testGroups.ts#L121-L157) 说明原生分片按测试组与数量分配，并非按历史秒数。
- **F0、F1**：[四组鹿形态对照](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/tests/forestFutureDeer.test.ts#L15-L51) 与 [未来观察适配器](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/src/frontend/src/adapters/futureAdapter.ts#L32-L69) 用于划分修渠、采伐与观察证据。
- **G1**：[B41 装饰鸟](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/084628dd6e927f241a2e2157b9e56022439c034c) 与 [Forest Edge 地图](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a6d6e66c31346970a10d2fc9ef6a361741aa1509/src/frontend/src/features/forestEdge/view/ForestMap.tsx#L14-L44) 用于区分可玩形态与美术装饰。

### v2.2 保留的设计线索

下列资料含社区示例、百科及二手报道，未逐一复核；用于比较方法，不作为本仓已实现、性能达标或素材授权的证明。

- 设计支柱：[How Santa Monica Studio Nailed Exploration in God of War](https://blog.playstation.com/2018/12/05/how-santa-monica-studios-nailed-exploration-in-god-of-war)
- 环境叙事：[What Happened Here? Environmental Storytelling – GDC Vault](https://gdcvault.com/play/1012696/What-Happened-Here-Environmental)
- 宪章做法：[github-speckit-constitution-examples](https://github.com/kamransethi/github-speckit-constitution-examples)、[spec-kit Discussion #2476](https://github.com/github/spec-kit/discussions/2476)
- AGENTS.md：[agents.md](https://agents.md/)
- 并行 worktree：[Claude Code: worktrees](https://claude-code.mintlify.app/docs/en/worktrees)
- 特性开关：[Martin Fowler: Feature Flag](https://martinfowler.com/bliki/FeatureFlag.html)
- 内容数据化：[Cataclysm-DDA 新内容指南](https://github.com/CleverRaven/Cataclysm-DDA/wiki/Guide-to-adding-new-content-to-CDDA-for-first-time-contributors)
- merge queue：[GitHub Docs: Managing a merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/using-a-merge-queue)
- 分片：[Playwright Sharding](https://playwright.dev/docs/test-sharding)
- 截图阈值：[Argos: Playwright screenshot threshold](https://argos-ci.com/blog/playwright-screenshot-threshold)
- 试玩样本量：[NN/g: How Many Test Users](https://www.nngroup.com/articles/how-many-test-users/)、[RITE Method](https://www.jpattonassociates.com/wp-content/uploads/2015/04/rite_method.pdf)、[Games User Research Playtest Kit](https://gamesuserresearch.com/playtest-kit/)
- 飞船日志：[New Horizons – Ship Log](https://nh.outerwildsmods.com/guides/ship-log/)
- 校验库体积：[Zod vs Valibot](https://js2ts.com/zod-vs-valibot)、[elkjs #6](https://github.com/kieler/elkjs/issues/6)
- 多时代地标：[Chrono Wiki – Fiona's Forest](https://www.chronowiki.org/wiki/Fiona's_Forest)、[Zelda Dungeon Wiki – Scent Seedling](https://zeldadungeon.net/wiki/Scent_Seedling)
- 事件溯源：[emmett](https://github.com/event-driven-io/emmett)
- 跨世界差分：[Wikipedia: A Link to the Past](https://en.wikipedia.org/wiki/The_Legend_of_Zelda:_A_Link_to_the_Past)
- 调色板 / LUT：[palette_swap_tool](https://github.com/jasdvine/palette_swap_tool)、[LutLight2D](https://github.com/NullTale/LutLight2D)、[Phaser FX.ColorMatrix](https://phaser.io/oss/docs/api-documentation/3.90.0/class/fx-colormatrix)、[Phaser LightPipeline](https://docs.phaser.io/api-documentation/3.90.0/class/renderer-webgl-pipelines-lightpipeline)
- 程序化音频：[ZzFX](https://github.com/KilledByAPixel/ZzFX)、[ZzFXM](https://github.com/keithclark/ZzFXM)、[Chrome Autoplay policy](https://developer.chrome.com/blog/autoplay)
- 减少动态：[MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
- 狼的感知：[WolfQuest Help](https://wolfquest.org/Help.txt)、[Zelda Wiki – Sense](https://zeldawiki.wiki/w/index.php?title=Sense)
- 鸟群与碰撞：[Boids – Reynolds](https://red3d.com/cwr/boids/)、[Phaser Arcade Physics](https://www.phaser.io/oss/docs/phaser/concepts/physics/arcade)
- 固定步长：[Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/)
- 机制武器：[Ask the Developer Vol. 9 Ch.4（TotK）](https://www.nintendo.com/au/news-and-articles/ask-the-developer-vol-9-the-legend-of-zelda-tears-of-the-kingdom-chapter-4/)、[RPS: Hades Aspects](https://www.rockpapershotgun.com/hades-weapon-aspects-werent-originally-going-to-be-in-the-game)、[Noita Wiki: Wand Mechanics](https://noita.fandom.com/wiki/Guide_To_Wand_Mechanics)
- 能力系统：[Unreal: Using Gameplay Abilities](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-gameplay-abilities-in-unreal-engine)、[Unreal: Gameplay Tags](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-gameplay-tags-in-unreal-engine)
