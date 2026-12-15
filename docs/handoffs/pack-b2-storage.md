# 阶段 B2 · 包 2b · localStorage v6

基线为 GitHub main 的 75743e9，独立分支 storage/v6-manifest 从相同文件树 048d09c6 的本地提交 97bb1d4 建立。下方保留上一版独立 IndexedDB 会话的历史说明。两条路径不互写，v6 无 IndexedDB 依赖。未改 timeline/、首页、设备解锁、开发代号及旧档键，未自动迁移现有玩家。

## 接入与恢复

入口在 `src/frontend/src/adapters/storage/world.ts`。向 `openWorld` 传入 env、worldId、device 和 `shardCodecs(systems, survivalCodec)`。Survival 使用现有内容表构造的 `createSaveCodec`，版本为 8。测试专用的 storage、exclusive 和 freeze 覆盖项在浏览器正常使用时省略。每个页面独立创建会话，退出时 dispose。旧模式直接启动仍沿用各自读写和导出。此次只接入 Survival 的挂起与普通保存冻结，跨页导航 UI 留给调用方。

1. 用 load 取得已发布状态，新世界 expectedRev 为 0。create、import、autosave、transfer 都调用 write(intent, raw)。导入可传旧档文件原文。exportShard 输出各自格式。未访问分片为 null。开发作用域沿用 scopedSaveKey，环境和世界 ID 独立转义。
2. 写入在 Web Locks 下执行，并与无 Web Locks 页共享 15 秒租约。竞争者各用唯一键，回退路径等待 40 毫秒检查冲突。storage 事件及锁内复读拦截过期页。失锁、超期、禁用或协调失败均拒绝写入。过期会话需重新打开。
3. 转场前先保存需要保留的最新进度。prepare 冻结源页并保留当前清单指向的源快照。写入非活动槽和 pending 后复读校验，仅 staged 可导航。携带 txId、ticket、expectedRev，目标调用 target，preview 只提供候选原文和分片名。首帧验收失败调用 confirm(false)，导航取消或候选无法读取时用 abort(ticket) 回源。源页恢复后重新 load。
4. confirm(true) 在锁内复核票据、候选、源版本和事件流，通过一次 manifest setItem 发布分片指针、事件游标、信物和回执。成功后才可写目标。刷新时 load 总是选取已发布清单。未提交时可按 load().pending 取消遗留意图。已提交的日志按旧版本忽略，重复 target 只读回执，replayed 不发奖励。损坏日志下 blocked 允许读已发布源档，禁止写入。

## 验证

- typecheck、无 DOM 编译、typecheck:native、check、check:swc、depcruise、depcruise:budget、validate:data、check:hygiene、knip、check:tapes、build、check:production、check:bundle 均通过。依赖预算 0 错误 0 警告。
- node tests/run-unit-tests.mjs 通过 1149 项。v6 单测 14 项，含 fast-check 种子 61028，共 50 组，每组 8 至 36 步。覆盖多世界、多标签、配额、禁用、损坏、首帧拒绝、发布后丢失确认及旧版本迁移。
- Chromium 开发环境 16 项通过，含 5 项 v6 测试。专项复跑用 `E2E_TARGET=development pnpm exec playwright test world-v6`。实测页面禁止访问 IndexedDB。
- pnpm test:smoke 8 项通过，pnpm test:gate 桌面与移动触控入口 6 项通过。

## 存储耗时

Forest Edge 初始档 1060 字节。前 10 次预热，随后 50 次写入和新建会话读取。页面重载另测 20 次，在第 60 版清单上计时。单位为毫秒。浏览器计时包含锁等待，读取从创建会话到 load 返回，不含网络、模块加载、绘制或浏览器进程启动。

| 场景 | P50 | P95 |
| --- | ---: | ---: |
| Node 内存模拟写入 | 0.558 | 0.687 |
| Node 内存模拟新会话读取 | 0.168 | 0.213 |
| Chromium localStorage 写入 | 0.60 | 1.10 |
| Chromium 新会话读取 | 0.10 | 0.20 |
| Chromium 页面重新加载后首次读取 | 0.90 | 1.60 |

## 风险与回滚

localStorage 没有原生比较交换。租约回退无法提供浏览器进程在最后一次检查与发布之间长时间挂起的绝对互斥保证。校验和用于检测意外损坏。事务记录与事件会随进度增长，未测长档配额上限、真实断电或浏览器清理数据。表中小档样本不能推算大档性能。

回滚时撤销本分支提交，保留 v6 命名空间。不要清空 localStorage、旧档或既有独立数据库。

---

## 历史记录 · 包 2b 浏览器存储与恢复

基于包 2a-R1 复审版本。浏览器入口为 `src/frontend/src/game/runtime/timeline/session.ts` 的 `openTimeline(worldId, device)`。调用 load 取得 revision，随后 apply 或 descend 必须携带该版本。冲突后重读世界，重试同一结算须复用原 txId 和载荷。

- 同一存档作用域内按世界取得 Web Locks 排他锁。IndexedDB 在同一读写事务内校验版本、历史前缀并替换整条记录，事务完成后才确认写入。
- PREPARE 和 STAGE 中断后撤销意图，COMMIT 后只补激活。RECOVERING 可再次中断。重放返回原回执，首帧不参与恢复。
- 读取校验版本、校验和、世界、事件和派生状态。损坏时拒绝覆盖。缺少 Web Locks 或 IndexedDB 时操作失败，不降级写旧档。
- 入口供后续模式接入。未改首页、旧档或设备解锁，未迁移现有玩家。完整重放的开销随存档增长，校验和仅检测意外损坏。关闭标签和模拟丢失确认未覆盖物理断电或浏览器清理数据。

### 历史验证和回滚

本地通过 typecheck、无 DOM simulation 编译、check、depcruise、validate:data、check:hygiene、node tests/run-unit-tests.mjs（1135 通过）及 build。依赖预算 0 错误 0 警告。Chromium 专项 8 项通过，可用 `E2E_TARGET=development pnpm exec playwright test timeline-storage` 复跑。完整远端检查以 PR 记录为准。

回滚时 revert 合并提交，保留独立的 timeline v1 数据库。旧模式无需恢复或清空任何键。
