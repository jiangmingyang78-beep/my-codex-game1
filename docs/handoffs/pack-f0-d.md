# F0-D · Event baseline and deterministic regression

[Task](../prompts/f0-d.md) · work/f0-d → main · baseSha `0a6b46f3cfb75ec2f6770f3c7a87aa62e2353ab3`
Lead self-check only. Independent review pending. No player-facing change, production edits, save migration, CI changes or owner approval.
[Contract and evidence matrix](../F0_EVENT_BASELINE.md) · [D7 follow-up](pack-d7-observation-compat.md) · [decisions](../OWNER_DECISIONS.md#task-09)

## Delivery

- tests/eventBaseline.test.ts (189) includes deterministic fixtures, opaque shard storage and cold reads.
- docs/F0_EVENT_BASELINE.md (62), docs/prompts/f0-d.md (8), docs/handoffs/pack-f0-d.md (35).
- docs/AI_HANDOFF.md (6832, +1 only).
- No later main commit at start. #79 includes old overlay evidence and identity checks missing from the earlier review. D7 remains open.
- Item 4 baseline documented. Preserve sluice, legacy repair, grove, travel, receipts and v6. No new event or inference.
- Item 5 four goldens implemented. Semantic rejection remains blocked on owner decision. Existing unrelated plans parent survives v6.
- F1 can design and test evidence rules. Hold production pending parent scope, D7 and integration review.

## Local evidence

Linux Node 22.24.0 pnpm 10.26.1, base plus new test before documentation. Frozen install, check:swc, typecheck, check, depcruise,
depcruise:budget against base, validate:data, check:tapes and test passed. Full discovery 1311 passed including nine new cases.
Focused 72 passed via node tests/run-unit-tests.mjs with tests/{eventBaseline,canalObservationHistory,forestFutureDeer,timelineRecovery,worldV6,worldV6Codecs,worldHistoricalAuthorization,timeline,eraCommands,presentCamp,goldenTapes}.test.ts and automatic nestedContent.
Reuse F0-A atomic relic tail, D7 same-day visits, forestFutureDeer route and eraCommands gates. Adventure tapes exercise a separate runner.
Build, hygiene, hosted attempts and checkout evidence tracked in draft/delivery. No real device, full historical corpus, deployment or owner acceptance claim.

## Disposable mutation evidence

Separate source copy, standard runner with eventBaseline then canalObservationHistory plus nestedContent. Both clean runs 18/18.
F1–F9 below denote file-order test numbers in eventBaseline only. D1–D5 denote canalObservationHistory in file order.
- futureAdapter emits ridge → D1,2,3,5. Fixed wrong departure ID → D1,2,3,5.
- campReceipt uses all events for repair → D1.
- append doubles observations → F1–8 and D1,2,5.
- Ignore missing parent → F8 and D5. Ignore world → F8 and D5.
- Publication retry selects first receipt → F1–5.
- Reuse prior ecology across histories → F1–4,7,9 and D1,2.
All eight failed. Restored source matched original recursively. No mutation in candidate.

## 2026-12-19 · Parent replay follow-up

[Draft #80](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/80) continued from c3a3343661a645e595bf6d55f7786f7c0f3d6f76 after the [playtest scope update](pack-playtest-scope.md). The original results above describe the first candidate only.
Owner scope covers tests, fixtures, contract documentation and handoff. No changes to runtime, storage, event contracts, decisions or gates.
- tests/eventBaseline.test.ts (255) checks exact rejection reasons and self-reference. Three new tests cover dispatch, restore and same-build v6 recovery.
- docs/F0_EVENT_BASELINE.md (74) distinguishes parent identity from meaning, fixture scope, codec reads, card wording and snapshot provenance.
- docs/handoffs/pack-f0-d.md (47) records this follow-up in the existing indexed task.
- Linux Node 22.24.0 / pnpm 10.26.1. Run the 11-file focused command above with nestedContent. All 75 passed. A separate strict tsc run including the test passed.
- In a disposable copy replacing the parent in timeline/events.ts payload equality with undefined failed exactly the three new cases. Restored copy passed 75/75.
- Item 4 documents the current boundary. Item 5 covers changed-parent retries. First-delivery semantic parents and D7 graph claims still await owner decisions.
- F1 evidence design can continue. No production approval. See the draft for the new head, full checks and automatic runs. Independent re-review pending.

## 2026-12-19 · Owner follow-up after parent replay tests

Continues from 413e0546e7dcdcd27d3a16d6a5778733b159971f. Earlier pending-decision statements above describe their respective revisions.
- [Owner record](../OWNER_DECISIONS.md#f0-d-observations-and-parents) adopts the D7 evidence distinction and the order of work for semantic parents.
- [Family analysis](../F0_EVENT_BASELINE.md#parent-relationships-by-family) proposes relations and counterexamples. Formal validation and item 5 acceptance remain open.
- Documentation only. No changes to tests, runtime, storage, roadmap acceptance, F1 or CI. Check links, hygiene and the focused suite. See the draft for results.
- docs/OWNER_DECISIONS.md (69), docs/F0_EVENT_BASELINE.md (90), docs/handoffs/pack-f0-d.md (55). Independent review pending.
