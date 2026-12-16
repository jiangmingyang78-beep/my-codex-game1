# Tool & Changed Files

## PR #52 · 浏览器回归

- 基于 b18f378 修复契约面板高度，保留可见说明与无障碍关联。五个生产测试文件覆盖现用交互、文案及稳定的雾带读回。七项检查、生产包、入口 6/6 和专项 9/9 通过。原 Linux 快照与像素哈希未变，继续跟踪 PR 检查，勿合并。

## PR #52 · CI 包体修复

- 已推送整合分支并创建草稿 PR #52，尚未合并。首轮 CI 超出 gzip 预算 32,302 字节。移除 5 张与现用无损 WebP 解码像素相同的旧法线 PNG，保留动态加载的纹理和原预算。数据、英雄单测、构建、生产检查、预算与 Light2D 冒烟通过，远端结果见 PR。

## 2026-12-15 · 本地 640 项与 GitHub main 整合

- 分支 `codex/integrate-640-main` 基于 `5cd8318`。完整本地备份为 `codex/backup-640-20261215`（`bb90319`），原分支留在 `fb1729d`。未推送。
- 22 个冲突均已处理。沿用主线的 v6 存储、时间线、世界布置、预警解析和消息队列。保留本地 Forest Edge 扩展、WebP 英雄法线、交互反馈、知识系统和通用命令分发。
- 59 个动物视图沿用 `game/wildlife` 目录，导入 `../world/registerWildlifePoses`。保持显式绘制顺序。命令处理器返回 false 时不得再次执行旧钩子。
- 受检源码 ≥240 行的变更文件为 featureRegistry.ts（293）、TitleScreen.tsx（247）、iceFishingActivity.js（242）、adventureTransparency.ts、EquipmentRingRail.tsx、PortableSaveControls.tsx、toastTheme.ts（各 240）。
- 标准七项、Knip、知识系统构建与冒烟、三入口桌面与触屏、时间线和 v6 浏览器测试均已通过。1,230 项单测全部通过。详见 [AI_HANDOFF.md](AI_HANDOFF.md)。
- 尚未执行全量跨浏览器回归及远端 CI。后续可复查知识系统大包警告与现有依赖例外，保持已发布存档的读取与迁移兼容。

Codex · CI review on 0211393 · #44 → #45 → #47 → #48. Previous R11 handoff at 1f0fcba:docs/HANDOFF.md.

- `.github/workflows/` ci-e2e.yml (268, ≥240), ci-pr.yml (86), ci.yml (253, ≥240), deploy-pages.yml (190)
- `docs/` ci-balancing.md (105), ci-pages.md (95), ci-push-dedup.md (60), ci-timeline.md (71)
- `scripts/ci/balancing/` history.mjs (133), run-plan.mjs (88), run-replay.mjs (100), weights-6.json (268, ≥240)
- `scripts/ci/push-dedup/` decide.mjs (122), query.mjs (68), run-check.mjs (26)
- `scripts/ci/timeline/` analyze.mjs (116), index.mjs (59), markdown.mjs (37), workflow.mjs (107)
- `scripts/` plan-browser-matrix.mjs (91)
- `tests/` ciBalancing.test.js (119), ciPages.test.js (210), ciPushDedup.test.js (132), ciPushDedupWorkflow.test.js (67), ciTimeline.test.js (176)
- `tests/fixtures/ci-pages/` history.json (53)
- `tests/fixtures/ci-push-dedup/` verified.mjs (55)
- `tests/fixtures/ci-timeline/` quality-94.json (45), timings-94.json (9)
- docs/HANDOFF.md (40 lines)

# Verified Items

- Node 22.24.0, pnpm 10.26.1, Playwright 1.58.2. Frozen installs, seven local gates, production, Knip, dependency budget, three golden tapes, actionlint and diff checks.
- PRs #44, #45 and #47 passed Linux, Windows, 6 native production shards (1,040 tests), 2 visual tests, mobile, touch, performance and final acceptance.
- Timeline replay of Pages run 49523125112 attempt 2 excludes copied jobs with new IDs. One production shard ran for 996 s. Twelve shards carried over, including visual.
- Push observation preserved both platform jobs. Six-shard paired discovery matched all 1,040 production IDs per arm. Missing twelve-shard weights selected native.
- Pages checks cover early and late supersession, malformed outputs, failed checks, API errors, reruns and approval races with offline inputs.

# Unverified & Known Risks

- #45 passed after failed-job reruns for Windows title startup timeouts and a simulated clock race in Ocean of Milk. No test or limit changed. Monitor recurrences.
- Real stale pushes, protected approval races, merge queue, manual paired trials and equivalent Push skipping remain unverified. A running matrix can finish after main advances.
- R11 hardware WebGL pacing and the real-device impact of the terrain bake still need measurement.

# Locked Interfaces & Constraints

- Preserve v1 timing artifacts, planBrowserMatrix(parts, list), PR 6 / main 12 plus independent visual, one worker, zero production retries, 105% and Windows P95.
- Default Push observation. Keep CI_PUSH_DEDUP disabled. Native remains the default. Only manual experiments on main can use reviewed weights.
- Preserve artifact IDs, pages serialization, both final ref checks, and the verified/superseded contract. Unknown early tips continue checks. Unknown final tips block release.

# Next Turn Tasks

1. Check the latest Pages runs for supersession, deployment evidence and repeated browser failures before changing any rollout.
2. Collect ten comparable same-build pairs per shard count and review coverage, slowest shard and cumulative cost before any decision.
