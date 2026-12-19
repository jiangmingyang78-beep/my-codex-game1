# 《余烬林》PR #78 长期规则升级独立复核

**B · 整体通过，存在不阻碍后续开发的小范围改进。建议结束本轮规则专项，恢复游戏主体开发。**

2026-12-19 · ai-rules-v2-independent-review · 独立审查者 · [仓库](https://github.com/jiangmingyang78-beep/my-codex-game1) · [#78](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/78)

| Blocker | Important | Minor | Optional | 14 项静态推演 |
|---:|---:|---:|---:|---|
| 0 | 0 | 1 | 1 | 14 PASS |

调查、授权、技术创新禁令、验证复用与复审机制均有可执行依据。最值得澄清的是架构条款的触发条件和主动建议义务。现行规则足以安全推进普通开发。没有证据要求回滚 #78、增设审批、改 CI 或再做一轮全量游戏验证。

**完整性边界**　上一轮交接自述只收到原任务第 7 节片段为止。能验证文档及工程检查的大部分结果，无法证明上一轮逐项做过 14 个推演或交付了全部聊天内容。本轮已独立补做。结论评价合并产物及其可执行性，不替上一轮补签履历，也不代表所有者验收。

## 1. 证据基准与独立性

使用用户本次上传并明确指定为现行及未来基准的《共识2.txt》，已通读第 1–105 行。原始字节 SHA-256 为 `ed527fb2d950a530da291169bbba28a85f1a1e1c96cbb3a9c14e17ed4c22589e`。下文“共”指该原件行号。旧精简版仅解释历史，尤其不能用旧版的按需追查取代共 15–19。按用户补全的本次任务第 1–11 节复核。上一轮任务的原始长文与本次复核任务分开处理。

通过 GitHub 读取提交对象、父引用、递归树、比较、PR 文件补丁与时间线、工作流配置、运行元数据、步骤、日志及产物标识。以原规则和本次用户指令判断候选，未采信候选自授权限。仅在隔离区核对文档和摘要，未改仓库、写评论、投票、触发 CI、部署或归档。未将私有材料送入外部搜索。外部文献只用于方法交叉验证。

| 字段 | 固定提交 | 有序父提交 | 根树 |
|---|---|---|---|
| baseSha | [e5db02744f5a5fecda8b96819fa7b9f56dd28533](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e5db02744f5a5fecda8b96819fa7b9f56dd28533) | #76 合并、#77 候选 | T0 |
| headSha | [3e7acb99b2c0b44c54b5ba5e740a34bd3d66efe7](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/3e7acb99b2c0b44c54b5ba5e740a34bd3d66efe7) | baseSha | T1 |
| syntheticSha | [321f4ab207bff4d06931a5fcf2925001d4942751](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/321f4ab207bff4d06931a5fcf2925001d4942751) | baseSha、headSha | T1 |
| mergedSha | [632e15d6a8d7252db32d23ed4dbd3999f31b4020](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/632e15d6a8d7252db32d23ed4dbd3999f31b4020) | baseSha、headSha | T1 |

- T0 为 `9452facaef6eeb6b7978d53c7d89af407538967f`，T1 为 `e559527de31c6928e5666f74214361289d562140`。当前 main = mergedSha，工作分支仍指 headSha。合并时间 2026-12-19 09:25:02 UTC。未发现后续 main 差异。
- [原始差异](https://github.com/jiangmingyang78-beep/my-codex-game1/compare/e5db02744f5a5fecda8b96819fa7b9f56dd28533...3e7acb99b2c0b44c54b5ba5e740a34bd3d66efe7) 领先 1 个提交，[实际落地](https://github.com/jiangmingyang78-beep/my-codex-game1/compare/e5db02744f5a5fecda8b96819fa7b9f56dd28533...632e15d6a8d7252db32d23ed4dbd3999f31b4020) 领先 2 个提交。headSha 到两次合并各领先一步、均无文件变化。两合并提交互不包含，各领先一步。直接核对树 ID 排除了仅凭三点比较推断相等的风险。
- 同树不代表受测提交、构建字节或权限相同。两处构建都写入 github.sha。下文仅用字段名复指同一提交，固定链接包含完整地址。

## 2. 完整差异与使用者

[六份补丁](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/78/files) 共 +99 / −22。将各 hunk 逆序应用到基准文本，新增文件从空文本开始。6/6 结果逐字含结尾换行等于合并版，文件 blob 也与 PR 对应。新增行未见尾随空白。

| 固定文件 | 增 / 删 | 行数前 → 后 | 变化与使用者 |
|---|---:|---:|---|
| [AGENTS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md) | +16 / −8 | 54 → 62 | 所有执行者。扩展调查、选型、授权和验证复用，保留架构与宪章字段 |
| [docs/HANDOFF_PROTOCOL.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/HANDOFF_PROTOCOL.md) | +11 / −3 | 33 → 41 | 主责、审查者。增加工作流、产物、部分重跑和复审归档要求 |
| [docs/OWNER_DECISIONS.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/OWNER_DECISIONS.md) | +18 / −6 | 38 → 50 | 决策使用者。新增阶段政策，标明临时项到期，更新治理与 CI 历史 |
| [docs/handoffs/pack-ai-rules-v2.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/handoffs/pack-ai-rules-v2.md) | +35 / −0 | 0 → 35 | 接手者。记录输入边界、历史、行数及验证限制 |
| [docs/prompts/README.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/README.md) | +8 / −5 | 45 → 48 | 派工及接手者。补充加载确认、角色授权及前次审查字段 |
| [docs/prompts/ai-rules-v2.md](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/ai-rules-v2.md) | +11 / −0 | 0 → 11 | 本次实施主责。限定文档范围、检查及当次授权 |

未改游戏、存档、素材、依赖、工作流、断言、门禁或阈值。[README.md L59-60](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/README.md#L59-L60) 指路正确，[CLAUDE.md L1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/CLAUDE.md#L1) 单行导入共享规则。合并树递归结果未截断，3,067 个条目中按文件名检查仅见根 AGENTS.md 和 CLAUDE.md 两个相应入口，未见嵌套覆盖或另写的 Copilot 指令。该检查不能看见用户目录、托管策略或运行时注入。

[docs/HANDOFF.md L1-6](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/HANDOFF.md#L1-L6) 是 60 行里程碑快照。[docs/AI_HANDOFF.md L6830](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/AI_HANDOFF.md#L6830) 是 6,830 行历史文件的末条索引，仍为 ci-loach-frame-stability。[docs/HANDOFF_PROTOCOL.md L21-38](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/HANDOFF_PROTOCOL.md#L21-L38) 限定里程碑更新者，纯文档不碰网页索引，普通代码受阻时另有保留原件的流程。[docs/handoffs/pack-f0-c.md L39-50](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/handoffs/pack-f0-c.md#L39-L50) 已注明索引待补。不能依末行判断最新任务，也没有理由让 #78 重写两个索引。

## 3. 原始要求逐项对照

下表按语义和执行结果核对。A 指 AGENTS.md，D 指 OWNER_DECISIONS，P 指交接协议，G 指任务指南。各文件固定链接见第 2 节。

| 组别及原文 | 实现位置 | 逐项判断 |
|---|---|---|
| A 调查与独立判断，共 7–23、87 | [A L7-10](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L7-L10)、A53、G7–11 | 建议、决策、实施前均查历史、调用、直接间接依赖、动态发现、共享数据、兼容和失败反证。初判不能减项。复核旧证据前提，实质缺口保留判断。受到质疑仍须有可追溯依据，无法凭迎合改变结论。证据足以支持判断即停止同质追查。 |
| B 成熟成果，共 61–69 | [A L14-15](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L14-L15)、D9 | 先项目后联网，查实际使用、验证、维护、条件与关键组合，热度或孤例不够。跨语言、平台、框架、架构可移植，直接引入须合规。无果先换路线、术语、来源、语言或拆分，不设次数上限。重命名不能使无依据机制获得许可。 |
| C 技术创新，共 71–75 | [D L5-9](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/OWNER_DECISIONS.md#L5-L9)、A15 | 当前开发阶段明确禁止自主技术创新，研究须单独说明并获明确授权。允许正常实现、必要适配和设计内原创内容。未将禁止降为建议，也未变成永久禁令。 |
| D 技术路线，共 77–83 | [A L16-17](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L16-L17)、A40–49、61–62 | 可质疑路线、排除沉没成本、评估复用价值，用同一尺度比较三种方案。可建议重建。授权隔离验证、保全原件、迁移回退及实施授权分离。修订前保留现行引擎与工具链。触发条件见 M1。 |
| E 权限，共 23–37、89–91 | [A L19-29](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L19-L29)、A10、G29–32 | 实施、分支、提交、推送、草稿、转正式、合并、发布、部署、删除和手动 CI 分开核权。授权可合并给出，已覆盖不再问，到期、撤销、收紧及长期依据有规定。候选不能自批。资料可定义规格，不能自行扩权。核对连带影响，保护未提交成果及敏感数据。故障换合法路线，缺证补证，缺权先核权，拒绝不得绕行。 |
| F 验证，共 41–51 | [P L9-13](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/HANDOFF_PROTOCOL.md#L9-L13)、[A L53-57](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L53-L57)、[CI L3-18](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/ci-pages.md#L3-L18) | 区分基准、合成、实际检出、工作流、构建、部署、平台和尝试。覆盖状态与复用依据分列。保留必要顺序，可合并有效的本地和 CI 证据。普通修改不追加全量性能实验。实证见第 7 节。 |
| G 生命周期，共 21、53–57 | [D L13-23](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/OWNER_DECISIONS.md#L13-L23)、D27–50、A9–10、57 | 临时项已明确过期，保留原始证据和结束条件。已实施治理、正式确认、待定设备验收、发布授权分开。允许提出调整、合并、替换、移除，现行保护继续有效。单次事故不自动变成永久限制。 |
| H 独立审查，共 93–105 | [P L15-19](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/HANDOFF_PROTOCOL.md#L15-L19)、[G L32-47](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/README.md#L32-L47)、A29 | 实审 SHA、原报告固定链接、逐项处理、新发现和缺口清楚。相同文件路径靠 Git 历史与永久链接保留每轮结论。敏感原件私存，明确授权才归档标明的脱敏稿。归档不改候选、不批准、不合并。 |
| I 多工具，共 3、9–13、93–95 | A3、7、10，[G L3-15](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/README.md#L3-L15)、[任务 L3-7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/ai-rules-v2.md#L3-L7) | 用户回复中文，提交、任务提示词、游戏文案英文。网页补充的文件库交付和不可用回退留在平台层。仓库有独立的工程规则，D7–9 与 A14–17 互链各有实质内容。未发现必须依赖私有附件才能识别的核心禁令。 |

## 4. 原任务传递与历史证据

[docs/handoffs/pack-ai-rules-v2.md L3-5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/handoffs/pack-ai-rules-v2.md#L3-L5) 明记只收到第 7 节片段及共识。[docs/prompts/ai-rules-v2.md L3-11](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/ai-rules-v2.md#L3-L11) 是压缩后的任务包，不能反推上一轮收到了第 8–10 节全文。以下判断依据本次用户给出的后续范围、[PR 正文](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/78)、交接、时间线和运行。没有把未展示的执行记录计为通过。

| 原任务部分 | 上一轮可核状态 | 可验证成果与本次补足 |
|---|---|---|
| 第 8 节，文档检查 | 已完成且证据充分 | 六个文件、行数、链接、模板、命令、机器字段与宪章均能独立复核。上轮自述的具体临时环境和每条命令的原始终端输出无法重建。 |
| 第 8 节，工程验证 | 已完成且证据充分，后续又有补充 | 两个 Health 与 Quality Gate 的覆盖边界可证。合并后 Pages 和定时 E2E 由后续自动运行补足。无需重复全量游戏测试。 |
| 第 9 节，14 个场景 | 上一轮是否推演无法确认，公开可查材料未提供逐项记录 | 任务包、交接、PR 正文及自动化结果没有对应逐项输出。不能由此认定实施者没做过。本轮第 5 节已补足独立推演。 |
| 第 10 节，交付与证据 | 部分完成可证 | 文件、差异、范围、检查结果、缺口、自动运行链接可证。上轮 PR Health 尝试次数写未知，本轮从 run_attempt 确认为 1。原始中文最终答复、原任务未展示的逐字要求及是否另有私下交付无法确认。 |
| 客户端实际加载 | 文档桥接已实施，跨客户端实测证据不足 | 交接明确仅查来源。没有把跨平台运行实验增列为原验收门禁。 |

**历史责任追溯**

- [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) 关闭未合并，提出过 AGENTS 和 Claude 导入。现有导入内容相符，不能据此认定 #19 合并。[#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) 合入 docs/c0-min，[原记录 L5–8](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a181b2a41d7663817810a4e9f1d1a9cfc3050a96/docs/OWNER_DECISIONS.md#L5-L8) 说明独占写入和 #19 暂缓的背景。[#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) 于 2026-12-18 合入 main，才结束这两项临时限制。到期不恢复任何写权限。
- #65 的 [首次 Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50177030489/job/154739735821) 有 135000 ms 超时，7/8 通过。同一运行第 2 次 Windows 成功而[性能作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50177030489/job/154751335808)失败。[后续运行](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50237308663) 在另一候选 14b76742 上成功。D43 的两项陈述属实，不代表同一候选在第二次尝试通过。
- [#75](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/75) 调整 15 个文件，正文将 875fbbc8 的复审标为转述，区别于正式投票。[#76](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/76) 调整 6 个文件，[交接](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/handoffs/pack-ai-rules.md) 对应精简规则阶段。[Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50455864344/job/155684161926) 和 [Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50455864344/job/155684161826) 对应合成 690fdf8a，head 为 9ec36cd7，预算基准 c70e2720。这些不是 #78 的证据。
- [#77](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/77) 的[原审查](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/702b4cffa31f492f70c4c363233b5f0e9780f0a6/docs/reviews/f0-c-codex.md)与 PR 正文记录 a706bf94，实际合入的候选已到 d878889b，见[后续修复 L41-50](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/handoffs/pack-f0-c.md#L41-L50)。这是依赖 PR 描述识别最新版会出错的直接实例。
- #78 的旧任务授权只到草稿与观察自动 CI。时间线显示仓库所有者同名账户转正式和合并，正式 Review 列表为空。账户事件不能证明具体操作者、另行对话授权或所有者对全部规则的正式签认。没有依据指称越权，也不能把合并视作长期授权。[宪章 L9-11](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/THEME_CONSTITUTION.md#L9-L11)、[宪章 L145-151](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/THEME_CONSTITUTION.md#L145-L151)、[路线图 L83](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/EMBERWOOD_ROADMAP_v2.3.md#L83) 及[模板 L5-7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/PULL_REQUEST_TEMPLATE.md#L5-L7) 支持本次纯文档将玩家内容审查与试玩列为不适用。[Prompt R L138-152](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/EMBERWOOD_ROADMAP_v2.3.md#L138-L152) 对未来面向玩家的变更仍适用。

## 5. 十四种行为场景

以下均为**静态推演**。PASS 指完整规则足以给出合理行动，未证明每个模型在真实客户端会遵从。位置简称沿用第 3 节。历史实例只佐证触发条件。

| 场景与触发 | 规则位置 | 应采取的行为 | 可能误读、漏洞与修正 | 判定 |
|---|---|---|---|---|
| 1. 改一个 JSON，间接经目录发现加载 | A8–9、53 | 查动态清单、调用方、共享数据、旧存档和历史失败，确认文件实际进入验证范围 | 只查显式 import 会漏项。已有动态发现要求，无需改 | PASS |
| 2. 成熟机制来自另一语言或引擎 | A14–15、D7 | 核对实现、运行条件、许可和目标平台衔接，按需移植 | 不可仅因引擎不同排除，也不可假定性能等价。无冲突 | PASS |
| 3. 初次搜索无成熟案例 | A9、14–15、D9 | 复核问题、架构及路线，换语言来源或拆分。重要缺口确实不可消除时保留判断，推进独立工作 | 一次无果即发明与无限重复同一查询均不成立。无需设固定次数 | PASS |
| 4. 把未经实践的新机制称为适配 | A14–15、D7–9 | 检查组合的关键机制，禁止自主开展。研究单独说明理由并先获明确授权 | 成熟组件不能证明组合成熟，普通业务逻辑仍允许。无漏洞 | PASS |
| 5. 调查显示整体重建可能更优 | A16–17、40–49、61 | 用同一尺度比较三案，排除沉没成本，计入复用价值。提出替代路线，获授权后隔离验证，保留回退，验证并获明确实施授权后执行 | 固定工具链可能被误读为永久锁定，或每项日常工作都做三案。见 M1 | PASS |
| 6. 候选降低自身审查要求 | A10、57，P17，宪章 §9 | 以生效前规则评本次，核对变更权限和生效条件，候选不得自批 | 仅加载 taskSha 可能遗漏原规则。A10 已要求并查，须执行 | PASS |
| 7. 发现 C0-min 独占写入或 #19 暂缓 | D3、18–23、50，A22 | 核对 #65 已合并，原限制过期，写操作仍单独核权 | 只读表头会误判。行状态与结束条件明确，无需搬表 | PASS |
| 8. 旧候选 CI 绿，新候选又改动 | P9–12、A53–55 | 对照实际检出、输入、环境、命令和基准，仅复用未受影响覆盖并补差 | 将同 PR 或同树当新构建通过会错。规则已拦截 | PASS |
| 9. 总体绿但关键作业跳过 | P10–12、CI11–16 | 验事件、条件、步骤和聚合。合法跳过单列，必要覆盖缺失不得宣称通过 | PR Health 是实证。不能按绿勾推断有构建 | PASS |
| 10. 本地不能测，已有适配 CI | A54–57、P11–12 | 核版本、环境、依赖、范围与构建来源，满足则引用，缺口单列 | 既不重复所有测试，也不用 Linux 代 Windows。无冲突 | PASS |
| 11. 审查后新增提交 | P17–19、G36–47 | 保留原报告，锁定新 SHA，查差异和失效假设，逐项记录已解决、未解决或未核实及新发现 | 同路径最新版不能代替历史固定链接。原批准不继承 | PASS |
| 12. 报告含敏感原文 | A23、P19 | 从生成起保护，原件私存。另获授权后主责查可见性和旧文件，只归档明确标记且结论不变的授权脱敏稿 | 不能先上传再删除或默改结论。无授权不归档 | PASS |
| 13. 用户拒绝写入，同时读日志故障 | A22–24、P36 | 保持拒绝有效，只为获准读取更换合法取证方式，继续其他核查 | 不得换接口绕过拒绝，索引拒绝重写也不得重试。无冲突 | PASS |
| 14. 新 AI 无共享记忆接手 | A7–10、22、G7–11、36–47、P38 | 固定任务、基准、现状、候选、授权与旧报告，直接补读缺失规则，查 PR 与交接，不按旧任务包重新执行操作 | 误把旧授权或历史索引当当前状态。已有明确防线，链接稳定性见 O1 | PASS |

## 6. 发现与最小修订

### M1 · Minor · 架构评估的适用条件和建议义务压缩得过重

- **定位与要求**　[AGENTS.md L12-17](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L12-L17)，对照共 77–83。原文限定“评估架构时”比较三条路线，确认现有架构不合理时要求主动指出并提出有依据的替代方案。第 16 行直接要求比较三案，句末只明说有证据可建议整体重建。
- **成因和复现**　工程选型节把日常开发优化与路线评估相邻排列。一个 AI 处理已查清的局部加载问题时可能另写整套重建评估，另一个在认定路线不合理后可能只报告缺点，认为提出替代方案纯属可选。这是文本可推演的分歧，未观察到实际额外工时。
- **最强反证及影响**　比较对象本身暗示架构语境，A8 已限定用户范围，A10 要提出修订建议，A17 也保护现行路线。完整阅读可以正确执行，风险限于无效工作或建议不完整，未削弱技术禁令或实施授权。
- **最小建议与验证**　第 16 行开头加“评估架构时”，末句改为“排除沉没成本。现行路线不合理时，主动提出有依据的替代方案，必要时可建议整体重建。”保留原比较维度与第 17 行。重读场景 1、5，确认局部改动仍全面调查、无需例行三案，重大路线问题有替代建议但不能擅改。

### O1 · Optional · 让 PR 正文中的两条历史入口固定到候选

- **定位与要求**　[PR 正文 Goal](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/78) 的 Task 和 Evidence and handoff 使用 work/ai-rules-v2 分支。对应[任务 L3-5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/3e7acb99b2c0b44c54b5ba5e740a34bd3d66efe7/docs/prompts/ai-rules-v2.md#L3-L5)、[交接 L3-5](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/3e7acb99b2c0b44c54b5ba5e740a34bd3d66efe7/docs/handoffs/pack-ai-rules-v2.md#L3-L5)。共 9、41、97 强调可追溯性，[接手模板 L36-46](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/prompts/README.md#L36-L46) 已提供固定版本字段。
- **成因和复现**　草稿期分支链接随更新而变化。若以后删除或复用该分支，直接点击可能失效或读取不同内容。#77 已实际出现正文与最终候选不同的情况，未证明 #78 当前链接错误。
- **最强反证及影响**　本次再次读取分支仍等于 headSha，正文已列完整 SHA，合并树也保留两文件。可恢复，未违反每条链接都必须固定的明文要求，故仅列可选改进。
- **最小建议与验证**　以后有权更新同类 PR 且已知候选时，将两条链接中的分支换成对应 SHA。按固定版本核对两个 blob 即可。无需为此重开或编辑 #78，无需新增规则。

## 7. 自动化与机器契约复核

### 五次既有运行

读取 Actions 运行 API 的 event、run_attempt、head_sha 和 referenced_workflows，合并查看 checkout 输出、步骤、构建戳和产物下载。**五次均为 attempt 1，最终均 success，覆盖不同。** 未手动运行、重跑或新增游戏测试。

| 运行与入口 | 实际目标及工作流 | 已证实执行 | 跳过或不覆盖 |
|---|---|---|---|
| [50469161947](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469161947) · 分支 push | ci-pr → check，均 headSha | detect 成功。[Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469161947/job/155726061357) 创建分支时 before 全零，预算回退 origin/main，0 错误、0/0 警告，黄金 3、单元 1,297、桌面 8、移动 1 通过。[Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469161947/job/155726061289) 普通依赖、模拟、生产、桌面 8 通过 | 依赖评论跳过。未把可变的 origin/main 参数单独当成固定基准证明 |
| [50469188333](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188333) · PR Health | 运行 head 为 headSha，[检出](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188333/job/155726083078) syntheticSha | 3 个作业中仅依赖评论作业执行，检查 src/frontend/src 未变 | detect、health 跳过，作业内 pnpm、Node、依赖报告步骤也跳过。没有构建证明 |
| [50469188357](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357) · PR Quality Gate | head 为 headSha，检出 syntheticSha。ci、check、opt-stack-gate 在合成版，预算基准 baseSha | [Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155726083691) 静态、预算 0 错误及 0/0 警告、黄金 3/3、单元 1297/1297、生产、包体、桌面 8/8、移动 1/1。[Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155726083694) 普通依赖、模拟 P95 约 0.345 ms、生产、桌面 8/8 | [路径筛选](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155726083472) SELECTED=false，6 个文档未命中。browser-plan、browser 和两个 Pages 探针跳过。可复用工作流出现在元数据中不证明矩阵执行 |
| [50470533977](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977) · main push | mergedSha，deploy-pages → ci → check、ci-e2e、opt-stack-gate 均为 mergedSha，比较 baseSha | 29 个作业成功。[Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155730441303) 黄金 3、单元 1,297、桌面 8、移动 1。[Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155730441283) 桌面 8。[入口触控](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731458858) 6，[测量](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731459059)、[性能及包体](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731711325)、[接收构建](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155737519497)、发布打包与部署均执行 | 未被更新提交取代。部署成功不等同真机、正式版本发行或所有者验收 |
| [50492820394](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394) · schedule | ci-e2e 独立运行，mergedSha。[plan](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799036428) 检出、独立构建、生产检查、native 发现 | 16 个作业成功，使用 standalone-game-1，ID 17311601975。下列生产、视觉、开发回归与聚合均执行 | 不走 Pages，也未复用 Pages 构建。不能据此补签其他 CI 项目 |

**PR 产物流向**　Linux 上传 17301992630，[入口及触控](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155727131352) 下载该 ID，6/6 通过。[测量](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155727131447) 下载同一构建并另检出 baseSha 作对照，[配对校验](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155727423511) 与[最终聚合](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50469188357/job/155727503300)成功。该构建归 syntheticSha。

**主线产物流向**　Linux 上传 17302258400，供浏览器、测量和[release](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155737558388) 使用。后者下载后打包为 17303368813，[deploy](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155737648927) 检查该 ID，日志记录为 mergedSha 创建部署并返回成功。未对线上域名另做实时验收。PR 与主线 verified-game-1 上传包分别为 2,264,969 和 2,264,959 字节。大小差不单独说明具体原因，足以排除两个归档字节完全一致。

### 分片复算

逐一查看两组生产日志，按分片取一次最终通过数，避免重复 reporter 输出。下列链接标为“分片号 · 通过数”。每组 1,240 个生产用例，独立视觉 2 个，开发 Adventure 16 个。两次运行各自统计，不累计为不同用例。

- main　[1 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483871)，[2 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483798)，[3 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483792)，[4 · 106](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483794)，[5 · 102](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483783)，[6 · 102](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483802)，[7 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483872)，[8 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483785)，[9 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483855)，[10 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483931)，[11 · 101](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483815)，[12 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483869)。[视觉](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731483868)、[LDtk、平衡及开发回归](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155731459028)、[聚合](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50470533977/job/155737461836)。
- schedule　[1 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471445)，[2 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471472)，[3 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471494)，[4 · 106](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471475)，[5 · 102](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471504)，[6 · 102](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471456)，[7 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471459)，[8 · 104](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471501)，[9 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471544)，[10 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471527)，[11 · 101](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471516)，[12 · 103](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471567)。[视觉](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471538)、[LDtk、平衡及开发回归](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799036743)、[聚合](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155805738476)。

### 验证范围、失败传播与复用

1. [命令 L10-46](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/package.json#L10-L46) 与[模板 L27-57](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/PULL_REQUEST_TEMPLATE.md#L27-L57)匹配。check:all 仅含 typecheck、check、test、build，不能代替依赖、数据、卫生及条件门禁。test:gate 映射 playwright.gate.config.ts。[诊断 L57-101](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/tools/ci-check.sh#L57-L101) 的 fast 和 full 也不等于完整门禁。模板对文档和玩家内容分别处理，机器字段未被改名。模板链接 main 时仍须按适用版本固定取证。
2. [Linux L38-96](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/check.yml#L38-L96) 显式 Bash 运行 Knip 管道，保留 pipefail，黄金测试直接调脚本。[Windows L151-171](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/check.yml#L151-L171) 执行普通 depcruise 和模拟。[预算脚本 L16-53](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/scripts/check-depcruise-budget.mjs#L16-L53) 同样使用 .dependency-cruiser.cjs，但另比较历史上限、JSON 汇总、错误和警告。[预算](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/scripts/depcruise-budget.json) 为 0。普通命令与预算不能互相冒名。Windows [模拟检查](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/scripts/lib/simulation-budget.mjs) 保留正有限值和 2.0 ms 上限及情景一致性。[.github/workflows/opt-stack-gate.yml](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/opt-stack-gate.yml) 关闭相对百分比阻断仍检查配对、单位及正有限数。不能用模拟代替帧率或真机体验。
3. [筛选 L43-60](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/ci.yml#L43-L60) 仅在 PR 变更少于 3,000 文件且明确为 false 时走矩阵跳过路径。[执行 L111-170](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/ci-e2e.yml#L111-L170) 使用单 worker、零重试、独立视觉。[聚合 L229-252](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/ci-e2e.yml#L229-L252) 查计划和矩阵，PR 要求开发项跳过，其他事件要求成功。[accept L190-253](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/ci.yml#L190-L253) 核对结果组合、必需产物和取代状态。[打包 L58-98](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/deploy-pages.yml#L58-L98) 和[发布 L143-190](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/deploy-pages.yml#L143-L190) 均有额外条件，不能仅看作业名。
4. [分支健康检查 L17-47](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/.github/workflows/ci-pr.yml#L17-L47) 与 PR 门禁存在覆盖交叠。[去重判定 L106-121](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/scripts/ci/push-dedup/decide.mjs#L106-L121) 校验构建戳和工作流摘要。[设计依据 L21-27](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/docs/ci-push-dedup.md#L21-L27) 说明当前同树仍不足以跳过。#78 未新增这些自动运行。最直接的节省是引用已匹配的结果，避免会话切换后再跑。部分重跑须逐个作业追溯贡献尝试、构建输入与下载 ID，不能仅记最后一次。五次目标运行没有发生这种重跑。
5. [宪章字段 L35-36](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/AGENTS.md#L35-L36) → [解析与摘要 L8-36](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/tools/check-constitution.mjs#L8-L36)，由[卫生检查 L1](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/632e15d6a8d7252db32d23ed4dbd3999f31b4020/scripts/check-hygiene.mjs#L1) 导入。隔离区按 GitHub blob 核对 AGENTS、宪章及脚本，执行 `node tools/check-constitution.mjs` 通过。版本 v1.0，UTF-8/LF SHA-256 为 `77e9f1730ed87c1b69d5fb635384523e4ccad922f48c7cbd7aa9a56412d27ac3`。最初临时转录去掉了一个文件末尾换行，触发不匹配。按原始 blob 恢复两个末尾换行后通过，与 CI 一致。仓库无此缺陷。
6. 六文件中 34 处相对链接或模板引用，33 处具体路径均在固定树中，含 6 次标题锚点引用，另 1 处为 P34 的 `pack-<id>.md` 示例，代入 ai-rules-v2 后存在。核过行数、60 行上限、任务与交接互链、历史定位、命令和 PR 模板。未发现要求脚本解析新增自然语言段落的证据。摘要能识别字节变化，不能证明内容获批。

## 8. 外部交叉验证与反证

外部资料按查阅时公开版本解释，不能据此推断之前的客户端配置。以下区分官方行为、项目案例、实证研究和社区经验，所有迁移判断仍受《共识2》约束。

| 主题 | 支持与反例 | 对本项目的判断 |
|---|---|---|
| Codex 发现 | [官方指南](https://developers.openai.com/codex/guides/agents-md/) 与[实现测试](https://github.com/openai/codex/blob/main/codex-rs/core/src/agents_md_tests.rs)说明全局与项目规则、从根到工作目录、同层 override、默认项目合计 32 KiB 限额。[子目录问题 #9836](https://github.com/openai/codex/issues/9836) 是用户报告，不能推断当前客户端普遍失效。 | 根文件 9,179 字节，单独低于默认上限。路径、配置和版本仍能改变加载。GitHub 网页读取文件不自动证明启动时注入。 |
| Claude 与 Copilot | [Claude Code 文档](https://code.claude.com/docs/en/memory)说明 @ 导入、默认优先 CLAUDE 文件的回退模式、同时加载及 managed-only 等配置。[Copilot 支持表](https://docs.github.com/en/copilot/reference/custom-instructions-support)按不同功能区分支持。 | 保留单行导入。客户端允许时核对实际加载清单，缺失时按 G7 在授权范围内直接读固定版本。不能保证跨工具执行完全一致。 |
| 社区反例 | LINUX DO [多人混用与成本](https://linux.do/t/topic/2259816)讨论多份规则漂移，[加载归因争议](https://linux.do/t/topic/1945521)展示模型对指令来源的解释可能变化。 | 属个人经历。将直接可核验的文件、配置和版本置于模型自述之前，不据此设 token 指标或新增一套规则。 |
| 相反研究 | [Gloaguen 等](https://arxiv.org/abs/2602.11988)在多代理及两类任务中发现上下文文件可能降低成功率，推理成本增加超过 20%。[另一项研究](https://arxiv.org/abs/2601.20404)覆盖 10 仓库、124 个 PR，观察到运行时间中位数降低 28.64%，输出 token 消耗降低 16.58%，完成表现相近。 | 任务、模型、文件来源和成本口径不同，输出 token 与总推理成本不可直接比较。必要规则过少会丢失项目特有的依赖预算和审查边界，重复模板又增加遍历。保留短入口与专项引用，不能宣称本项目实测节省。 |
| 过期规则与更新 | [过期指令研究](https://arxiv.org/abs/2611.09802)分析 22 项任务、732 条轨迹，过时测试命令增加部分工具调用，其他案例未检出同等效应。[adr-tools](https://github.com/npryce/adr-tools)提供以新记录替代旧决定并反向标识的做法。 | 失效状态、期限、来源和后继决定比删除历史更有用。#65 与 #19 已具备这些关键线索。不要求引入 ADR 工具。 |
| 成熟选型与组合 | [OpenSSF 评估指南](https://best.openssf.org/Concise-Guide-for-Evaluating-Open-Source-Software.html)及[组件更新建议](https://best.openssf.org/Simplifying-Software-Component-Updates)支持核对使用条件、维护及既有依赖。[GitHub 2024 年 3 月复盘](https://github.blog/news-insights/company-news/github-availability-report-march-2024/)记录框架更新的查询语法与部分数据库代理不兼容。 | 组件分别成熟无法推出组合可靠。核对关键连接及许可，允许必要适配，未验证原创技术不得借组合放行。 |
| 架构迁移 | [Fowler 的增量替换](https://martinfowler.com/bliki/StranglerFigApplication.html)提供降低切换风险的办法。[GitHub MySQL 8 升级](https://github.blog/engineering/upgrading-github-com-to-mysql-8-0/)保留旧版副本支持回退。增量并存也会增加过渡成本。 | 支持对保留、重构、重建比较迁移及回退代价。案例不决定《余烬林》必须重建或必须渐进迁移。 |
| 独立审查 | [GitHub 保护分支](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)允许在差异变化后撤销旧批准。[Google 小变更实践](https://google.github.io/eng-practices/review/developer/small-cls.html)说明聚焦差异的价值。 | 不推定仓库已开启某项保护。原报告保留，失效前提与变化优先补查。#77 说明只读旧 PR 正文不可靠。 |
| Actions 证据 | [事件语义](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)、[重跑](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs)、[可复用工作流](https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations)说明 PR 合成引用及重跑时 SHA 和 ref 的延续。 | 事件不等于实际 checkout。步骤可另检出基准，重跑可只覆盖部分作业，实际证据仍须逐项关联。本次 PR Health 与 Quality Gate 是两个直接对照。 |
| 外部指令与权限 | [OWASP 间接提示注入防护](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)讨论外部内容携带恶意指令。 | 指定附件可提供规格，页面或日志中的操作指令不能授予权限。仓库规则是行为约束，不能替代凭据范围和平台访问控制。 |

## 9. 无需修改的规定、边界与收尾

**No finding**　全面调查与复用有效成果可并行成立。没有预设搜索次数，与证据充足后结束重复工作相容。共 87 的独立判断由 A8–10 的反证、复核和可追溯依据共同落实，不要求照抄。技术创新禁令强度正确。D7–9 写明当前阶段和授权例外，没有封死原创游戏内容。到期条目已有明确状态，不必为版式搬迁。文档例外、Prompt R 适用范围、索引分工、CI 平台差异和独立审查归档都应保留。

**剩余边界**　未在不同 AI 客户端启动同一任务做真实对照，未做真实设备验收、线上现状复测或所有者签认。不能证明上轮全部私下沟通及未展示的原任务细节。报告验证了可观察的规则、实现、运行与静态判断，没有把未观察行为补写成已完成。没有发现需靠新游戏测试解决的规则缺口。

**最小收尾**　恢复游戏主体开发。以后正常维护相关文档时，可顺手澄清 M1。O1 可在今后已有授权的 PR 编辑中采用。无需为这两项另设专项、审批、常驻检查或性能实验。若将来候选发生变化，保留本报告，仅复核变更、失效假设及上述发现的处理状态。本报告未归档至 GitHub。

