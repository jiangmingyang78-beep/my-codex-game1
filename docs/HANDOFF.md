# Tool & Changed Files

Codex 修复 `52dd4a0` 上 Linux E2E 的 23 项失败，并处理 `6da1286` 工作流出现的备份导出超时。[详细交接](AI_HANDOFF.md)

- `playwright.config.ts`（88 行）、`eternal-scene-fixture.ts`（24 行）、`hold-key.ts`（10 行）
- `eternal-night-transition.smoke.spec.ts`（51 行）、`eternal-record-label.smoke.spec.ts`（93 行）、`eternal-record-storage.smoke.spec.ts`（74 行）
- `headless-hook.smoke.spec.ts`（74 行）、`tape-replay.dev.spec.ts`（40 行）、`ink-hotkeys.smoke.spec.ts`（63 行）、`ink-stage-cap.smoke.spec.ts`（49 行）
- `adventure-stale-pause-save.smoke.spec.ts`（127 行）、`portable-save.smoke.spec.ts`（399 行，≥240）、`survival-world-import-intent.smoke.spec.ts`（105 行）
- `myth-survival-loop.smoke.spec.ts`（180 行）、`survival-campfire-fuel-time.smoke.spec.ts`（93 行）、`survival-miniature-beacon-raid.smoke.spec.ts`（76 行）、`survival-plant-buff-details.smoke.spec.ts`（69 行）
- `survival-save-recovery.smoke.spec.ts`（181 行）、`survival-stump-watering.smoke.spec.ts`（64 行）
- `adventure-export-backup.smoke.spec.ts`（118 行）
- `adventure-haste-readout.smoke.spec.ts`（82 行）、`survival-chunk-stream.smoke.spec.ts`（76 行）、`survival-fishing-feedback.smoke.spec.ts`（251 行，≥240）
- `docs/AI_HANDOFF.md`（3235 行，≥240）和 `docs/HANDOFF.md`（34 行）

# Verified Items

- 类型、Biome、依赖边界、数据、卫生、831 项单测、生产构建与三个入口检查通过。
- 37 项相关生产、3 项开发 E2E 和 6 项冒烟在本机通过。
- 清单核对通过，810 项生产、3 项开发，共 813 项，冒烟仍有 6 项。
- `6da1286` 远端确认原来的 23 项全部通过。生产 809/810，余一条备份用例已调整并在本机复测。
- `2609214` 远端备份用例通过。攻速取样、双标签页及跨区块和钓鱼用例已作后续修复。

# Unverified & Known Risks

- 本机为 Windows，Linux 全套及 Pages 由推送后的工作流验证。

# Locked Interfaces & Constraints

- 保留 12 个生产分片和所有 Pages 门禁。DEV 录像在开发与冒烟入口执行。
- 定时用例推进真实模拟，存档用例保留写失败、竞争、旧版本、主槽与备份槽断言。

# Next Turn Tasks

1. 核对本次提交的 Linux E2E、Windows 与 Linux 冒烟和 Pages 部署。
