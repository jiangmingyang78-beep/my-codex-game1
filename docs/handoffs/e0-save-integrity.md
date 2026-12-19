# E0 存档安全修复 · 本地验收

2026-12-17。Codex 四个分离工作树，A 独立生存，B 设备进度，C 世界授权，D 只读。基线 #58 `33e0d09`，游戏代码 `5115539`，最终测试 `73e0b43`。未推送或部署。

## 复现和验收

1. 临时同源 Context 进入独立生存种子 52，注入损坏槽、未来版本或读取失败。直启、5 秒检查点、离页和重开均不得替换原文。备份替换需要明确确认。另建种子与配额恢复后最近目录应正确。
2. 两个 Eternal 标签分别结算，先后交换提交顺序。旧页面不得写低另一页成绩，终局只记一次。配额拒绝时保留字节，恢复后点 Retry saving progress。无锁提示失败。
3. 用 Gale 进入过去并回营，模拟设备解锁丢失，继续并重访。原分片、历史签收和英雄不变，新局仍锁。未确认候选不能据此绕过授权。

## 接口与风险

- 独立槽仍为 g6、payload 8。readSave 区分缺失、有效、损坏、未来、不可读和退役。writeCheckpoint 对比来源键和原文。该检查不提供跨页原子性。
- 设备 meta v1 由 RunMetaSession 通过 commitMetaUpdate 持独占锁写入。进度按 runId 差额入账，settledRunIds 防重复。WeakMap 按 RunState 持有本局检查点。不得从导入文件授予设备奖励。不能用旧版整份快照写回新文档。
- v6 的历史事件验证与设备新授权分离。重访限定同世界已确认签收、同英雄及原分片，保持校验、版本、事务和冻结协议。
- 旧标签不共享锁，离页可能丢失尚未落盘的奖励，长期回执仍需容量评估。触控偏好旧值覆盖已复现，未修改。Android 真机和 Windows 未复测。

## 证据

七项标准退出 0，单测 1264/1264。check:production、check:bundle、check:tapes、knip 退出 0。gzip 合计 1536261 B，最大 JS 162116 B。入口 6/6，smoke 8/8，开发版 timeline-storage 与 world-v6 13/13。生产新增 17/17、既有回归 23/23、导入及崩溃恢复 9/9，全组退出 0。

v3、v4、v5 和 Pages a6d6e66 的合成 Adventure、meta 和生存样本通过。Pages 已确认世界撤权后仍能续玩，未测全量历史组合。早期并发测试发生寻路及录像超预算，复测未改阈值。初版新增目录用例因同槽冲突被正确拦截，改为不同槽并独立验证库存，保留原断言。

下一步需所有者另行授权后复跑完整 Quality Gate，核对新 SHA、Windows、1238 项生产清单和 2 项视觉。单独处理 P2 触控偏好。不要以 #58 旧绿灯批准发布。

## 源码及测试路径

★ 表示文件达到 240 行。交接另见 [简报](../HANDOFF.md) 与 [AI 记录](../AI_HANDOFF.md)。

| 路径 | 行数 |
|---|---:|
| `src/frontend/src/adapters/storage/codecs.ts` | 76 |
| `src/frontend/src/adapters/storage/manifest.ts` | 187 |
| `src/frontend/src/adapters/storage/publication.ts` | 122 |
| `src/frontend/src/adapters/storage/world.ts` | 295 ★ |
| `src/frontend/src/adapters/transitionCoordinator.ts` | 290 ★ |
| `src/frontend/src/adapters/worldSession.ts` | 88 |
| `src/frontend/src/core/meta.ts` | 47 |
| `src/frontend/src/core/metaDocument.ts` | 216 |
| `src/frontend/src/core/metaRunProgress.ts` | 196 |
| `src/frontend/src/core/metaStorage.ts` | 60 |
| `src/frontend/src/core/portableRunExport.ts` | 27 |
| `src/frontend/src/core/runArchive.ts` | 173 |
| `src/frontend/src/core/save.ts` | 208 |
| `src/frontend/src/core/storage.ts` | 54 |
| `src/frontend/src/core/survivalSaveTransfer.ts` | 87 |
| `src/frontend/src/game/bridge/gameBridge.ts` | 198 |
| `src/frontend/src/game/scenes/bindSceneCommands.ts` | 167 |
| `src/frontend/src/game/scenes/gameplayPresentation.ts` | 78 |
| `src/frontend/src/game/scenes/presentSceneOutput.ts` | 205 |
| `src/frontend/src/game/session/RunSession.ts` | 290 ★ |
| `src/frontend/src/game/session/runMetaSession.ts` | 113 |
| `src/frontend/src/game/session/runModeAdapter.ts` | 141 |
| `src/frontend/src/game/ui/ResultScreen.tsx` | 103 |
| `src/frontend/src/game/ui/store.ts` | 222 |
| `src/frontend/src/game/ui/titleInfo.ts` | 132 |
| `src/frontend/src/survival/inputWorldDialogs.js` | 296 ★ |
| `src/frontend/src/survival/save.js` | 283 ★ |
| `src/frontend/src/survival/survivalCheckpoints.js` | 84 |
| `src/frontend/src/survival/survivalEntryModeChange.js` | 213 |
| `src/frontend/src/survival/survivalWorldFiles.js` | 161 |
| `src/frontend/src/timeline/descentMachine.ts` | 162 |
| `src/frontend/src/timeline/events.ts` | 241 ★ |
| `src/frontend/src/timeline/types.ts` | 111 |
| `src/frontend/src/timeline/validate.ts` | 152 |
| `tests/e2e/eternal-stale-meta.smoke.spec.ts` | 157 |
| `tests/e2e/survival-checkpoint-protection.smoke.spec.ts` | 223 |
| `tests/e2e/world-historical-authorization.smoke.spec.ts` | 74 |
| `tests/eternalRecordStorage.test.ts` | 161 |
| `tests/metaStorage.test.ts` | 176 |
| `tests/worldHistoricalAuthorization.test.ts` | 170 |
| `tests/worldV6Codecs.test.ts` | 133 |
