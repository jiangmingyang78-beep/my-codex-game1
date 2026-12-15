# Tool & Changed Files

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
