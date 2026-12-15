# 包 2b 浏览器存储与恢复

基于包 2a-R1 复审版本。浏览器入口为 `src/frontend/src/game/runtime/timeline/session.ts` 的 `openTimeline(worldId, device)`。调用 load 取得 revision，随后 apply 或 descend 必须携带该版本。冲突后重读世界，重试同一结算须复用原 txId 和载荷。

- 同一存档作用域内按世界取得 Web Locks 排他锁。IndexedDB 在同一读写事务内校验版本、历史前缀并替换整条记录，事务完成后才确认写入。
- PREPARE 和 STAGE 中断后撤销意图，COMMIT 后只补激活。RECOVERING 可再次中断。重放返回原回执，首帧不参与恢复。
- 读取校验版本、校验和、世界、事件和派生状态。损坏时拒绝覆盖。缺少 Web Locks 或 IndexedDB 时操作失败，不降级写旧档。
- 入口供后续模式接入。未改首页、旧档或设备解锁，未迁移现有玩家。完整重放的开销随存档增长，校验和仅检测意外损坏。关闭标签和模拟丢失确认未覆盖物理断电或浏览器清理数据。

## 验证和回滚

本地通过 typecheck、无 DOM simulation 编译、check、depcruise、validate:data、check:hygiene、node tests/run-unit-tests.mjs（1135 通过）及 build。依赖预算 0 错误 0 警告。Chromium 专项 8 项通过，可用 `E2E_TARGET=development pnpm exec playwright test timeline-storage` 复跑。完整远端检查以 PR 记录为准。

回滚时 revert 合并提交，保留独立的 timeline v1 数据库。旧模式无需恢复或清空任何键。
