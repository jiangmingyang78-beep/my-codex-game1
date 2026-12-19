# 《余烬林》F0-C · PR #77 独立审查报告

**修改后复审**

当前候选尚未满足 F0-C 全部验收要求。适用的 GitHub Actions 检查通过，构建期接入正确，F0-B 验证链得到保留。静态推演发现部分已支持的结构化表达能够绕过内核检查，部分合法内容也会被错误拦截。可交所有者审阅，暂不建议合并。

## 一、版本、权限与独立性

[PR #77](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/77) · work/f0-c → main · 审查时 Open / Draft，mergeable=true。[固定差异](https://github.com/jiangmingyang78-beep/my-codex-game1/compare/c5a2858e...a706bf94) · [候选提交](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a706bf94) · [合成提交](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/f29573e1)

| 标识 | Git 对象 |
|---|---|
| baseSha / Base | `c5a2858e931ce91b5466e7a32f64a62467a017c8` |
| headSha / Head | `a706bf949c866f368a486b40bad2dc12819c4005` |
| testedSha / Tested | `f29573e1e22c776ca735a5b1382634a02481d57e` |
| Head 与 Tested 共用的 tree | `7818e9911b8b342eb6ce1e063bb2a1985be6828a` |

GitHub Git Data API 确认 Head 父提交为 Base，Tested 父提交依次为 Base、Head。审查开始及交付前 main、PR 状态和版本一致。本报告只针对上述 Head。

审查者 Codex 未参与本候选实施，无法确认与实施方使用不同模型。依据 [AGENTS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/AGENTS.md#L20-L29) 和 [宪章 §0、§9](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L7-L12)，本次仅涉及工程校验、测试和交接，无玩家侧变更，未执行玩家内容 Prompt R，未代替所有者批准。

本归档沿用原审查结果。原审查只读 GitHub，未执行项目代码。下文“日志已证”指已有 Actions 日志，“静态可证”指固定源码可直接推导，“待补证”指缺运行或领域证据，“契约未定义”指尚无批准语法。新增反例均为静态推演。

## 二、契约与完整差异

依据 [路线图 F0 第 2–4 项](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/EMBERWOOD_ROADMAP_v2.3.md#L289-L291)、[宪章 C1–C9](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L48-L115)、[§8–9](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L136-L151)、[所有者 D1–D7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/OWNER_DECISIONS.md#L19-L27)、[存量审计](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/audits/CONSTITUTION_LEGACY_AUDIT.md#L1-L5)、[F0-B 交接](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/handoffs/pack-f0-b.md#L11-L20)及 [F0-C 任务](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/prompts/f0-c.md#L3-L12)。

C1 限制累计评价性计分。C2 要求每条完成路径强制包含正向理解或修复。C3 保持历史和事件契约。C4 仅提醒新增或变化的玩家评价性文案。C5 沿用时代、问题和回响校验。C6 禁止退化即死或强制失败。C7 要求动物定义声明角色、未来形态无攻击及伤害输出。C8 保留人工与玩法判断。C9 按路线图要求拦截未来记录缺少人类痕迹。修渠与采伐必须隔离回响。仅正式批准的有期限存量例外可获豁免。

| 文件 | 新增 | 删除 |
|---|---:|---:|
| [docs/handoffs/pack-f0-c.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/handoffs/pack-f0-c.md) | 39 | 0 |
| [docs/prompts/f0-c.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/prompts/f0-c.md) | 12 | 0 |
| [scripts/lib/content-policy.mjs](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs) | 232 | 0 |
| [scripts/lib/nested-content.mjs](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/nested-content.mjs) | 10 | 3 |
| [scripts/lib/previous-content.mjs](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/previous-content.mjs) | 36 | 0 |
| [scripts/validate-data.mjs](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/validate-data.mjs) | 2 | 1 |
| [tests/contentPolicy.test.js](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js) | 132 | 0 |
| [tests/nestedContent.test.js](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/nestedContent.test.js) | 1 | 1 |
| **8 个文件** | **464** | **5** |

未发现游戏运行时代码、生产内容、玩家文案、事件、存档、工作流、预算或截图基线变更。没有将任意自造 DSL 或未知别名视为已批准语法。

## 三、发现分级与验收

| 级别 | 编号 | 结论 |
|---|---|---|
| Blocker | B1、B2 | C2 可选修复绕过必选要求，真实修渠事件嵌套后丢失回响归属 |
| Important | I1、I2 | C1 布局误报及多段写入目标漏报 |
| Important | I3、I4、I5 | C6 否定及分支作用域风险，C7 引用误判，普通 ID 推断因果 |
| Minor | M1、M2、M3 | C4 提醒噪声，未来例外核验不足，部分测试可能错误命中 |
| No finding | F0-B、门禁、C9、当前空名单 | 通过。C3、C5、C8 既有边界未改变 |

C1、C2、回响隔离未通过。C4 部分满足。C6、C7 存在作用域和误报风险。阻断项针对校验器验收，四个生产目录尚未接入，无证据表明已造成线上故障。

## 四、统一反例基础

默认文件为 `traceGraph/deep/example.json`，以下片段分别覆盖基础记录中的同名字段。

```json
{"id":"case-a","era":"present","eraQuestion":"Which path remains?","crossEraEcho":"canal"}
```

未来用例改用 `"era":"future"` 并补 `"humanTrace":"A maintained path beside the canal"`。以上满足 F0-B 开放领域结构和真实回响键约束。下述漏报指未生成预期错误，误报会使对应域 FAIL，除 C4 提醒外会导致 CLI 失败。

## 五、Blocker

### B1 · C2 可选对象式修复被当成必选

[宪章 C2](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L59-L65) · [交接 L16](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/handoffs/pack-f0-c.md#L15-L18) · [谓词 L51–72](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L51-L72) · [目标识别](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L167-L171) · [完成入口](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L201-L202) · [现有测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L41-L59)

```json
{"completion":{"all":["kill",{"repair":{"id":"bridge","optional":true}}]}}
```

**静态可证。** 仅击杀就能完成，应拒绝。completion 调用 requiresWitness，合取数组用 some。kill 不能证明修复，但 repair 的对象分支在 L65–67 接受非空 id，未检查内部 optional。外层获得 true，后续遍历也未重新判定强制性，漏报 C2。

最强反证是已有测试拒绝 `{"kind":"understand","optional":true}`。标签式走 L56–59，不能覆盖对象键式。建议两种写法共享正向强制性检查。回归要求 kill 加必选 repair{id} 通过，改为 optional:true、required:false、enabled:false、标签式可选或明确否定时拒绝。补嵌套否定及冲突标签等价性检查。

### B2 · 嵌套真实修渠事件丢失回响归属

[真实事件](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/src/frontend/src/timeline/types.ts#L50-L62) · [投影](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/src/frontend/src/timeline/projections/visualEchoes.ts#L13-L27) · [登记](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L134-L144) · [因果提取](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L184-L190) · [递归](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L209-L223)

```json
{"crossEraEcho":"grove","trigger":{"event":"present.landmark_built_or_repaired","landmark":"canal"}}
```

**静态可证。** 修渠使用采伐键应拒绝。L185 读取 trigger.event，L188 却从外层读取 landmark 或 target。外层没有 repair，回响未登记。进入 trigger 后能够识别 repair，但其自身没有回响，子因果不会返回父节点。grove 又是真实目标，F0-B 不会报告悬空。

另一个文件写入 `{"event":"present.fell","crossEraEcho":"grove"}` 也可能通过，交换顺序无效。已有跨文件测试能拒绝顶层 repairCanal 与 present.fell 共用 canal，只证明成功提取因果后的冲突登记有效。

建议事件名和地标从同一描述对象读取，统一 event、trigger.event、when.event 的处理，在关联记录内登记，避免合并整个文件的独立事件。回归覆盖顶层及嵌套修渠加 canal 通过，trigger/when 修渠加 grove、跨文件共用 grove、反向顺序及列表含两个键均失败，独立采伐加 grove 通过。

## 六、Important

### I1 · C1 布局 alignment 误报

[宪章 C1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L52-L57) · [词表](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L14-L18) · [字段判断](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L191-L200)

`{"layout":{"alignment":"center"}}` 应通过。静态可证，moral(key) 直接匹配 alignment，产生 C1，域及 CLI 失败。现有数值 alignment:0 反例不能证明布局居中也属于计分。建议按数值、计分定义或写入语境区分多义字段。回归允许布局及 notes，拒绝计分语境的 alignment:0 和 counter.id 为 alignment。

### I2 · C1 多段语义写入漏检

[规范化](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L2-L20) · [语义写入](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L194-L200)

`{"action":"increment","field":"player.stats.karma.points"}` 应拒绝。静态可证，完整值变为 playerstatskarmapoints，叶节点为 points，二者均未命中，中间 karma 未单独分析。现有 KARMA.points 和 player.stats.moralityScore 测试无法覆盖组合形式。

仅在明确的语义写入目标内分析完整路径段与计分属性。回归拒绝上述路径及 player.stats.virtue.level、player.stats.moralityScore，允许 player.stats.basin.points、missing、single。任意多层 alias 绑定仍属契约未定义。

### I3 · C6 否定与互斥分支作用域

[宪章 C6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L88-L93) · [hasDecline](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L103-L113) · [上下文](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L181-L183) · [递归](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L204-L223)

未来记录分别加入以下片段。

```json
{"rules":[{"when":{"op":"not","children":[{"state":"degraded"}]},"then":"forcedFail"}]}
```

```json
{"when":"degraded","then":"thinCanopy","else":{"instantDeath":true}}
```

静态可证，hasDecline 处理 negated、value:false、equals:false，但 op:not 仍下探 children 并把正向退化传给 then。第二例把退化上下文传给 else。应区分正向退化和互斥条件。此处仅判断 C6 归因，未认可其他强制失败设计。else 语法未正式定义，不单独阻断。

现有独立规则数组中的退化薄林与战斗即死可同时通过，说明问题集中于同一规则内部。建议统一已支持否定语义，隔离条件与正向效果，回归正向、否定、false、互斥分支及独立战斗。

### I4 · C7 普通动物引用被当作定义

[宪章 C7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/THEME_CONSTITUTION.md#L96-L101) · [词表](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L82-L87) · [动物识别](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L172-L177)

`{"observation":{"species":"deer"}}` 若仅为观察引用，应允许。静态可证，species 命中已知动物，导致 observation.ecologyRole 报 C7。交接 L17 确认识别 species 是实现选择，宪章要求的是动物定义声明角色。应区分定义容器、类型、forms 语境与普通观察引用。回归覆盖 animal、animals 缺角色拒绝，普通引用允许，未来主动攻击拒绝，过去战斗允许。

### I5 · 普通 ID 被推断为因果

[交接 L18](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/handoffs/pack-f0-c.md#L15-L20) · [原因集合](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L184-L190) · [回响登记](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L209-L217)

`{"id":"logging","crossEraEcho":"canal"}` 无行为声明时应允许。静态可证，value.id 被加入候选因果，logging 命中 felling，canal 被判为其他原因保留键。F0-B 使用 ID 标识记录，交接以 action/event 描述原因。建议与 B2 一并限定因果来源，只有具体领域正式规定 ID 即行为时才单独映射。回归区分普通 logging ID 和显式采伐使用 canal。

## 七、C2 真值复核

[条件树实现](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L49-L72) 的合取需要一个强制见证，析取要求每个分支都有见证。下表按完成条件语境推演，[原测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L41-L59) 对其中若干组合有日志支持。

| 条件 | 预期 | 当前 |
|---|---|---|
| kill | FAIL | FAIL |
| all(kill,repair) | PASS | PASS |
| any(kill,repair) | FAIL | FAIL |
| all(kill,any(repair,understand)) | PASS | PASS |
| any(all(kill,repair),kill) | FAIL | FAIL |
| any(repair,understand) | PASS | PASS |
| all(kill,not(repair)) | FAIL | FAIL |
| all(kill,optionalTaggedRepair) | FAIL | FAIL |
| all(kill,optionalObjectRepair) | FAIL | **PASS** |
| all(kill,any()) | FAIL | FAIL |
| kill(target="repair") | FAIL | FAIL |
| 普通 combat.conditions | PASS | PASS |

部分带 value:0 的标签可能因只检查严格 false 而被判正向。repair >= 0、负阈值、lessThan、冲突 op/type、自定义观察谓词及未定义的解锁组合，仍需正式条件语法。建议使用有限支持列表，避免本次开发通用求解器。

## 八、C6、C7、C9 与回响专项

- [C6 测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L61-L71) 覆盖 onDegraded.instantDeath、when 中退化加 effects、trigger.state 加 then、状态对象及动作列表，均拒绝致命退化。forcedFail:false、只改变林冠和独立战斗允许。否定与分支风险见 I3。
- [C7 测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L73-L81) 覆盖空白角色、集合中的 wolf、未来 bird 攻击输入、forms 嵌套 skills.damage、未来 wolf 缺角色、canAttack:false、damage:0 及过去战斗。数字角色和空白列表静态可证拒绝。TODO、unknown 仍是非空字符串，无批准占位词典。通用 damage 字段可能混淆主动伤害与未来被追逐时的受伤，需结合正式字段再判定。
- [C9 声明](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L172-L179) 与 [测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L83-L88) 支持字符串或全员非空字符串列表。未来缺失、false、0、空白、空数组、含空白成员均拒绝。顶层数组各记录与显式嵌套 future 分别检查，普通继承子对象无需重复 humanTrace。结构声明不能证明玩家实际可观察到人类痕迹。
- [投影键](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/src/frontend/src/timeline/projections/visualEchoes.ts#L8-L27) 仅 canal、grove。F0-B 拒绝未知键，F0-C 拒绝已识别的采伐用 canal 或修渠用 grove。register 跨文件登记未发现明显顺序依赖，B2、I5 发生于因果识别阶段。

## 九、C4 与 Git 比较基线

[previous-content.mjs](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/previous-content.mjs#L6-L36) 延迟读取旧内容。[Linux 工作流](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/.github/workflows/check.yml#L28-L46) 使用完整历史，并运行 pnpm validate:data。

| 场景 | 行为与证据 |
|---|---|
| PR、push | PR base 优先，push 用 before。选择逻辑有单测 |
| merge_group | 使用 base_sha，静态可证 |
| 首次全零 SHA | 无旧记录，静态可证 |
| 无事件文件 | 本地 HEAD，静态可证 |
| 无效 SHA | 选择函数抛错，外层读取捕获。部分已测 |
| 浅历史、Git 不可读、旧 JSON 损坏 | 比较不可用提醒并返回 undefined，可能多报，不因 C4 使构建失败 |

四根无生产记录，Actions 未充分证明真实 git show 逐文件比较。C4 诊断只输出相对路径和固定说明，比较失败输出异常名称，不附原文或 Git 原始日志。F0-B 普通解析异常仍沿用既有处理，未据此推断所有异常均已脱敏。

### M1 · 无 ID 重排及开发者嵌套备注

[列表比较](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L146-L165) · [文案上下文](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L218-L230) · [C4 测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L90-L105)

原文不变和同 ID 重排不提醒，新增 ID 或变更评价文案需提醒。已覆盖 description、dialogue.text、普通 notes 与 Clockwise 词界。en、zh、zhcn、zhhans 语言对象可继承文案上下文。

静态可证，原 dialogue 为 `[{"text":"Good job"}]`，前插 `{"text":"The gate opened."}` 后，旧文本按位置可能被当成新增。跨文件移动也可能多报。`{"notes":{"text":"Good job"}}` 会重新激活 copy，开发者备注产生额外提醒。建议隔离明确的开发者元数据，记录无 ID 的局限，后续按迁移需求决定跨文件跟踪。回归核对提醒数量、路径与域 PASS，保留 ID 可选。

## 十、存量例外

[审计 L5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/audits/CONSTITUTION_LEGACY_AUDIT.md#L5) 未批准 C 类例外，空注册表正确。[测试](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L107-L132) 确认 `{"legacy":true,"exception":true,"karma":0}` 仍被拒绝。

### M2 · 正式例外核验能力有限

[注册表与到期检查](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L115-L130) 拒绝缺少 auditId、rule、expiresAt 及已到达阶段的条目。静态可证，`{"auditId":"nonexistent","rule":"C999","expiresAt":"F0-CC"}` 会通过非空及 reachedStages 检查。未知阶段、审计身份、规则有效性、里程碑同步及指定文件或记录范围尚未核实。没有实际按范围豁免的路径，当前无正式例外漏放。首个例外获批前再补身份、规则、阶段、到期和范围回归。

## 十一、门禁传播与 F0-B 兼容性

[package.json](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/package.json#L18-L28) → [validate-data](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/validate-data.mjs#L43-L57) → [checkedTables 与 validateContent](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/nested-content.mjs#L119-L149) → [lintContent](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/content-policy.mjs#L227-L232)。解析一次，先完成结构校验和索引，仅 schema PASS 文件参与策略检查。policy errors 转 DataIssue，warnings 单独输出，再合并重复和悬空引用并计算域状态。有错误时抛 DataValidationError，[CLI 设置退出码 1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/validate-data.mjs#L88-L95)。C4 提醒不改变域状态。

基础记录增加 karma:1，解析及文件 schema 仍 PASS，策略 C1 失败，域 FAIL，CLI 失败。调用方应检查最终 errors 和域状态。

[发现及解析](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/nested-content.mjs#L14-L47)、[元数据与索引](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/scripts/lib/nested-content.mjs#L52-L125) 保留四根递归、稳定相对路径、缺席 NOT_INTEGRATED、空目录和损坏 JSON 拒绝、漏表及漏校验检查、解析复用、域内重复 ID 拒绝、跨域同名允许、前向引用和悬空目标处理。顶层与辅助表语义保留。[F0-B 夹具](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/nestedContent.test.js#L21-L24) 只增加 humanTrace 为 A maintained path，原断言未削弱。

## 十二、测试可信度

### M3 · 规则前缀断言可能掩盖误命中

[rejects / accepts](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L14-L27) 检查域 FAIL 及至少一个同前缀错误，或仅检查 errors 为空。复杂树中无关的 C2 错误可能掩盖真正漏掉的击杀路径。accepts 不证明无 C4 噪声。关键新增回归应核对规则、目标节点或准确相对路径、域状态、合法近邻和 C4 数量。

[跨文件用例](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/contentPolicy.test.js#L107-L123) 使用临时目录和 checkedTables，验证解析、冲突双方路径、合法键和自报例外。没有启动完整 CLI 失败子进程。成功路径有 Actions，失败退出码由源码支持。后续可按需补隔离进程级验证。

[测试入口](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/tests/run-unit-tests.mjs#L7-L22) 全量递归发现新测试。选择性执行强制加入 F0-B nestedContent，显式请求 F0-C 时两者都跑。当前没有要求每次过滤都强制运行 F0-C 全集。

## 十三、GitHub Actions 独立核验

三次运行均为 attempt 1 成功。已核对 checkout 日志或构建来源，相同用例跨运行不累加。以下均为原审查证据。

| 工作流 | 检出 | 结果 |
|---|---|---|
| [Push Health](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459433497) | Head | [Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459433497/job/155695383842) 单测 1290/1290、Golden 3/3、桌面 8/8、移动 1/1。[Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459433497/job/155695383865) 模拟 Tick P95 0.2163 ms、桌面 8/8。detect 成功，依赖评论跳过 |
| [PR Health](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455716) | Tested | 仅 [依赖报告](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455716/job/155695416661) 成功，detect、health 跳过 |
| [Quality Gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741) | Tested | 7 成功、4 条件跳过，详见下表 |

| Quality Gate 作业 | 实际覆盖 |
|---|---|
| [Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741/job/155695417745) | 类型、Biome、数据、hygiene、依赖预算、Knip 报告、Golden 3/3、单测 1290/1290、构建和包体、桌面 8/8、移动 1/1 通过 |
| [Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741/job/155695417734) | 模拟 Tick P95 0.2695 ms，桌面 8/8 |
| [入口触摸](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741/job/155696365421) | 6/6，使用上述 Linux 上传的 verified-game-1，Artifact ID 17298551162 |
| [性能及包体](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741/job/155696636121) | 成功 |
| [最终验收](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50459455741/job/155696689231) | 成功，REQUIRED=false、BROWSER=skipped |

Linux 日志 #275–282 依次通过 C1 字段、C2 条件树、C6 退化、C7 动物、C9 痕迹、C4 增量文案、跨文件回响、例外到期。#724–727 通过 F0-B 发现、缺席与遗漏、深层故障、重复及悬空目标。

真实数据通过 29 个核心表、survival-balance.json 和 27 个语义辅助 JSON，另统计 138 个辅助 JSON。目录清单与日志均确认 abilities、forms、landmarks、traceGraph 四根 NOT_INTEGRATED。规则主要由夹具验证。

before-verify、before-matrix、browser-plan、browser 跳过。没有完整生产 Chromium E2E、截图矩阵或真机验收证据。[实施方交接](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/handoffs/pack-f0-c.md#L34-L39) 的 Linux Node 24 隔离测试 12/12、Git 文案对照及宪章摘要检查未独立复现，不计为另一轮 Actions。

## 十四、漏报、误报与绕过对照

| 规则 | 合法近邻与反例 | 证据 |
|---|---|---|
| C1 | basin、missing、single、普通 karma ID 允许，直接 karma、virtue 计数器拒绝 | 日志已证 |
| C1 | 布局 alignment 误报，多段 karma.points 漏报 | 静态可证 |
| C1 | 任意多层 alias 绑定 | 契约未定义 |
| C2 | 普通战斗允许，仅击杀完成和含击杀捷径的析取拒绝 | 日志已证 |
| C2 | 必选与可选对象式修复均放行 | 静态可证 |
| C2 | 自定义负比较符 | 契约未定义 |
| C6 | 独立战斗允许，退化强制失败拒绝 | 日志已证 |
| C6 | 部分否定条件被当成正向 | 静态可证 |
| C7 | 无角色定义、未来主动攻击拒绝，禁用攻击和零伤害允许 | 日志已证 |
| C7 | 普通物种引用可能误报 | 静态可证 |
| C7 | 未来被追逐的具体受伤结算 | 契约未定义 |
| C9 | 非空痕迹列表允许，空白及错误类型拒绝 | 日志已证 |
| Echo | 顶层采伐加 grove 允许，与修渠共用 canal 拒绝 | 日志已证 |
| Echo | 嵌套修渠加 grove 漏报，普通 logging ID 误报 | 静态可证 |
| C4 | 同 ID 重排不提醒，新增评价文案提醒 | 日志已证 |
| C4 | 无 ID 移动、嵌套开发者备注可能额外提醒 | 静态可证 |
| 例外 | 自报 legacy 无效 | 日志已证 |
| 例外 | 拼错阶段和伪造身份可能通过元数据检查 | 静态可证 |

## 十五、交接与 Web 索引

[交接协议](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a706bf94/docs/HANDOFF_PROTOCOL.md#L22-L28) 允许完整重写被阻止时保留原索引。work/f0-c、Draft、英文任务、39 行交接、原始基线和锁定接口已具备。原交接 reviewer pending，PR 和交接均标记 Web index pending。交接缺直接 PR #77 链接，历史重写阻止记录未独立核实。后续修复时可补交叉链接，无需单独重传索引。

## 十六、合并前处理清单

1. P0 修复 B1、B2。确保可选修复不能使击杀过关，真实嵌套修渠与采伐不能共用回响。
2. P1 修复 I1–I5。区分计分与布局、覆盖多段写入，限定退化语境，区分动物定义与引用，移除普通 ID 的因果误判。
3. P1 增加精确诊断及合法近邻测试，按变更同步交接。主要修改范围为 content-policy.mjs 和 contentPolicy.test.js。
4. 新 Head 应核对增量、相关回归、实际 CLI 与自动 Actions，本报告不能证明新版本通过。

未来正式接入时再明确条件比较语法、伤害方向、文案迁移、正式例外生命周期，并人工验证生态角色、人类痕迹和时代问题。无需重复调查 F0-A、重写 F0-B 与交叉引用图、预建通用豁免系统、修改工作流或预算、重复同版本完整性能试验、强制所有选择性运行加入 F0-C 或扩大至 F1。

## 十七、最终裁决

**修改后复审。** 真实门禁已接通，但完成条件强制性、真实事件与回响关联、结构化字段的计分及定义语境仍有缺陷。1290 项单测通过不能证明这些反例均已覆盖。

可交所有者审阅及实施方定向修复。原审查未修改 GitHub、未触发或重跑 CI。归档只保存既有报告，不代表批准、合并、部署或所有者验收。最终裁决归所有者。
