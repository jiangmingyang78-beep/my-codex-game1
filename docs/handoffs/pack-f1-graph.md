# F1 · Camp trace graph
Owner task on `feat/f1-trace-graph` · [index](../AI_HANDOFF.md) · [evidence limits](../F0_EVENT_BASELINE.md)
baseSha `db481e0c27901dc4a5944bc3098cf7ba9e263419` (main). Independent reviewer and Prompt R pending.

## Scope
- The graph flag is false. One constant feeds frozen defaults and lets the build remove the UI.
- A camp dialog reads the current verified journal on open. Connections group eras without asserting causality.
- Plans (B2) hint at camp works. A recorded repair (B3) hints at the east bank. Valley felling stands alone.
- A unique matching valley observation in a completed deer trip records the action. Rebuild channel state at that sequence.
- Witnessed refers to the record. Position, perceived water and deer tracks cannot be proven. No B1 evidence added.
- No event, parent rule, save, balance, reward, workflow or production override changes.

## Changed paths and lines
Under `src/frontend/src/`:
- core/features/flags.ts 44, adapters/campPanel.ts 134, adapters/traceGraphPanel.ts 71
- data/traceGraph/{cellar,camp,bank}.json 15/23/28, timeline/projections/traceGraph.ts 101
- At root, tests/canalObservationHistory.test.ts 203 and tests/e2e/world-v6.dev.spec.ts 235
- docs/AI_HANDOFF.md 10 (+1) and this pack

## Local evidence
Windows, Node 22.23.5, pnpm 10.26.1, working tree on baseSha before commit.
- Passed typecheck, validate:data (traceGraph PASS), check:hygiene, depcruise (37 known ignored), depcruise:budget against baseSha (0/0).
- pnpm test passed 1378/1378 on its own. A concurrent run failed the spatialRuntime weighted flow timing at 11.891 ms.
- pnpm check flagged CRLF formatting. Same Biome config and check on an isolated LF copy passed all 1215 files.
- Build, production entry checks and bundle passed (1538484 gzip bytes). Disabled build omitted graph copy.
- E2E_TARGET=development pnpm exec playwright test world-v6.dev.spec.ts -g "Camp trace graph" passed.
- The page fixture enables only its own Vite module. It checks off/on, keyboard dismissal, narrow width and unchanged history.
- Production present-camp.smoke.spec.ts passed. playwright.gate.config.ts passed 6/6 desktop and emulated touch.
- Pending automatic CI. No full E2E, hardware playtest, owner acceptance, merge or deployment.

## PR #86 follow-up on 57a0529
- [Windows failure](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50629111002/job/156223636524) reached KeyC at 56 s after a slow import. Keep 60 s and all assertions. Check button readiness concurrently and use 800×500 for ink input.
- tests/e2e/{adventure-save-fixture.ts 98, ink-hotkeys.smoke.spec.ts 79, world-v6.dev.spec.ts 246}. Camp dialog 108 lines in adapters/traceGraphPanel.ts.
- scripts/{validate-data.mjs 96, lib/nested-content.mjs 183}, tests/nestedContent.test.js 127. Require node files, IDs, reveals and localized text. .gitattributes 6 limits LF rules to additions.
- Local Windows checks passed on the updated source. Targeted node --test 36/36 via the Vite loader, pnpm test 1379/1379, pnpm check on LF checkout, typecheck, data, hygiene, dependency checks and build budgets.
- Headless 8/8, gate 6/6 and enabled fixture passed. Separate 740×360 probe covered all three statuses, both connector styles, backdrop and two list items. No full-e2e request.
