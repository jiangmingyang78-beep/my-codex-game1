# Prompt R follow-up · records and growth rings
[Task](../prompts/prompt-r-traces.md) · [Index](../AI_HANDOFF.md) · work/prompt-r-traces
baseSha 66a861a1bacc3ba6852301766de8a5d501a33cfb (main)

## Scope and locks
- D7: keep internal status and historical prefix replay. Display Recorded and label reconstructed water.
- Era separators stay dashed, including unrelated felling and dry-channel records.
- B5: repeat the narrow-ring observation in half-dry and seedling descriptions, including passive regrowth.
- No change to graph/ancientTree/lighthouse defaults, endings, storage, receipts, event contracts or clocks.

## Changed paths and final line counts
- src/frontend/src/timeline/projections/traceGraph.ts (101)
- src/frontend/src/data/traceGraph/bank.json (28)
- tests/canalObservationHistory.test.ts (214)
- src/frontend/src/data/landmarks/ancientTree.json (25)
- tests/ancientTree.test.ts (32)
- src/frontend/src/adapters/traceGraphPanel.ts (109)
- tests/e2e/world-v6.dev.spec.ts (365)
- scripts/check-production-build.mjs (59)
- docs/prompts/prompt-r-traces.md (9)
- docs/AI_HANDOFF.md (15)
- docs/handoffs/pack-prompt-r-traces.md (29)

## Verification and transfer
- Static review: compared the three changes against D7, B5 and the base. No local build or device test.
- Draft Actions: pnpm test, world-v6.dev.spec.ts and pnpm build followed by pnpm check:production.
- Production check scans text outputs including lazy JS, raw and decoded, for dedicated markers and bilingual descriptions.
- See PR for candidate, checkout and actual counts. A clean scan only establishes absence of checked markers.
- Pending independent Prompt R and device interpretation of the graph and tree. No merge or owner acceptance.
