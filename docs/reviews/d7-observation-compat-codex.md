# 《余烬林》PR #79 独立技术审查

**d7-observation-compat-review · 2026-12-19 · 首轮独立审查**  
[仓库](https://github.com/jiangmingyang78-beep/my-codex-game1) · [PR #79](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/79) · [完整差异](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/79/files) · 审查角色为独立技术审查者。本文仅交付给所有者。

## 1. 执行摘要

|对象|结论|决定性证据|
|---|---|---|
|PR #79|**小范围修改后合并**。当前保持 Draft，建议补齐旧写入器语义和一项输出断言，再核对变化及适用自动检查。|四测真实执行，能抓住历史回填、跨旅行继承和重复追加。旧版正常操作与新版近岸操作可留下完全相同的观察事件。交接未说清这一最重要的兼容边界。|
|D7|**推荐 A+B，保留 v6，暂不新增事件类型或字段。** 由所有者另行裁决。|保留原事件和结算，读取时核验旅行、时间及来源。只能确认某趟旅行记录了水渠观察命令，以及当时世界可推导的状态。无法据此确认到岸、亲见水流或看见鹿径。|
|F1|**可以部分推进**。可并行整理证据矩阵、规则及无写入测试设计。正式实施前先关闭 F0-min 契约和错父口径缺口。|首批八节点不具备八项直接证据。完整“已亲见”目标若不可降级，需另审采集契约。|

**最重要的反例来自正常旧代码。** 在 #70 前，玩家在起点打开观察叠层即可提交水渠命令。如今相同起点不会提交。把出发身份固定后，旧版远处与新版近岸两条路径生成的命令深相等，追加后的事件数组 JSON 完全相同。两者均可符合 valley、正确旅行、规范 ID、同日和无父字段。再严格的同字段比对也无法区分这对历史。因此“身份一致”最多提高旅行归属可信度。把它直接写成“我到过东岸并看见水流”会给合法旧档补造经历。

没有发现本 PR 新引入的运行时、存档破坏或门禁降级。未发现伪造测试通过的证据。下文对图谱的限制是未来验收条件，不要求本 PR 改产品。

## 2. 固定版本、规则和完整变更

以 GitHub Git 数据、PR commits、files、compare 和运行记录交叉核对。交付前复查 main 和分支。下表定义全文版本代号，仓库源码链接锁定 H（src/frontend/src/ 下的文件在正文中使用相对路径），标明历史者除外。

|代号|提交|Git tree|关系|
|---|---|---|---|
|B 原始基准及当前 main|632e15d6a8d7252db32d23ed4dbd3999f31b4020|e559527de31c6928e5666f74214361289d562140|#78 合并结果|
|I 中间提交|99b65ff69fdd04e4832401329b0c3481eb1b64c6|926f5ebd58212e765d8dc9cfa3c6f58ea7258de2|父 B|
|H 原始及当前候选|0e239a6ec45ef669429161f535408d90ddbdda83|f21ea592f3ad7ccc9787e8c1f323210f78caad54|父 I，work/d7-observation-compat|
|M 指定及当前合成受测版本|d50f72bd280f215dedecd40934a6f36cc7aa02c2|同 H|依次以 B、H 为父|

[提交链](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/79/commits) · [B](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/632e15d6a8d7) · [I](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/99b65ff69fdd) · [H](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/0e239a6ec45e) · [M](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/d50f72bd280f)。B 是共同祖先，领先 2、落后 0。open、draft=true、merged=false、mergeable=true，GitHub 报 clean。原始与最新候选差异为零。H 和 M 的文件树一致，构建仍可能嵌入不同提交标识。没有合并到 main。

|文件|完整变化|判定|
|---|---:|---|
|[docs/AI_HANDOFF.md L6831](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/AI_HANDOFF.md#L6831)|+1|只在末尾追加日期、包名、链接|
|[docs/handoffs/pack-d7-observation-compat.md L1–52](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-d7-observation-compat.md#L1-L52)|+52|任务、证据、建议、局限和复现入口，符合 60 行上限|
|[docs/prompts/d7-observation-compat.md L1–11](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/prompts/d7-observation-compat.md#L1-L11)|+11|英文任务和锁定范围|
|[tests/canalObservationHistory.test.ts L1–124](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L1-L124)|+124|4 项单元测试|
|合计|+188 / −0|无改名、删除、运行时代码、构建配置或工作流变化|

原任务只要求兼容调查与聚焦测试，禁止改事件、运行时和迁移。按 [AGENTS.md L5–38](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/AGENTS.md#L5-L38)、[AGENTS.md L51–62](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/AGENTS.md#L51-L62)、[docs/prompts/README.md L5–38](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/prompts/README.md#L5-L38)、[docs/HANDOFF_PROTOCOL.md L3–35](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/HANDOFF_PROTOCOL.md#L3-L35)、[docs/OWNER_DECISIONS.md L25–42](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/OWNER_DECISIONS.md#L25-L42) 处理。候选不改变授权或审核标准。非玩家内容，PR 已说明主题及试玩适用性，未将 Prompt R、Android 实机、所有者验收算作已通过。[docs/HANDOFF.md L1–7](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/HANDOFF.md#L1-L7) 是历史交接。PR 正文和包中“pending”反映当时状态，以下用实际记录更新判断。未发现需继承的 #79 已归档独立报告。

## 3. 运行链及证据语义

### 3.1 写入、读取与显示

- 营地面板先要求修台，再开放过去和未来，未来入口不要求修渠。[adapters/campPanel.ts L87–128](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campPanel.ts#L87-L128)、[adapters/campActions.ts L39–83](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campActions.ts#L39-L83) 检查阶段、距离、资源、图纸、重复及失败退款。[adapters/pastAnchor.ts L15–46](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/pastAnchor.ts#L15-L46) 要求地窖、原生交互通知和距离。图纸直接证明取得 sluice，不能证明读完所有文字或看见水流。
- [adapters/transitionCoordinator.ts L180–222](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/transitionCoordinator.ts#L180-L222) 冻结来源、等待队列、持久化、准备目标、生成旅行身份并暂存。[adapters/worldSession.ts L13–53](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/worldSession.ts#L13-L53) 映射三分片，异步取营地编解码器。[adapters/worldActions.ts L5–55](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/worldActions.ts#L5-L55) 只在当前时代补营地日期，返程可取得碎片或转为玻璃，转化条件没有观察要求。旅行 ID、观察 commandId 和保存事务 txId 不能混用。
- [features/forestEdge/view/session.ts L33–75](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/view/session.ts#L33-L75) 在进入时取东岸投影，保存异步回写。[features/forestEdge/view/session.ts L162–178](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/view/session.ts#L162-L178) 近岸操作调用 [adapters/futureAdapter.ts L54–79](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/futureAdapter.ts#L54-L79)，远处可切换叠层而不记水渠。[features/forestEdge/view/DeerView.tsx L11–16](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/view/DeerView.tsx#L11-L16)、[features/forestEdge/view/DeerView.tsx L58–75](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/view/DeerView.tsx#L58-L75) 分别用本趟标志和水态展示水渠，用临时 observing 和林带开口展示路线。持久化动作、展示条件、完成渲染、玩家实际感知是四个不同命题。
- [timeline/types.ts L35–100](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/types.ts#L35-L100)、[timeline/validate.ts L77–152](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/validate.ts#L77-L152) 限定字段、表单、地区、类型和序号身份。观察允许 canal 或 grove，区域允许 valley 或 ridge，父 ID 与 timestamp 可缺。没有水值、路径、坐标、观察写入器版本或画面确认。[timeline/events.ts L88–178](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/events.ts#L88-L178) 先校验并按世界、命令、规范载荷去重，事件另核 seq 和规范 eventId。时间戳不进入等价载荷。不同载荷冲突、断序、日期倒退、未知父均报错。当前图纸和修渠的固定值另由严格分支保证，未来扩展时须重新审计 payload 比较。
- [timeline/records.ts L12–69](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/records.ts#L12-L69) 校验、深比较和复制冻结。[timeline/events.ts L20–86](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/events.ts#L20-L86) 保证日志经构造、旅行出发形态衔接，保存 Settlement 为 request 及可能的 relic。[adapters/campActions.ts L113–139](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campActions.ts#L113-L139) 只取最后结算，要求目标为现在，在前一个出发和该返程之间找 canal 观察，在返程前找营地修渠。**observation、restored 是读取计算的卡片标志**，没有作为两项见闻随 Settlement 落盘。[adapters/campPanel.ts L14–50](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campPanel.ts#L14-L50) 再组合二者选择卡片文案。旧卡片可以用对应返程前缀重算，现有面板没有任意历史卡片查询 API。
- [timeline/projections/visualEchoes.ts L12–25](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/visualEchoes.ts#L12-L25) 同时承认旧 past.repair。[timeline/projections/knowledgeGraph.ts L15–36](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/knowledgeGraph.ts#L15-L36) 把该旧动作也视为 completedBy 来源。其 available 是未完成且具备 water/seeds 的通用条件，不能用作营地修渠资格。[adapters/futureAdapter.ts L30–52](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/futureAdapter.ts#L30-L52) 以 valley 覆盖 100 起算，flowing 读整个传入日志的回响，不能只传旧日期和全量日志。[timeline/projections/futureEcology.ts L31–89](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/futureEcology.ts#L31-L89) 按日期恢复林带。[features/forestEdge/sim/deer.ts L6–38](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/sim/deer.ts#L6-L38) 的详细路线还依赖围栏等局部状态，单凭采伐事件甚至不能重建全部历史路线细节。

### 3.2 旧版交叉实验

历史路径核对 [#53 初版适配器](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/97d11cb5b130dfee4ba0d0c61c698f366c597663/src/frontend/src/adapters/futureAdapter.ts#L54-L70)、[#70 变更](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/70/files)，另取 #70 的直接父版本 P。P 的 [session](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/951957dd9a1a39fec9aa904d2db154b2a70b43d9/src/frontend/src/features/forestEdge/view/session.ts#L55-L65) 在叠层激活时保存即调用旧适配器，[切换入口](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/951957dd9a1a39fec9aa904d2db154b2a70b43d9/src/frontend/src/features/forestEdge/view/session.ts#L164-L168) 打开即提交。[旧函数](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/951957dd9a1a39fec9aa904d2db154b2a70b43d9/src/frontend/src/adapters/futureAdapter.ts#L54-L70) 根本不收玩家位置。[旧视图](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/951957dd9a1a39fec9aa904d2db154b2a70b43d9/src/frontend/src/features/forestEdge/view/DeerView.tsx#L54-L63) 可直接显示水态，也不能反推玩家是否阅读。P 与 H 的 events、validate、storage/manifest、storage/codecs、core/saveMigration 五个文件逐一相同。

实跑固定同一未来旅行。freshForest 起点 near=false，H 产 0 条，P 产 1 条。将 H 的玩家置于 eastBank 后产 1 条，与 P 深相等，两次 dispatch 的事件数组 JSON 相同。第二组在内存 v6 中修台、赴未来，用 P 的命令保存远处原始森林，H 重新打开时 near=false、canalObserved=true，返营卡为 true/false。由此可证旧事件可被当前读端接受，且**无父字段是正常情况**。这并不证明每个旧玩家都未抵岸。当前分片位置随移动覆盖，存档最后修改时间、发版时间、当前构建号和已恢复的水态也都不能可靠追认历史。

## 4. 新增测试逐段审查

下表 T 为 [tests/canalObservationHistory.test.ts L1–124](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L1-L124)。逐段覆盖全部非空行。

|T 行|实际保证|盲区、反证与价值|
|---|---|---|
|1–13|真实导入 node:test、断言、适配器、事件与投影。单世界、日 1、默认英雄。|没有多世界并发，错世界另测。|
|14–25|过去旅行、取图、回营。|跳过修台、地窖交互、原生 commandId 和自动碎片。合法最小 Journal，不是完整玩家轨迹。|
|27–32|图纸之后派发固定修渠。|未支付或接近检查，已有 [tests/presentCamp.test.ts L49–112](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/presentCamp.test.ts#L49-L112) 覆盖相邻职责。|
|34–45|真实旅行、近岸命令数量、同一批重复派发引用稳定。|每次重建森林并改位置。look=false 直接给空数组，重复空数组只测无操作。没有调用远处交互、路程和 UI 保存。未锁 zone。|
|47–56|重建事件、progress 和结构相等。|两侧来自同一实现，适于测保存往返，不足以发现两边共同错误。没有写 Manifest。|
|58–67，T1|明确锁第一次返程 ID、已观察、当时未修，后来世界通水但卡不变。|原卡由函数自身生成，有独立字面断言支撑。未直接验证卡片文案、历史坐标或每项 relic。|
|68–73，T1|后来未观察旅行不继承，唯一观察在 5。|这一步不再查询第一张卡。固定 5 对应夹具长度，不能作为通用事件槽。|
|75–87，T2|同日 5、9 两个事件，分别锁 seq、eventId、commandId；含观察的两个前缀应为 false/true。|seq 从 1 起，slice 上界恰好包含目标。前缀由测试自己切，能检验当前原语，不能证明未来图谱也会切。没有循环计算预期布尔值。|
|88–93，T2|复访已观察且已修，旧观察重投后事件和结算相等。|只核逻辑一致，未要求跨恢复对象引用相同。未证明持久化重复数组可直接读入。|
|95–104，T3|孤立观察可恢复，没回执，后来空旅行不继承，原记录保留。|“legacy”是合成命令名。它并非已确认的旧写入器输出。应与第 3.2 节真实兼容案例分列。保留读取兼容合理，不能锁成“合法目击”。|
|106–119，T4|改世界、跳号且同步改 eventId、父不存在、额外字段，分支报错符合预期。|按下标 4 找观察有 kind 保护。跳号只测一类乱序。正则依赖错误措辞，不能证明拒绝已有但语义错误的父。|
|120–124，T4|同 ID 换成合法 grove 仍因载荷冲突被拒，原始日志和正常恢复有效。|home 不是失败 restore 的输入对象，不能独立证明每个坏数组未被修改。[tests/timelineRecovery.test.ts L161–216](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/timelineRecovery.test.ts#L161-L216) 另有批处理原子性与原输入检查。|

已有 [tests/forestFutureDeer.test.ts L89–109](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/forestFutureDeer.test.ts#L89-L109) 覆盖初始远处、重复点击、返营、下一趟清空。[tests/timeline.test.ts L25–65](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/timeline.test.ts#L25-L65) 已覆盖通用重投、旧回响和孤立观察。[tests/eraCommands.test.ts L37–99](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/eraCommands.test.ts#L37-L99) 核对命令约束。新增价值集中在跨修渠的卡片、同日双前缀和观察专属冲突。T3/T4 与原测有交集，保留有价值。

### 隔离变异结果

Node 24.24.0，Linux，GitHub 固定文件临时副本。通过 Node 模块加载钩子在内存单点替换后分别启动新进程，未改被审文件。以下是实际失败项，并非全套测试的变异分数。

|单一错误替换|新增四测失败|补充判断|
|---|---|---|
|restored 从返程以前改为全历史|T1|能识别后来修渠回填|
|卡片观察改查全历史|T1、T3|能识别继承|
|观察 ID 固定为 observe:bad|T2|原命令仍会去重，靠字面身份抓住|
|写入区域改成 ridge|无|另跑鹿形态 9 项也全通过，明确漏检|
|写入父固定 e:2|无|鹿形态已有用例失败，因那条短历史尚不存在 e:2，未证明能查语义|
|删去近岸检查|无|鹿形态已有用例失败|
|在 append 中每次观察额外追加一次|T1、T2|能识别该重复写法|
|恢复时过滤掉观察|全部|能识别该丢失方式，部分由后续断序触发|
|过去返程无条件置 observation=true|无|四测未核过去卡片该项|
|canalObserved 恒真|无|已有鹿形态用例失败|
|东岸 flowing 恒真|T2|能识别错误干态，不能验证尚不存在的 F1 消费者|

**结论**　“新四测通过但行为错误”确实可构造。已在其他测试被检出的变异不重复计作套件缺陷。没有实际修改图谱或浏览器渲染进行变异。

## 5. 复现实验与存档边界

### 方法与复验入口

- **L** 为隔离实跑。Node 内置 TS 转换，临时解析 @ 别名、无扩展名导入、JSON 与 Vite DEV/PROD 常量。逐文件运行 T 4、forestFutureDeer 9、eraCommands 2、presentCamp 4、timelineStorage 5、worldHistoricalAuthorization 3、worldV6Codecs 3，合计 **30/30**。不含额外探针，不冒充 Vite 全量 CI。标准环境可用 `node tests/run-unit-tests.mjs tests/canalObservationHistory.test.ts tests/forestFutureDeer.test.ts tests/eraCommands.test.ts tests/presentCamp.test.ts tests/timelineStorage.test.ts tests/worldHistoricalAuthorization.test.ts tests/worldV6Codecs.test.ts`，按项目规则还会带上 nestedContent。
- **V** 为额外实跑。复用 [tests/worldV6Codecs.test.ts L12–74](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/worldV6Codecs.test.ts#L12-L74) 的系统、原生三个 shardCodecs、精简营地内容字典、迁移过的营地样本、createTestRun 及 freshForest。以 Map 模拟 Storage，独占锁回调立即运行。每次以新 openWorld 句柄读取 rev，转场走 write → target → confirm(true)，每次用相同输入重投检查 replayed。使用 descentFor 结算。confirm(true) 是测试信号，未渲染实际首帧。先用简化编解码器试验，再用上述原生编解码器重复。
- **J** 指直接调用 restoreJournal 的隔离探针。**M读** 指对 V 快照复制、逐项改动、使用原 key 经 pack 重算外层校验后调用 readManifest。**S** 指静态源码推演，**CI** 及 **B端** 指第 7 节托管记录。仅修改合成数据，不涉及玩家存档。

V 的同日序列如下。序号也说明为何不能把测试中 5 和 9 当成正式存档约束。

|seq|输入及结果|
|---|---|
|1–4|创建带修台命令的营地、去过去、按原生 ID 取图、返营取得碎片。创建时合并修台是存储夹具缩写。|
|5–7|赴未来、近岸观察、返营。卡片 observation/restored 为 true/false。|
|8|修渠。重新打开，旧卡仍完全相等。|
|9–10|不看即返，false/true。**碎片仍转为河玻璃**，证明变换回执不能证明目击。|
|11–13|再赴未来、观察、返营。true/true。完整日志中只有第 6 和 12 项是观察。|
|重读|分别恢复至 7、10、13 后卡片 observation 为 true、false、true。三分片可导出。另改活动槽原始字节后 load 报 damaged shard，未静默回退。|

### 四个已知疑点

|条件和操作|独立结果|契约、来源与处理|
|---|---|---|
|用 T 的 dry，把第 5 项父改为 e:2 图纸。V 改为第 6 项指 e:3 图纸|J 恢复且卡为 true，V 的 M读也通过|父在之前即符合结构。它可以表示背景知识，不能证明当前旅行。现行生产写入不填父。无证据认定历史所有父都必须直接指出发。保留，图谱不得认作旅行父。|
|T 改 commandId 为 legacy，V 为 observe:other|J、M读通过，卡仍 true|独立合法字符串未与已有命令冲突即可。两版正常写入都以出发 txId 派生。非规范来源不计入具体旅行见闻。|
|观察区改 ridge|J、M读通过，卡仍 true|通用 Zone 合法，观察写入器固定 valley。保留原区域，禁止归于东岸。不能全局禁用 ridge 或 grove。|
|空世界直接派发 legacy 观察|J 和 v6 新句柄重开均保留 1 事件、0 结算，卡 undefined。单独调用 canalObserved 此时为 true。T3 后续返程为 false。|缺少旅行不是现行通用日志拒绝条件。旧通用测试也如此构造。无证据说明正常游戏能如此产生或历史用户一定持有。保留记录，不产生旅行、到岸、具体水态或鹿迹事实。|

前三例和孤立例均是合成的可读历史。未发现正常玩家路径生成这四类异常的证据。它们不同于第 3.2 节正常旧操作。无校验重算的任意磁盘修改通常先失败。不能据此宣布线上已发生污染。直接在 restoreJournal 全面收紧会让目前可读的夹具失效，而强制父字段更会拒绝真实新旧正常观察。应保留现有硬错误，另设图谱准入检查。

### 追加反例与恢复分层

1. **J 与 M读**。同一趟观察后再插一条不同 commandId、连续 seq、更新返程序号和 cursor 的观察，二者都可读。完全相同的旧观察附加在尾部，J 规范化去重，M读因落盘数组与重建结果不一致拒绝。缺 seq、逆序、日期回退、外世界、缺失目标父、附加 flowing 均被 J 拒绝。错误 ID 不能靠排序修补。
2. **M读**。删除最后结算或替换对应旅行的事务 ID 会拒绝。仅把一条事务 digest 改成其他字符串，或交换两条旅行事务 ID 而维持集合及 rev 顺序，重封后可读。[adapters/storage/manifest.ts L102–152](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/manifest.ts#L102-L152) 检查严格递增、唯一、末 rev、回执 ID 归属和重建相等，未重演所有历史写入指纹。[adapters/storage/publication.ts L18–67](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/publication.ts#L18-L67) 和 [adapters/storage/world.ts L158–178](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/world.ts#L158-L178) 在正常发布及同事务重试另作检查。不能把事务集合视为观察来源证明。重封模拟内部不一致，非自然损坏率测量。
3. **J**。未观察就返营，再直接调用 observeCanal(home, 近岸状态)，产 1 条过期旅行命令。原因是它回找最后 present.descent。正常 UI 的会话入口提供额外约束。另在未来途中用低层接口插入 present.fell 再观察，规范观察 ID 仍可成立，覆盖投影却已改变。读层还须核对影响推断的中间事件和进入时刻。
4. **J**。用旧 past.repair(canal) 代替营地修渠，得到 flowing=true、卡片 restored=false。按当前面板条件可显示干渠（S），不是本次实机复现。另将同世界同日一条 fell(5) 的生态快照套入另一条仅观察、同长度的分支，得到 cover/traces=45/1，独立从头重放为 50/0。这里用 initialEcology，非东岸专用 100 种子。[timeline/projections/futureEcology.ts L58–68](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/futureEcology.ts#L58-L68) 只查世界与游标边界。当前 eastProjection 从头建种子，未见它这样混用缓存。
5. **恢复层级**。[game/runtime/timeline/checkpoint.ts L23–49](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/game/runtime/timeline/checkpoint.ts#L23-L49) 的 version 1 与 [timeline/descentMachine.ts L62–94](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/descentMachine.ts#L62-L94) 的 PREPARE/STAGE/COMMIT 恢复是独立检查点链。[adapters/storage/manifest.ts L32–68](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/manifest.ts#L32-L68) 的 v6 管世界清单，[adapters/storage/world.ts L55–154](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/world.ts#L55-L154) 打开活动分片并处理待定记录，[adapters/storage/world.ts L234–275](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/world.ts#L234-L275) 预览后再发布或撤销。[adapters/storage/codecs.ts L14–75](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/codecs.ts#L14-L75) 处理分片版本、迁移及导出。读取活动片成功不保证所有非活动片均完好。单片导出不包含完整历史，不能当作整世界回退包。

## 6. 24 项兼容性场景

下表 F 为 [tests/forestFutureDeer.test.ts L41–194](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/forestFutureDeer.test.ts#L41-L194)，R 为 [tests/timelineRecovery.test.ts L121–216](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/timelineRecovery.test.ts#L121-L216)。风险表示误用证据的后果，不等于已知发生概率。

|序号与场景|预期|实际及依据|风险与结论|
|---|---|---|---|
|1 未干预|无流、林带闭合|F 156–194，L/CI，游标 0，meadow|符合。基线不能当成目击干渠|
|2 仅修渠|有流、路径不变|F，游标 4，meadow|符合。水态独立|
|3 仅采伐|无流、林带开口|F，游标 1，garden|符合。不生成水证据|
|4 两者|有流且开口|F，游标 5，garden|符合。保留两条因果链|
|5 干看后修未复看|旧卡不改|T1、V 7→8，true/false|符合。全量回填有高风险|
|6 修后未看|本趟未观察|T1、V 10，false/true，仍有玻璃|符合。道具不能替代观察|
|7 修后主动复看|新观察单独记账|T2、V 12–13，true/true|命令符合，具体亲见未知|
|8 同日多旅|按身份与序号分离|T2 的 5、9 及 V 的 6、12|符合。仅按日期会混淆|
|9 多次往返重读|旧卡各自稳定|V 从 7、10、13 截断重读，见第 5 节|可重建，没有任意历史卡片 UI|
|10 完全重复|逻辑一次|T2、V，J 去重，事务重试 replayed，非规范 Manifest 拒绝|符合两种边界，存储数组不接受随意追加|
|11 同身份异载荷|拒绝|T4 换 grove，R 及 J 冲突|符合。异 ID 同趟另需核验|
|12 缺序、乱序、日期倒退|整批失败|J 删除 seq、反转、观察日升 2 后返程日 1，T4、R|符合。不排序、不丢坏尾|
|13 错世界|隔离|J、T4、R、CI 276、1259|正常路径符合。同名分叉不能仅凭 worldId 缓存|
|14 父不存在|显式引用无目标则拒绝|T4、J 的 e:99|符合。省略可选父合法|
|15 父存在但语义错|不得据此关联旅行|J/M读通过，卡 true|读取兼容，未来图谱必须另判|
|16 身份错旅|不得证明该趟|J/M读通过，卡 true|同上。字符串合法不等于归属正确|
|17 合法旧记录缺信息|读得回，不补写|P 远处与 H 近岸事件相同，V 旧命令重开|关键限制。旧记录不能认定到岸|
|18 Journal 恢复|事件、进度、结算稳定|T1–4、F、R，L/CI|符合。未证明原始文件可读|
|19 v6 Manifest 与事务|清单与结算一致|V、M读，缺结算/缺 ID 拒绝，重封摘要或交换 ID 可读|结构保证部分成立，不能证明逐笔历史来源|
|20 完整保存、分片与冷启动|重新打开有效世界，坏活动片拒绝|V 三分片原生编解码及重开，CI 1259–1273，B端三组|正常流程有证据。未在浏览器跑同一旧版反例|
|21 未来时间推进|本地昼夜不推进营地、不改观察|F 55–85、111–125，eraCommands 78 起，B端 present-camp 74–77|符合所测范围。营地跨日可恢复林带|
|22 鹿径与水态独立|修渠不改鹿径|F 字面逐格预期与黄昏实际路线、四组对照|符合。位置、围栏和叠层仍不能由水渠事件推出|
|23 当前状态改变|早期证据不可追溯改写|T1/T2、V，旧前缀 false，新前缀 true|数据符合。全量日志传旧日期仍会读最新回响|
|24 无可靠证据|保持未知|缺旅行无卡，合法旧观察仍可触发显示，未找到 projectTraceGraph|设计要求明确，尚无图谱自动验证，不能标通过|

## 7. GitHub Actions 证据账

三个指定 run 均为 **attempt 1、completed/success**，元数据 head_sha 为 H。按 checkout 和 reusable workflow 日志分别记录 testedSha。使用 [docs/ci-pages.md L3–16](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/ci-pages.md#L3-L16) 与 [docs/HANDOFF_PROTOCOL.md L7–13](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/HANDOFF_PROTOCOL.md#L7-L13) 的区分。

|运行与实际版本|核实结果|
|---|---|
|[Push Health 50512952247](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512952247)，push，H|[detect](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512952247/job/155861119277) 成功，PR 依赖作业跳过。[Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512952247/job/155861193221) 和 [Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512952247/job/155861193407) 用 H 的 check.yml，检出 H。依赖与包体比较基准 I。|
|[PR Health 50512995400](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995400)，pull_request，M|[唯一运行作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995400/job/155861216954) 检出 M，完成源码路径判断。pnpm、Node 设置及依赖报告动作本身均跳过。detect、health 跳过。此运行无单测或构建。|
|[PR Quality Gate 50512995356](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356)，pull_request，M|[changes](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155861216573) 明确 false。[Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155861216756) 和 [Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155861216764) 以 M 调用 check.yml 并检出 M。比较基准 B。7 成功、4 跳过。|

**实际发现与计数**　[package.json L18–26](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/package.json#L18-L26) 执行 node tests/run-unit-tests.mjs。[tests/run-unit-tests.mjs L7–47](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/run-unit-tests.mjs#L7-L47) 默认递归取 .test.js/ts、排序并经 Vite SSR 逐一加载。指定文件模式会规范化及去重，再加 nestedContent，见 [tests/unitSelection.test.js L5–16](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/unitSelection.test.js#L5-L16)。两份 Linux 日志的 pnpm test 下均匹配 T 的四个完整名称，TAP **ok 191、192、193、194**，分别为 T1–T4，汇总 tests/pass 均为 **1301**，fail、cancelled、skipped、todo 均为 0。不是用两个总数相减得出。两次运行不可相加成不同用例数。

**步骤及失败传播**　[.github/workflows/ci-pr.yml L17–84](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/ci-pr.yml#L17-L84)、[.github/workflows/check.yml L29–130](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/check.yml#L29-L130)、[.github/workflows/check.yml L143–184](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/check.yml#L143-L184)。Node 22 系列，Linux 日志 v22.23.5。两组 Linux 均执行冻结安装、SWC、typecheck、check、validate:data、hygiene、depcruise:budget、Knip、golden tapes、单测、build、production、bundle、Chromium 桌面 8 和移动模拟 1。Windows 两组均执行 SWC、typecheck、普通 depcruise、bench-sim --check --no-profile、build、production 和桌面 8，未作为 Linux 单测替身。Knip 管道指定 bash，预算脚本对基线放宽和错误失败退出，见 [scripts/check-depcruise-budget.mjs L18–53](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/scripts/check-depcruise-budget.mjs#L18-L53)。必查步骤未发现吞错配置。诊断脚本没有代替这些作业。

**路径与产物**　[.github/workflows/ci.yml L36–61](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/ci.yml#L36-L61) 的四文件 PR 未命中 src/frontend、tests/e2e、Playwright 配置、矩阵规划、scripts/ci、包清单/锁或 workflows。before-verify、before-matrix 为 Pages 条件跳过，browser-plan、browser 按 false 跳过，未执行 PR 分片或视觉矩阵。[.github/workflows/ci.yml L128–178](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/ci.yml#L128-L178) 仍要求共享构建。M 的 Linux 上传 verified-game-1（17320166130），[入口与触屏](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155862275356) 下载同 ID，三入口两视口共 6 项通过。[measure](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155862275405) 取同产物并检出 B 比较，产出 17319254240，[配对检查](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155862600889) 消费该 ID。[.github/workflows/opt-stack-gate.yml L91–114](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/opt-stack-gate.yml#L91-L114) 校验非空、名称、单位及正有限数，开发期相对百分比限制停用。[聚合](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50512995356/job/155862663800) 记录 REQUIRED=false、PLAN/BROWSER=skipped、VERIFY=success 和两个产物 ID，符合 [.github/workflows/ci.yml L189–253](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/.github/workflows/ci.yml#L189-L253)。未发生意外跳过或失败。不能从性能作业推断 F1 达标。

**可复用的浏览器证据**　另查到 [Full browser E2E 50492820394](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394)，schedule，attempt 1，B 的 ci-e2e.yml。[plan](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799036428) 检出 B 产 standalone-game-1（17311601975）。12 个生产分片共 1240 项，依编号通过 104、104、104、106、102、102、104、104、103、103、101、103 项，视觉 2，开发 16，[聚合成功](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155805738476)。核对下列具体日志和生产产物 ID。

- [生产 6](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471456) 第 94–97 项对应 [tests/e2e/first-cycle.smoke.spec.ts L5–155](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/e2e/first-cycle.smoke.spec.ts#L5-L155) 等，包含修渠、赴未来、观察及返程。
- [生产 8](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799471501) 第 89 项对应 [tests/e2e/present-camp.smoke.spec.ts L21–91](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/e2e/present-camp.smoke.spec.ts#L21-L91)，扣费、重载、远处叠层、到岸等黄昏不记账、主动操作及信物。
- [开发作业](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50492820394/job/155799036743) 第 12–16 项对应 [tests/e2e/world-v6.dev.spec.ts L38–193](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/e2e/world-v6.dev.spec.ts#L38-L193)，双写者、预览与重载、冷开样本、租约撤销。开发环境与生产构建分开。

B→H 无游戏、依赖、浏览器测试、配置或加载入口变化，故复用 B 的行为证据。B 与 M 的构建 ID 和文件大小不同，未将其算成 H/M 专项浏览器通过。指定三批没有执行这三份专项文件。现有缺口集中于跨版本旧观察、同日多趟干湿切换的真实浏览器整链、异常重封及图谱。对纯测试 PR 不要求因此重跑 CI。

## 8. 外部工程案例、失败与反证

检索覆盖官方工程资料、GitHub 源文件及已合并改动、研究全文、社区原帖。区分项目实践、作者报告及本项目迁移判断。未导入外部代码或游戏素材。

|核查来源|实际依据与局限|对本案的使用|
|---|---|---|
|[Fowler，Temporal Query](https://martinfowler.com/eaaDev/EventSourcing.html) 与 [Azure Event Sourcing](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing)|历史截点重建、只读投影、幂等、快照和读取时版本转换。Azure 同时指出错误历史不会因修正写端自动消失，事件化有维护代价。|用已验证的具体序号前缀。版本转换可以改形状，不能创造缺失的感知。|
|[Commanded 读取与因果元数据源码](https://github.com/commanded/eventstore/blob/8722e16a7c572229af993ed7e588bfafe76b9842/lib/event_store/streams/stream.ex#L62-L70)、[用途说明](https://github.com/commanded/eventstore/blob/master/guides/Usage.md)|按 stream、起点、数量读取，源码 180–189 另行传递 causation_id。限定读取范围与证明业务因果分离。|只复用有界读取思想。SQL 流版本与本项目连续 seq 规则不同。|
|[Commanded #297](https://github.com/commanded/eventstore/pull/297) 与 [#327](https://github.com/commanded/eventstore/pull/327)|前者修复有缺口时按批长度推进导致重复，改用实际事件号。后者修复检查点定时器错误退出追赶状态。作者报告生产重放曾跳过约四千万条，数字非本文独立测量。|游标不是完整性证明。这里首次缺序仍应拒绝，不能照搬容许缺口的语义。|
|[Temporal Go #2944](https://github.com/temporalio/sdk-go/pull/2944) 和 [历史重放工具](https://github.com/temporalio/documentation/blob/main/docs/develop/go/best-practices/testing-suite.mdx)|按活动 ID 和类型检测重排，避免把结果交给错误调用。变更说明同时警告旧执行可能因更严格检查失败。|旅行匹配需校类型、身份、先后。读端加严前用真实旧生产者样本对照，兼容读与新证据采信分层。|
|[W3C PROV Constraints](https://www.w3.org/TR/prov-constraints/) 约束 42 及相关使用顺序|派生关系有顺序约束。引用存在且更早，是弱于业务因果的条件。|先前的图纸可为背景，但不能仅凭存在就认证一次出发。无需引入 PROV 引擎。|
|[Cataclysm-DDA 任务判断](https://github.com/CleverRaven/Cataclysm-DDA/blob/551f742e75413412f2e8349164e9c7e8ad7a0071/src/mission.cpp#L572-L600) 和 [地图可见度](https://github.com/CleverRaven/Cataclysm-DDA/blob/551f742e75413412f2e8349164e9c7e8ad7a0071/src/overmapbuffer.cpp#L871-L890)|位置目标有明确达成条件，地图 seen 和 explored 另有接口。玩家在 [#51522](https://github.com/CleverRaven/Cataclysm-DDA/issues/51522) 报告读档后探索与备注丢失而部分记忆仍在。该报告不证明本项目存在同因故障。|区分到达、可见、已记录与任务状态。不可用地图或世界供给替代观察。|
|[OpenTTD AfterLoad](https://github.com/OpenTTD/OpenTTD/blob/f541b67a9d811857728b677e1b2803284f55e9db/src/saveload/afterload.cpp#L565-L626)、[Luanti safeWriteToFile](https://github.com/luanti-org/luanti/blob/36519992665afd7e4f25678a8406d16150e7870b/src/filesys.cpp#L897-L988)|前者按存档版本显式转换旧状态，后者先写临时文件再处理平台替换和失败。|若将来采用 C，先保留可恢复源、另写、验证再发布。localStorage 不具备相同文件系统语义，应复用现有指针和事务。|
|[fast-check 模型测试](https://fast-check.dev/docs/guides/model-based-testing/)、[参数](https://fast-check.dev/docs/api/interfaces/Parameters/)、[Wesnoth #6283](https://github.com/wesnoth/wesnoth/issues/6283)|模型应简于系统并独立，保留 seed/path。Wesnoth 用户报告重开回放后不同步现象可能消失，不能以一次重试排除问题。|用独立期望表、跨版本固定输入和变异对照。保留失败种子和历史构建，避免同一函数生成期望。|
|[TGB 2.0 研究全文](https://arxiv.org/html/2406.09639v1)|时序知识图谱基准采用按时间划分的数据。研究任务包含预测，不提供玩家体验认证。|借用防止未来信息进入历史判断的评测思路。同日再按 seq 切，绝不把预测写成经历。|
|[LINUX DO 游戏存档云备份讨论](https://linux.do/t/topic/214897)|原帖提出只同步最新档可能被空档覆盖的风险，属于个体经验。另以事件溯源、幂等、消息重复等词检索，未获得足以裁决本项目父语义的可核实实证。|版本化备份和实际试恢复比只有最新副本可靠。该帖不能设定 v6 规则或证明故障概率。|

这些实践支持保守的历史读取。分布式事件数据库、额外图数据库、通用规则引擎或独立存储侧表会引入新的同步、删除、导出或重建问题。没有发现本案必须承担这些成本的证据。

## 9. 分级发现与最小处置

**Blocker 为 0**，限本测试 PR。若未来图谱把任意 canonical v6 观察当作亲眼见水，按本次分级将构成历史污染阻断项。当前没有提交该实现。以下行号在链接中，复现数据见第 3–6 节。

|编号、级别及归属|位置与复现|影响及反证|最小修订与验证|
|---|---|---|---|
|I1 Important，PR 未充分覆盖|[docs/handoffs/pack-d7-observation-compat.md L14–35](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-d7-observation-compat.md#L14-L35)、[tests/canalObservationHistory.test.ts L95–104](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L95-L104)。对照 P 与 H 的远处/近岸输出。|最有代表性的旧记录能通过所有身份条件。交接已正确要求具体见闻未知，未错误批准见水，但未说明连近岸操作也不能追认。|包中增加 P 固定链接、旧远处正常来源和证据上限，将孤立样本标明为合成。以第 3.2 节同形事件验证，避免在 CI 下载旧代码。|
|I2 Important，PR 未充分覆盖|[tests/canalObservationHistory.test.ts L34–44](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L34-L44)、[tests/canalObservationHistory.test.ts L75–87](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L75-L87) 对照 [adapters/futureAdapter.ts L62–79](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/futureAdapter.ts#L62-L79)。变异 valley→ridge。|13 项聚焦测试均绿。若写端回归，未来严格筛选会丢正常旅行，宽松筛选会错认区域。现行写端正确，不能据此判为现网故障。|在 T 的近岸命令或观察表断言 worldId、zone=valley、landmark、出发日、对应出发 txId。保留字面期望与原断言。用 ridge 变异应红、恢复应绿。|
|I3 Important，主线已有边界，F1 需处理|[timeline/events.ts L120–161](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/events.ts#L120-L161)、[adapters/campActions.ts L113–137](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campActions.ts#L113-L137)、[adapters/futureAdapter.ts L54–69](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/futureAdapter.ts#L54-L69)。重封错父、错旅、异区、同趟二次及孤立日志。|卡片按区间搜，不能认证来源。无证据显示正常现行写端产生前三种。父字段可省，通用契约没有指定唯一业务父。|不改原卡，图谱逐条核验，无法唯一归属则不采信相关节点。正反组同时验证可读性与不可点亮。|
|M1 Minor，PR 新增测试命名及耦合|[tests/canalObservationHistory.test.ts L14–30](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L14-L30)、[tests/canalObservationHistory.test.ts L95–118](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/canalObservationHistory.test.ts#L95-L118)。真实台座及信物序列使位置偏移。|“legacy”易被误认来自发布档。固定 ID 有 golden 价值，添加上游动作会造成无关失败。|改名说明 synthetic；保留固定黄金表，负测用 kind 与旅行身份定位目标。增加前置无关事件验证选择器，不改变正式夹具含义。|
|M2 Minor，主线既有函数边界|[adapters/futureAdapter.ts L62–69](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/futureAdapter.ts#L62-L69)、[features/forestEdge/view/session.ts L162–169](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/features/forestEdge/view/session.ts#L162-L169)。未看就返后直接给近岸状态。|函数仍能生成 1 条命令。实际交互受未来会话约束，未证实可经 UI 触发。|注明调用前提，新消费者先判当前形态和已闭合旅行。若单独获权加固写端，测营地、过去、已返、在途和重试。|
|M3 Minor，F1 设计口径|[docs/NARRATIVE_SPINE.md L97–109](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/NARRATIVE_SPINE.md#L97-L109)、[docs/THEME_CONSTITUTION.md L121–124](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/THEME_CONSTITUTION.md#L121-L124)、[docs/EMBERWOOD_ROADMAP_v2.3.md L316–323](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/EMBERWOOD_ROADMAP_v2.3.md#L316-L323)。鹿径独立且不挂揭示，与每节点挂接规则并存。|机械要求非空会逼出虚假边。具体对照意图清楚，但未核到独立豁免生效依据。|请所有者确认是否为不挂揭示的例外或延期。分别测试独立对照和普通节点缺 revealId，不为凑三时代连修渠。|
|O1 Optional，未来 F1|[timeline/projections/futureEcology.ts L58–68](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/futureEcology.ts#L58-L68)。同世界同长度分支互换快照。|只看游标会错用其他初态，当前东岸每次重建规避了此例。|先使用同一已验证日志顺序读取。只有实测需要缓存再限定同一历史来源，比较全量与分段、分支替换。|
|N1 No finding，已接受限制|[adapters/storage/manifest.ts L125–152](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/storage/manifest.ts#L125-L152)、[tests/worldV6.test.ts L83–116](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/worldV6.test.ts#L83-L116)。替换摘要、删除结算及重试。|现有完整性检查有明确定义和实际拒绝路径。未承诺任意重封后的来源鉴真。|保留检查。未来把清单一致性与观察资格分开断言，避免给旧事务补造来源。|

**合并范围**　仅建议本 PR 处理 I1、I2，并可顺手澄清 M1。I3、M2、M3、O1 不要求在此改生产代码。复核修订后的 T 与包、检查变更范围和新历史对应的自动 Actions，确认未改门禁，再由有权人员决定 Ready 及合并。此前绿色记录不能替换新候选验证。

## 10. D7 技术方案与所有者裁决建议

A 提供事实基线，B 是 A 的读取保护，C 是未来新增信息的独立选项。下表为工程判断，无未实施方案的性能实测。

|标准|A 保持 v6、只作最小推导|B 在 A 上增读层核验|C 单独版本化观察契约|
|---|---|---|---|
|正确性|仅限原事件与前缀，裸卡会误归属|过滤错旅、异区、歧义及不可信上下文|可明确记录新动作及状态，仍取决于采集时机|
|历史真实性|不回填，保守少显示|保留原始事实及未知原因，仍无法辨别 P/H 同形记录|只改善新旅行，无法修复旧事实缺失|
|旧档兼容|原读写不变|同 A，无须补父|新读旧需分支，旧读新可拒绝|
|完整性|沿用 Journal、Manifest|增加来源、顺序、投影语义检查，不提供防伪|需校新身份、关联、重复及原子发布|
|实现复杂度|低|中，纯函数与明确证据表|高，生产、恢复、导入、版本与 UI 全链|
|性能|反复切片重建有重复成本|顺序处理已验证前缀，可按需查，仍需实测|多一次捕获和校验，读历史仍需核验|
|存储|无新增|无持久化增量，临时索引占内存|有记录与版本开销，影响本地配额|
|测试成本|固定序列|增加反例、跨版本、属性和无写入测试|再加旧读新、新读旧、失败恢复和回退矩阵|
|维护成本|低，但各处自行推断易漂移|集中定义资格，维护规则与历史样本|长期支持多代契约及迁移|
|扩展能力|只用已记录的事实|可为每类证据分别定义准入|可记录原先无从获得的事实|
|F1|线索和直接行动可用|当前最佳，具体见闻可能保持未知|严格要求永久证明新增见闻时再评估|
|F2/F3 和后续|不能冒用 sluice|可复用来源核验，不能制造新地标知识|另案承载古树、灯塔、未来观察的必要信息|
|迁移与回退|无迁移|关图谱即可撤回展示，原始资料不动|需隔离迁移与完整源备份，回退旧客户端有风险|
|实践依据|Temporal Query、Commanded|Temporal 重放校验、PROV、游戏任务与探索分层|Azure 版本演进、OpenTTD、Luanti|

**选择 B 并保留 A 的保守底线。** 若首批只展示图纸、修渠和动态可行动条件，可先不消费旧观察。这个更小范围属于 A 的子集，不是另设持久化系统。B 无法把缺信息变成确证。若产品硬要求每次重新打开都能显示“本趟玩家主动在东岸确认了水态”或“看见具体鹿径”，仅 A+B 不够。C 需独立授权与规格，先定义触发、身份、时代、可信上下文、去重、旧档未知、版本拒绝、三分片一致性、导出导入、失败和回退。旧读端会拒绝未登记 kind 或额外字段，不能静默追加。回退先留整世界清单与匹配分片的可恢复原件，隔离验证新写入，再验证旧版可从原件恢复。禁用功能不能自动使新格式向旧版可读。

### 建议的读层准入顺序

1. 只读同一已验证世界的一条日志。指明 evidenceSeq 并核 eventId、commandId、种类与规范载荷。首次结构损坏走现有错误路径，不过滤后拼成新故事。
2. 沿序号维护出发至返回区间。核 present→future/deer、该趟未关闭、没有错代插入、观察目标 canal、区域 valley、与出发同营地日、身份为 `observe:<出发 txId>`。若宣称已返营，再核对应 future→present 和结算。尚未返程不能借以后的返程解锁更早事实。同一趟多条矛盾证据不任择一条。
3. 省略父字段不降为坏档。提供父时核同世界、先后、种类、同趟及声称的关系。不能证明所需关系则该推断未知。历史通用父没有统一“必须等于出发”的既定定义。
4. 使用截至该观察的已验证前缀，按当时适用规则核入场状态和中间变化。返程、以后修渠、当前世界或后来图谱条件不能反向证明当时见闻。已知世界状态可作内部解释，不能自动成为玩家亲见的节点。若新证据后来出现，保留自己的新序号。
5. 区分“记录过观察命令”“该前缀东岸可通水”“证据足以断言亲见”。对同形旧记录，第一个可能成立，第二个可独立计算，第三个仍未知。无证据、歧义、未观察都不能被改写成看见干渠。actionable 只读当前条件，每次重算，无写账、无完成事件。

### 供所有者直接确认的文字

> **D7 建议稿，待所有者确认。** 保持现有 v6、已发布事件及历史回执原义，不新增观察事件、字段或迁移。F1 只读消费同一世界已验证的历史，以具体事件序号及当时前缀为依据，核实旅行边界、命令身份、时代、区域和相关因果关系。旧版与新版同形的水渠观察最多证明相应记录，不能单独证明人在东岸、实际看见某种水态或鹿群路径。缺证据或相互矛盾时保留原记录，相应见闻保持未知。直接动作按直接证据呈现，可行动条件动态计算。现有结构校验和拒绝行为保持不变。若必要玩法需要持续证明现有记录无法表达的见闻，另提独立版本契约、兼容与回退验证，经明确批准后再实施。本裁决不包含开发、合并、发布或验收授权。

## 11. F0-min、N0 和所有者裁决

路线图 [docs/EMBERWOOD_ROADMAP_v2.3.md L282–295](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/EMBERWOOD_ROADMAP_v2.3.md#L282-L295) 要求 1–5 在 F1 前完成。下面区分各包已实现的承诺和总路线图仍待核实的条件。不能因交接写有 pending 就忽略后续合并，也不能仅凭 merged 认定所有条件完成。

|项|状态和证据|仍须处理|
|---|---|---|
|1 特性开关|[#73](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/73) 已合并。[docs/handoffs/pack-f0-a.md L6–25](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-f0-a.md#L6-L25)、[core/features/flags.ts L1–42](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/core/features/flags.ts#L1-L42)、[tests/contentFlags.test.ts L29–107](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/contentFlags.test.ts#L29-L107)，CI 275–278。六键默认关、冻结、绑定 worldId，SSR 夹具隔离，禁用图谱不影响图纸。|包内基础完成。owner 与移除阶段为注释计划，未核到专门到期检查或六键逐项全开闭验证。检索 createWorldContent 只见定义与测试。接入时确认到期责任和开关关闭零残留，不能称生产已启用。|
|2 内容 Schema|[#74](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/74) 已合并。[docs/handoffs/pack-f0-b.md L11–21](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-f0-b.md#L11-L21)、[scripts/lib/nested-content.mjs L14–62](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/scripts/lib/nested-content.mjs#L14-L62)、[scripts/lib/nested-content.mjs L74–149](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/scripts/lib/nested-content.mjs#L74-L149)、[tests/nestedContent.test.js L35–107](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/nestedContent.test.js#L35-L107)，CI 735–738。四域递归发现、漏扫、空集、跨文件 ID、悬空键、三项元数据已有验证。|基础完成。四域在本轮 validate:data 仍为 NOT_INTEGRATED。通用 id 可选，运行期图谱数据加载、节点专用约束和实际内容验证未完成。echo 目标来自 echoView，现有 canal/grove 不能滥用为新地标。|
|3 主题内核 lint|[#77](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/77) 已合并。[docs/handoffs/pack-f0-c.md L5–22](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-f0-c.md#L5-L22)、[scripts/lib/content-policy.mjs L1–281](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/scripts/lib/content-policy.mjs#L1-L281)、[scripts/validate-data.mjs L1–96](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/scripts/validate-data.mjs#L1-L96)、[tests/contentPolicy.test.js L29–233](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/contentPolicy.test.js#L29-L233)，CI 279–293。|通用词表门禁已实现。无实际图谱内容，不能推断规则可达性、证据完备、无环或文案含义。正式数据到来时扩充领域约束和人工审查。|
|4 事件契约基线|**部分完成**。types、validate、events、visualEchoes、eraCommands、presentCamp、forestFutureDeer 与 T 共同证明既有水渠特例、部分旧 grove 与回执、恢复。|需补齐写入器历史、旧动作与证据资格矩阵。未见可覆盖通用新地标的已批准协议。D7 等待裁决，不能把 #79 当作第 4 项全部结束。|
|5 固定事件流与投影 golden|四组黄金、逐格路径、昼夜和恢复、重投、非法尾部已有实证，CI 482–485、1183–1184、1195。|**核心已交付，严格口径仍部分未闭合。** 文字要求错父整批拒绝，当前只保证目标存在，且父可省。不要把测试覆盖了不存在的父表述为覆盖语义错父。|

**历史审查复核。** [#77 独立报告原件](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/702b4cffa31f492f70c4c363233b5f0e9780f0a6/docs/reviews/f0-c-codex.md#L44-L139) 对应早期 a706bf94，不能作为当前批准。对照 [docs/handoffs/pack-f0-c.md L41–50](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/handoffs/pack-f0-c.md#L41-L50) 和 [tests/contentPolicy.test.js L138–233](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/contentPolicy.test.js#L138-L233)，B1 必需条件、B2 事件与地标绑定及跨域冲突、I1 布局误报、I2 分段字段、I3 否定及 else 范围、I4 引用与动物定义、I5 普通 ID 推因果，均有针对性修订及当前 CI 287–293 通过。原 M1 无 ID 重排、M2 正式例外、M3 宽断言不作全部消除保证，新用例有精确路径校验。#73/#74 的包记录集成自检和后续修订，未据此冒认另有独立批准。历史 #74 触屏修复未改变本次事件语义。

**第 4 和第 5 项交界处有直接反证。** [tests/timeline.test.ts L165–181](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/timeline.test.ts#L165-L181) 在 8192 条固定流中让观察指向第 1 条 past.repair，未提供未来旅行，仍要求重放一致。[tests/timelineRecovery.test.ts L152–177](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/timelineRecovery.test.ts#L152-L177) 也容许出发日之后的观察。它们是有效的通用测试历史，不能冒充发布存档，却足以反驳“所有合法父都等于出发”。若所有者坚持任意语义错父必须让旧档整批恢复失败，A+B 不满足该字面门槛，需先明确哪些关系为强契约、旧档兼容及迁移规则。建议所有者分别确认通用结构拒绝、图谱拒绝采信和未来强契约拒绝的边界，修订生效前保留现有验收要求。没有理由先改 v6 读端才能开展设计核对。

**第 4 项最小清单**　按现有动作列出生产者、知识前提、允许时代、身份和可选父含义、规范有效载荷、开关责任、投影、卡片与信物、恢复及旧档边界。分别锁定 past.knowledge_discovered/sluice/damaged 与 present.landmark_built_or_repaired/canal/restored。补测 legacy past.repair(canal/grove)、present.fell/replant、future.observe(canal/grove) 对知识、东岸、林带、卡片的交叉影响。检查图纸前后、同号异载荷、异身份占序、错父分类及旧写入器。没有 hydrologyDelta、通用生态增量或通用时代推导函数可直接依赖。新增地标按需另案，不要求现在先实现 F2/F3。

### N0 与 D1–D7

[docs/NARRATIVE_SPINE.md L22–45](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/NARRATIVE_SPINE.md#L22-L45)、[docs/NARRATIVE_SPINE.md L115–122](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/NARRATIVE_SPINE.md#L115-L122) 的多因长寒与六项揭示已勾选。[docs/audits/N0_SOURCE_ALIGNMENT.md L1–28](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/audits/N0_SOURCE_ALIGNMENT.md#L1-L28) 是旧基线对照，已按本次相关路径复核。B1 的仪器和气候不能单证历史周期，B2 有季节闸门刻痕，B3 有改道与水渠回响。B4 灯塔、B5 古树和次线 F1“火的两面”不因此完成。后者与开发包 F1 同名不同义。[docs/THEME_CONSTITUTION.md L67–89](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/THEME_CONSTITUTION.md#L67-L89) 要求稳定主干、只陈述所见，不代玩家下结论。

|裁决|生效事实及本次边界|
|---|---|
|D1|双指定印、既有东端灯塔与点亮前星环理解步骤的设计已采纳，保留旧胜利。[systems/world/dawn.ts L99–110](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/systems/world/dawn.ts#L99-L110)、[systems/world/interactionReceipts.ts L28–61](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/systems/world/interactionReceipts.ts#L28-L61) 见双印及交互，未证明结局星环已落地。叙事文档旧空栏不能覆盖后续裁决。|
|D2|塔芯是可选历史物证，现有双印条件不能改成击杀或持芯门槛。|
|D3|七类旧动物生态解释已采纳，保留战斗与掉落。[docs/audits/CONSTITUTION_LEGACY_AUDIT.md L9–19](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/audits/CONSTITUTION_LEGACY_AUDIT.md#L9-L19) 有审计，未对七项新文案作完成认证。|
|D4|保留 Gale、Corvus 设备解锁及旧授权。[timeline/validate.ts L28–74](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/validate.ts#L28-L74)、[tests/worldHistoricalAuthorization.test.ts L62–161](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/tests/worldHistoricalAuthorization.test.ts#L62-L161) 区分重放与新选择。|
|D5|保留狼压力和鹿非战斗。当前鹿交互以观察、移动、休息为主，无本 PR 改动。|
|D6|冰峡旧印不得替代双印，现有计数只取 old_mill 与 summit。|
|D7|有效决定是先审兼容、暂不批准新类型。本报告不更新裁决。|

## 12. F1 八节点与下一步

见 [docs/EMBERWOOD_ROADMAP_v2.3.md L311–344](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/docs/EMBERWOOD_ROADMAP_v2.3.md#L311-L344)。首批是七个水渠相关节点加一个独立采伐对照。未找到现成 projectTraceGraph。以下均为证据资格评估，并非已实现节点。

|节点|可依赖的原始事实|能否按预期落地|
|---|---|---|
|aq.clue.dry_channel|未修时的世界投影、破损闸门、营地提示。见 [adapters/campText.ts L7–28](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/adapters/campText.ts#L7-L28)。|可作条件线索，须区分 baseline、damaged 和旧 restored。没有动作不得声称亲见干渠。|
|aq.clue.leyline_reading|[systems/omens/investigation.js L6–31](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/systems/omens/investigation.js#L6-L31) 的实读与采样、[survival/omenRuntime.js L200–246](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/survival/omenRuntime.js#L200-L246) 的输入。[timeline/projections/dailyOmen.ts L10–26](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/timeline/projections/dailyOmen.ts#L10-L26) 只映射给定读数。|可作 B1 线索，先确认何种同世界古仪记录可传给条件。不能把节候 history、今日值或任意调查点当作特定水渠读数。|
|aq.obs.blueprint|原生地窖调查并提交 past.knowledge_discovered，按事件 seq。|直接动作有依据，限“取得图纸”。旧 knowledgeGraph.completedBy 可能是 past.repair，不能单用。|
|aq.obs.past_flow|[game/world/pastAnchorText.ts L1–15](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/0e239a6ec45ef669429161f535408d90ddbdda83/src/frontend/src/game/world/pastAnchorText.ts#L1-L15) 有冬季刻痕、焊闸和改道说明。|可表述已取得的记录。若要求亲眼看见过去流水，证据缺失，待确认具体含义或保持未知。|
|aq.act.can_repair|campProgress、ready、图纸、材料、距离、忙闲、冻结、阶段、修台入口和是否已修。|可动态计算，界定是“已知方法”还是“现在能按下”。与真正按钮条件对照，既不写完成事件也不靠知识图 available。|
|aq.obs.repaired|当代修渠事件本身及 seq。|可证明已修动作，非目击未来通水。排除旧回响和信物替代。|
|aq.obs.future_east_bank|规范观察记录及当时世界状态。|只能保守表述有记录。旧同形反例阻止永久确证近岸操作、坐标及具体水态。|
|aq.obs.deer_path|采伐、恢复、围栏和开口影响路径。查看叠层状态未作为独立观测落盘。|无可靠直接证据，保持未知或延后。不可由修渠或观察水渠点亮，需澄清揭示例外。|

**建议下一任务**　优先完成一次聚焦的 F0 第 4/5 项契约对照与兼容回归，先补 #79 两处，再由所有者确认 D7 和语义错父的适用层。预先写下旧版远处、新版近岸、错旅、同旅歧义、图纸父、缺父目标、跨世界及未看即转化的期望结果。提交物应分开列“能否恢复”“能否归属旅行”“能否作为 observed”三列。若要真正写图谱，另获实施授权。

可并行整理英文节点文案与 B1–B3 证据映射、核对古仪数据来源、设计独立模型和关闭开关零写入检查、处理 F0 第 6/7 项视觉与素材准备。后两项在 F2/F3 美术入库前完成，不是本次 #79 阻断项。不要以“永远未知”的死节点冒充八节点全部交付。若严格见闻不可证明，先确定延期、改为记录语义或另审 C。

未来验收按路线图保留固定种子 1,000 例、零预写完成事件、observed 全有 evidenceSeq、开关面板零写账、每 100 事件投影低于 1 ms、UI gzip 增量不超过 15 KB。另核死节点、环、可达性、逐前缀追加不改已证实历史、同世界分支、三时代链与独立对照。上述均未因本 PR 获得通过。

## 13. 缺口、限制与交付状态

- 已验证候选、差异、CI、主线浏览器样本与隔离反例。旧版比较执行 P 的真实观察函数并核对旧会话源码，使用 H 依赖和兼容的 v6 路径。没有获取玩家私人旧档，也未在 P 的完整浏览器构建执行真人输入。结论证明存在可产生的同形事件，不推算用户数量或目击概率。
- V 走真实编解码和存储 API，使用测试内容、模拟锁、内存存储和手工首帧确认。未模拟设备断电或浏览器真实配额，未证明全部旧版、并发及导入组合。重封异常只验证读端边界。生产上缺少主动行为证据与证实玩家没有看见是两回事。
- 对全库有效性的判断限相关入口、类型、历史版本和可核实运行。未重跑全量 CI，未对现成 1301 项做全量变异测试，未复现实机 Windows/Android 操作。未核实分支保护、所有者最终签署或未来图谱性能。F0 旧包没有提供的独立签署不予推定。
- 仅进行了 GitHub 只读调查、公开资料查询和隔离实验。未写仓库、未评论、未手动运行或重跑 CI、未变更正式存档或质量标准、未合并、发布、部署或归档至 GitHub。无所有者代签。若 H 或基准变化，按本报告编号复核变更和失效证据。

