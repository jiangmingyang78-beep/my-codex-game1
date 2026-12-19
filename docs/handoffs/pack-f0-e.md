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
- Check the current trip before deduplication (6), omit parent from replay equality (3), accept only the prefix (11) or strip an invalid reference (11).
- Restored source matched the candidate. No probes in the branch.

## Limits

The v6 tests use in-memory storage and opaque shard bodies. The four prior goldens still cover the unlinked path. Neither a valid link nor an observation proves a sighting. No old-build corpus or real device certification.
Item 5 semantic rejection implemented for review. Independent review and owner acceptance pending. No F0-min sign-off, F1 implementation, merge, deployment or release.
