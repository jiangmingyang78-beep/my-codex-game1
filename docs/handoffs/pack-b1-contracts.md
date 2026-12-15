# 阶段 B1 · 包 2a 无头时间线契约

## 基线与改动

- GitHub main 复核为 `c78ec916c216c1eb3d731465d4251fe5d6daecc8`。独立 worktree 和分支 `contracts/pack-b1` 取自本地重建快照 `30a7fc9`，不包含包 1 的审计提交。直连 GitHub 时 TLS 校验失败，沿用祖先 046563a 与上游 221 个目标文件哈希核对过的快照，未核对上游完整树哈希及文件模式。向真实主线移植时仅应用本包补丁。
- 新增 src/frontend/src/timeline/ 下 10 个纯 TS 文件。types、validate、events 与 relics 定义形态、世界日志和信物回执。四个 projections 负责回响、生态、知识与四象。descentMachine 处理事务，storagePort 只定义持久化与互斥接口。
- 更新 src/frontend/tsconfig.simulation.json 与 .dependency-cruiser.cjs。scripts/survival-known-violations.json 保存 37 个静态源目标对，scripts/check-timeline-boundaries.cjs 额外约束重复引用、1 个开发动态导入和 8 个类型引用。删除旧依赖时同步收缩对应条目。禁止把新增依赖写入基线抵消旧依赖。
- tests/timeline.test.ts 与 tests/timelineProbes.test.js 使用现有 node:test、fast-check 和 TypeScript 编译器。最长改动源码文件 190 行。未修改旧游戏逻辑、存档、素材、CNAME 或 docs/HANDOFF.md。

## 调用约定与暂定规则

- 默认现在为 survivor，过去为已解锁英雄，未来仅 deer。现在是往返中转点，禁止过去与未来直达。设备侧提供英雄解锁列表，默认英雄按 heroes.json 判断。metaUnlocks 不参与世界蓝图计算。新世界从 newWorld 创建空日志。
- 调用方首次操作分配 commandId，重试保持 ID 和父事件不变。dispatch 按世界追加连续 seq，restoreJournal 校验外部事件及父子顺序。时间戳不参与判重。投影消费已校验日志，不能把原始外部事件直接当已校验尾段使用。
- 首版区域为 valley、ridge，地标为 canal、grove。植被初值 50，上限 100，按游戏日自然恢复 1，砍伐和补种量为 1–100。人工痕迹单独累计。四象吉凶由调用方提供，读取不抽签。上述数值与地标是本包可替换的初始规则。
- 默认开放槽 0，最多 3 槽。单个实例可获得、可选转化一次、消耗，各步使用独立 txId。相同交易重放只返回原回执。外部信物账本先通过 validateRelics。
- 每次 prepare、stage、commit、activate 转换后，包 2b 应在世界锁内按 revision 原子写入新状态。commit 同时更新形态、账本和回执。中断后从 RECOVERING 恢复原边界，replay 不发奖或改变当前形态。首帧不触发清理。

## 验收

Node 22.23.5、pnpm 10.26.1，使用本地锁文件对应依赖副本。以下命令退出码均为 0。

|检查|结果|
|---|---|
|pnpm typecheck|通过|
|pnpm --dir src/frontend exec tsc --noEmit -p tsconfig.simulation.json --incremental false|覆盖 10 个时间线文件，无 lib.dom|
|pnpm check|1,049 个文件|
|pnpm depcruise|1,078 个模块、4,401 条边、37 个已知例外，新增 0|
|pnpm validate:data|通过，124 张图谱表、1,740 条引用|
|pnpm check:hygiene|896 个文件，超限 0，既有空 catch 11|
|node tests/run-unit-tests.mjs|1,123 通过，失败、跳过、取消均为 0|
|pnpm build|通过，包含 copy:env|
|pnpm depcruise:budget|0 错误，0/0 警告|

六类类型探针覆盖空回响、单水渠、过去配鹿、未来配英雄、四信物挤占槽 0、未来事件夹带补种量。前两项通过，后四项如期编译失败。裸 window、document 编译失败，平台导入由依赖门禁拒绝。额外对 timeline 单独使用空环境类型列表、严格索引与精确可选字段编译通过。

## 固定长档与风险

固定输入见 tests/timeline.test.ts。8,192 条事件，每日 8 条，到第 1,024 日。第 896 日保存序号 7,168 的快照。完整日志、知识和回响比对通过，生态快照经 JSON 往返后加 1,024 条尾部事件与全量一致。另以种子 20261215 运行 100 组随机分割与重复投递。

|纯生态投影，预热 8 次后采样 40 次|P50|P95|
|---|---:|---:|
|全量|7.363 ms|9.451 ms|
|快照与尾段|0.721 ms|1.670 ms|

计时不含生成输入、日志判重、JSON、存储或渲染。无固定耗时阈值。dispatch 会重建已有日志索引，建议批量追加。未验证浏览器锁竞争、磁盘写入失败或实际跨标签恢复，包 2b 应先验证检查点的世界归属与事务一致性。未执行浏览器 E2E。

回滚时在应用分支执行 `git revert <本包提交号>`。本包未写入用户存档，无数据回迁步骤。
