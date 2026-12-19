# F0-B · Content validation
Original base `ec83c5f5936fa98c4e4a4008089a83bef46a5b0e` · integration self-check by Codex.
F0-A verified by Pages run 50307219458. No local checkout.
- scripts/validate-data.mjs (95 lines)
- scripts/lib/nested-content.mjs (142 lines)
- src/frontend/src/core/schema/crossRefGraph.ts (270 lines)
- tests/nestedContent.test.js (107 lines)
- docs/prompts/f0-b.md (21 lines)
- docs/handoffs/pack-f0-b.md (40 lines)

## Contract
- One parsed map per CLI invocation. Preserve top-level snapshot and all legacy rules.
- Node recursive enumeration mirrors tests/run-unit-tests.mjs. Keep the runtime-created tree test mandatory.
- Content metadata follows roadmap F0, constitution §2/C5 and timeline/types.ts.
- Accept a record or list, with one key or a nonempty list. Preserve domain payload fields.
- Explicit IDs use the containing content domain. Do not infer IDs from file names or references.
- Echo definitions come from echoView({}) only. No optional-domain bypass for these links.
- validateContent returns per-file parsed values/schema status, definitions, references, errors and warnings.
- All four roots absent on base. No final payload schemas or runtime imports yet.
- New validation stays in scripts. Runtime data loading, event and save contracts remain locked.
- Historical AI index untouched due to overlapping PRs and the blocked full-file upload.

## Original verification
- Static review complete. See draft PR for actual checkouts, results and run URLs after push.
- Existing Actions run pnpm validate:data and pnpm test. No standalone targeted workflow available.
- Require nestedContent, blueprintAndCrossRef, dataValidator and auxiliaryData plus automatic Quality Gate.
- No manual game testing, production content integration, merge or deployment.

## PR #74 follow-up · independent re-review pending

- Synchronized main `7e0dc14c5599d0ad6743e4973baf5f4b62c14814` via `198b8ced70d378c4b49d946c3c8bd53aa9ab3b63`. All six original F0-B blobs matched at sync.
- Original [shard failure](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50314451486/job/155202918262) at 773d64e, tested c216c8f. Keep the original task baseline for provenance.
- Separate product fix `c45f2430c9bcb8167d73eef3a9fa1c7226e60745` changes src/frontend/src/survival/survival.css (1514 lines) and tests/e2e/transparency-touch.smoke.spec.ts (138 lines).
- Trace 17238581172, call@12320 shows a weather transition and a 48px canvas shift. Event targets below were measured separately.
- On verified-game-1 artifact 17233343699 use Chromium touch 430×850, Arial body and Times New Roman zone to reproduce runner metrics. Save seed 3275121217, hero (88,264), age 0.
- Freeze before reload. Advance in 32ms simulation steps to the meadow, tap twice, hold the third touch across the first Fox Wedding Sunshower and release at the same point.
- Five paired trials. Old hearts wrapped from three rows to six, canvas top 235.484375 → 283.484375, click hit a DIV, automation 0/5. With the CSS override, top 283.28125 throughout and automation 5/5.
- Compact frames reserve health width and scrollable status and log space. Preserve full text, normal click handling, phase/dialog guards, saves, input sequence and F0-B discovery.
- Local Playwright 1.58.2 on the production artifact with CSS override, one worker, zero retries. New regression failed on original CSS. Both transparency-touch and myth-weather specs passed together (7/7) after the fix.
- [Draft and hosted evidence](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/74) record final head, actual test checkouts and outcomes. Physical devices unverified. Web index remains pending after the previously blocked full rewrite.

## PR #74 minimal follow-up from a252bdf022a963531747443008f1228433b44967

- Base remains 7e0dc14c5599d0ad6743e4973baf5f4b62c14814. Keep full discovery and include nestedContent exactly once in filtered runs.
- Focused HUD regions own arrows and Space. Reset the log only when its message changes. Keep all gameplay keys on the canvas.
- Node 24 isolated probe with stubbed DOM and Vite loader: log ArrowDown/Space cancellations 2 → 0, attacks 1 → 0. Canvas stayed 2/1. Selection, deduplication and log reset passed.
- The CLI regression launches filtered runs. Browser checks cover both widths, real scrolling, save feedback, canvas control and weather-only geometry during touch.
- Follow-up files and line counts
  - tests/run-unit-tests.mjs (47)
  - tests/unitSelection.test.js (16)
  - src/frontend/survival.html (188)
  - src/frontend/src/survival/inputKeyboard.js (166)
  - src/frontend/src/survival/hudOverlay.js (154)
  - tests/e2e/survival-keyboard-feedback.smoke.spec.ts (207)
  - tests/e2e/transparency-touch.smoke.spec.ts (153)
- This pack is 56 lines. See PR #74 for automatic runs and tested SHAs. Independent prompt R, physical devices and owner acceptance remain pending.
