# F0-E · Explicit event parents

[Task](../prompts/f0-e.md) · work/f0-e → main · baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced` (merged #80)
[Owner decisions A–C](../OWNER_DECISIONS.md#f0-e-semantic-parents) · [Family rules](../F0_EVENT_BASELINE.md#parent-relationships-by-family) · [Prior pack](pack-f0-d.md)

## Delivery
- src/frontend/src/timeline/events.ts (271) resolves parents against the verified prefix after retry comparison. The last settlement and active form identify the open trip. Validated discoveries currently identify only the valley sluice.
- tests/semanticParents.test.ts (158) covers all 12 families, explicit and omitted parents, identical retries across visits and invalid tails.
- tests/eventBaseline.test.ts (295) moves the unrelated plans parent from readable input to v6 rejection. It checks stored bytes, cold reads, corrected return and refusal to overwrite a checksummed invalid world.
- tests/timeline.test.ts (198) and tests/timelineRecovery.test.ts (224) retain the old links as negatives and exercise checkpoints, next identity, relics and receipts.
- docs/F0_EVENT_BASELINE.md (97), docs/OWNER_DECISIONS.md (77), docs/prompts/f0-e.md (9), docs/handoffs/pack-f0-e.md (35), docs/AI_HANDOFF.md (6834, +1 only).
- No writer, public type, v6 format, graph, player content, workflow or gate change. A wrong parent blocks recovery even with a valid checksum. Preserve the source for investigation. No repair or migration.

## Local evidence
Linux, Node 22.24.0, pnpm 10.26.1, base plus candidate changes before commit. Standard unit runner automatically includes nestedContent.
- Focused 85/85 via node tests/run-unit-tests.mjs with tests/{semanticParents,eventBaseline,canalObservationHistory,forestFutureDeer,timelineRecovery,worldV6,worldV6Codecs,worldHistoricalAuthorization,timeline,eraCommands,presentCamp,goldenTapes}.test.ts.
- Supplemental strict tsc including all four changed tests passed in a disposable copy. Full pnpm test discovered all ten new cases and passed 1324/1324.
- First full run passed. Concurrent with mutation probes after the last test edits, spatialRuntime.test.ts hit 1.226 ms against the <1 ms max (1323/1324). Standalone passed 14/14 at 0.543 ms max. Full run without competing probes passed at 0.366 ms max. Cause unconfirmed. Threshold unchanged.
- pnpm typecheck, check, depcruise, validate:data, check:swc, check:tapes, build (root base), check:production, depcruise:budget and check:bundle passed. Both budgets use baseSha. Source checks and build precede the last test-only assertions for replay and nonempty checkpoints.
- See the draft for final hygiene, head, integration candidate, automatic checks and scope. No manual Actions.

## Disposable failure probes
Run the same unit runner with semanticParents, eventBaseline, timeline and timelineRecovery. Base production plus final tests failed 11 of 44. Candidate passed 44/44 before and after single mutations to events.ts. All 15 mutations triggered assertion failures.
- Accept any existing ID (11 failures), superseded visit (2), closed trip (2), arbitrary blueprint (1) or parents on the five independent actions (3).
- Drop the observation ID check (2), day (1), zone (1), landmark (1), family (1) or era (1).
- Check the current trip before deduplication (6), omit parent from replay equality (3), accept only the prefix (11) or strip an invalid reference (11). Restored source matched the candidate. No probes in the branch.

## Limits
The v6 tests use in-memory storage and opaque shard bodies. The four prior goldens still cover the unlinked path. Neither a valid link nor an observation proves a sighting. No old-build corpus or real device certification.
Item 5 semantic rejection implemented for review. Independent review and owner acceptance pending. No F0-min sign-off, F1 implementation, merge, deployment or release.

## 2026-12-19 · Independent review follow-up I1–I3
The independent review of [#81](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/81) at 9040db1b674014a3335ffd5ba6354aef74f3cac0 requested stronger regression coverage. Original delivery and CI evidence above apply to that head. This follow-up changes only the two tests and this pack.
- tests/semanticParents.test.ts (200) now owns both journal replay cases. I1 checks zone and day separately with and without a parent, retaining add/replace/remove, timestamp retries, projection, progress and next-ID checks.
- tests/eventBaseline.test.ts (300) covers I2 with three independently repacked manifests plus the wrong-parent case. Require the specific error on cold read and create, no writes or removals, original bytes restored by the fixture, and successful replay of the earlier east transfer with its receipt. Opaque in-memory shards only.
- I3 captures rev 4 before the first invalid return. Check both invalid batches against that baseline and observe every storage mutation, then confirm the corrected return at the same revision and transaction ID. docs/handoffs/pack-f0-e.md (55). Existing F0-E index entry retained. No runtime, decisions, save, gate or F1 changes.
- Isolated Linux Node 24.24.0 TS/SSR loader, reviewed head plus test edits. Both files 25/25. Expanded run 86/86 before, 89/89 after and again after probes. Includes 27 non-property cases extracted from timeline, timelineRecovery and worldV6. Three fast-check cases excluded locally. Standard runner: node tests/run-unit-tests.mjs tests/semanticParents.test.ts tests/eventBaseline.test.ts
- Disposable single mutations: omit zone or day from replay equality (2 failures each), omit parent (3), remove reconstruction equality (3), defer transfer planning with commands until after inactive slot write (1, survival:A).
- Lead verification only. At that revision the A–C source was unverified. See the 2026-12-20 confirmation below for current authority.

## 2026-12-19 · Windows ink hotkeys follow-up
- At `59c790e2969fad3d178e31f5ac310200be2eda29`, [push Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50546756758/job/155966597263) ended in ink drain after X at 1 HP. [Same-tree PR Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50546760796/job/155966567908) passed. Exact V consumption tick unknown.
- tests/e2e/ink-hotkeys.smoke.spec.ts (76) retains new-game checks, then uses the reshape cooldown fixture's protected start. tests/e2e/adventure-save-fixture.ts (77) shares the active-run import path. Preserve lethal drain/backlash tests, runtime, timeouts and gates.
- Static comparison only for this revision (pack 60 lines). Check Windows and Linux smoke plus production hotkeys, reshape cooldown and both defeat cases on [#81](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/81). Stop at automatic CI trigger. Independent review pending.

## 2026-12-19 · Adventure primary selection (F)
- Follow-up to `b3cd6ece92914a74e439389efed850e48d7047b6`. [Push](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50551426499) and [PR](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50551431841) both failed Linux and Windows smoke at the fixed production key before any ink keypress.
- tests/e2e/adventure-save-fixture.ts (87) compares primaries across acknowledged manual save. tests/fixtures/adventurePrimary.ts (46) requires one changed primary, correct build and generation, valid run ID and advancing revision on replacement.
- tests/adventurePrimary.test.ts (59) covers both builds, later generations, coexistence, rotation, ambiguity, wrong scope and malformed/stale data. No export edits, direct storage writes, runtime, checksum, timeout or gate changes.
- Node 24.24.0 isolated TS (local module extension adapted) passed 6/6. Seven disposable faults caught: plain only, no generation/build checks separately, first match, stale revision, unchanged primary, backup accepted. Mock Page flows passed for smoke and production.
- Standard runner: `node tests/run-unit-tests.mjs tests/adventurePrimary.test.ts`. Pending automatic Linux/Windows smoke and production browser verification including hotkeys, cooldown and lethal controls. Stop at trigger. Independent review and owner acceptance pending. Pack now 60 lines. Existing F0-E index retained. No PR state change, manual run or rerun.

## 2026-12-19 · W3-A · Keyboard setup for ink hotkeys
- At `64e059456617146164ec53ec4c6e7d3e5c906de8`, [push Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50556009045/job/155995528209) passed in 33.1 s for this case. [PR Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50556014333/job/155995474758) exceeded 60 s before the first ink key after successful import. Production matrix skipped.
- tests/e2e/ink-hotkeys.smoke.spec.ts (77) alone opts in. tests/e2e/adventure-save-fixture.ts (99) checks visibility and enablement before targeted Enter for Import Save, Replace Save and Continue Game. Default clicks, F selection, chooser, real import, assertions, runtime, storage protections and gates retained.
- Node 24.24.0 isolated TS with adapted imports: 6/6 primary tests, 8 mock flows (two builds, two input paths, resume on/off), 6 negative button checks and spec syntax passed. Pack 60 lines. Browser timing and stability unverified. Check automatic Windows/Linux smoke and production controls later. Stop at trigger. Independent review pending.

## 2026-12-20 · Owner confirmation for [#81](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/81)
- The owner adopted [A–C](../OWNER_DECISIONS.md#f0-e-semantic-parents) for the existing candidate `57738d997284ea64b9609ea588189b39c5d57642` from this confirmation forward. Unverified earlier authorization does not imply a defect in the decisions. No retroactive grant.
- Only docs/OWNER_DECISIONS.md (79) and docs/handoffs/pack-f0-e.md (60). Checked the pinned decision scope and documentation diff. Keep Draft and stop once automatic CI starts. Independent sign-off and owner acceptance remain separate. No merge or F1 start.
