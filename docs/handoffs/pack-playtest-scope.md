# Development save scope · [Task](../prompts/playtest-scope.md) · [Draft #80](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/80)
work/f0-d → main · baseSha `0a6b46f3cfb75ec2f6770f3c7a87aa62e2353ab3`
Starting candidate `49b11f73e89cb8375d798c7c05880eda992cc10e` · [original F0-D evidence](pack-f0-d.md) applies to that revision only.
The owner authorized this follow-up on the existing branch. No production, CI, storage key or constitution edits.

## Decision and impact

- [Owner scope](../OWNER_DECISIONS.md#development-builds-and-saves) supersedes cross-build playtest obligations, including Pages. Keep D1/D4 and constitution §8.3 protections.
- Vite DEV generation scoping does not reset Pages keys. No save deletion, forced rejection, migration or retrospective guarantee.
- Test current recovery and preserve the meanings of earlier events in the same world. Synthetic old inputs exercise code still present.
- F0-min 4 now documents this boundary. Item 5 still has a readable wrong parent. No new parent rule or D7 inference approved.
- F1 evidence design may continue. Old playtests do not block it. See [remaining requirements](../F0_EVENT_BASELINE.md#evidence-matrix).
- A proposed the plan, B corrected test scope and checklist coverage, A rechecked and added constitutional safeguards. Candidate review pending.

## Changed paths and final line counts

- AGENTS.md (62), README.md (98), docs/OWNER_DECISIONS.md (60), docs/F0_EVENT_BASELINE.md (64)
- docs/EMBERWOOD_ROADMAP_v2.3.md (491), docs/MVP_CHECKLIST.md (411), docs/AI_HANDOFF.md (6833, +1)
- tests/canalObservationHistory.test.ts (168), tests/eventBaseline.test.ts (190), tests/worldV6Codecs.test.ts (144)
- tests/e2e/survival-frontier.smoke.spec.ts (118), docs/prompts/playtest-scope.md (6), docs/handoffs/pack-playtest-scope.md (26)

## Checks

Linux Node 22.24.0, pnpm 10.26.1, starting candidate plus test edits. Focused runner passed 69 tests including nestedContent.
Run node tests/run-unit-tests.mjs tests/{eventBaseline,canalObservationHistory,worldV6Codecs,worldV6,worldHistoricalAuthorization,timelineRecovery,eraCommands,forestFutureDeer,timeline,presentCamp}.test.ts
See PR for updated revision, integration and browser evidence. The E2E path now selects browser checks. No device or release acceptance.
