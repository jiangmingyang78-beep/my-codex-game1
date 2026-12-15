# 包 2a-R1 · 关口 1 复审

本地分支 `contracts/pack-b1-r1` 从包 2a 的 `2ccf086` 创建。修订提交 `57f3c5a` 和 `8bf0e9c`。只读复审针对后一提交的隔离副本。未合并、推送或开发包 2b。以下核心路径相对 `src/frontend/src/timeline/`。

## 缺陷复核

|编号|结果与证据|永久反例|
|---|---|---|
|P1-01|PASS。src/frontend/tsconfig.simulation.json 第 4、8 行覆盖 TS 与 TSX。scripts/check-timeline-boundaries.cjs 第 18–45、65–74 行限制源码扩展名、裸全局和平台导入。|tests/timelineProbes.test.js 第 31–76 行|
|P1-02|PASS。events.ts 第 62–89、158–223 行。世界事件记录扩容和切换，切换内含信物动作。按序折叠重建形态、容量、槽位和两类回执。|tests/timelineRecovery.test.ts 第 39–61、152–159 行|
|P1-03|PASS。descentMachine.ts 第 53–94、102–153 行。恢复前重建并比对检查点，拒绝缺失物品、伪造回执、错误形态和阶段。先验槽再准备，提交前可 abort，提交后只允许完成或重显。|tests/timelineRecovery.test.ts 第 63–118 行|
|P1-04|PASS。validate.ts 第 117–125 行、events.ts 第 102–143 行。事件 ID 统一为 e:序号，恢复拒绝 seq=1 且 eventId=e:2 的记录和非连续序列。|tests/timelineRecovery.test.ts 第 121–134 行，50 组固定种子追加验证|
|P2-01|PASS。types.ts 第 41–93 行区分原始命令、合法事件和已验证槽位。records.ts 第 32–45 行、validate.ts 第 63–125 行在入口校验安全整数与范围。|tests/timelineProbes.test.js 第 14–60 行和 tests/timeline.test.ts 第 37–47 行|
|P2-02|PASS。events.ts 第 23–47 行校验日志来源。projections/knowledgeGraph.ts 第 18 行、visualEchoes.ts 第 15 行、futureEcology.ts 第 58–65 行统一读取已验证日志。|tests/timelineRecovery.test.ts 第 136–150 行|
|P2-03|PASS。records.ts 第 2–24 行分开记录和键检查。relics.ts 第 50–100、103–120 行移除重复校验，descentMachine.ts 第 145–153 行仅在提交时结算。|tests/timelineRecovery.test.ts 第 39–61、94–118 行和源码复核|

## 契约变化

- 原始 Command 与 SlotInput 允许接收待校验数据。普通 number 在输入侧仍可表示 NaN 和负数。未校验数值不能直接构造 CausalEvent。世界投影不接受普通对象、对象展开或 JSON 解析结果。
- 形态、信物和回执从 machine.journal 派生。WorldCheckpoint 不再并列保存第二份日志。使用 restoreJournal(worldId, events, device) 重建事件历史，含非默认英雄时传入设备解锁信息。恢复未完成事务使用 restoreMachine(worldId, raw, device) 保留待处理阶段。单独重放事件仅重建已提交结果。
- futureEcology 接收完整已验证 Journal，按 appliedEventSeq 直接定位尾部。计时仅含投影，校验成本前移，不可与包 2a 原耗时直接比较。
- 只读复审发现直接重试 commitDescent 曾误报身份冲突。第二次修订后，相同交易跨日重试返回同一日志，异载荷仍抛冲突。

## 最终验证

Node 22.23.5、pnpm 10.26.1、TypeScript 7.0.2。八项本地门禁最终全部成功。

|命令|结果|
|---|---|
|pnpm typecheck|PASS|
|pnpm --dir src/frontend exec tsc --noEmit -p tsconfig.simulation.json --incremental false|PASS|
|pnpm check|PASS，1,050 个文件。已修正 events.ts 缩进并重跑。|
|pnpm depcruise|PASS，1,079 个模块、4,409 条边。关闭豁免后的 37 条与原基线逐项相同。|
|pnpm validate:data|PASS，29 张主表、27 张语义辅助表和 94 张其他辅助表，含生存调参。|
|pnpm check:hygiene|PASS，897 个文件，超限 0，既有空 catch 11。|
|node tests/run-unit-tests.mjs|PASS，1,130 项，失败、跳过、取消均为 0。|
|pnpm build|PASS|

- 额外严格编译通过，禁用环境类型，并启用 noUncheckedIndexedAccess 和 exactOptionalPropertyTypes。依赖预算 0 错误、0 告警。最长改动源码 223 行，无 Vitest 或包依赖变更。
- 隔离复审 20 项专项测试通过。两个扩展名各自注入 window 和 document，编译及依赖扫描均拒绝。Phaser 静态和类型导入、JS、声明文件由依赖扫描拒绝。新增生存静态、动态和别名依赖均拒绝。共 11 个负例。
- 固定 8,192 条事件、1,024 天、序号 7,168 的生态检查点。预热 8 次，采样 40 次，全量 P50/P95 为 0.475/0.553 ms，尾段为 0.060/0.150 ms。全量与恢复结果一致。
- 一次全量运行的既有流场性能用例最慢样本 7.740 ms，超过 tests/spatialRuntime.test.ts 第 229–252 行的 1 ms 阈值。未经改动的专项复跑 0.169 ms，最终全量复跑 0.328 ms。根因未确认，保留波动风险。
- 未运行浏览器 E2E 或远端 CI。未引入持久化实现，未迁移旧的实验性检查点。当前结论限于包 2a-R1 本地关口。回滚时按逆序撤销本包提交，不涉及用户存档。
