# F2-A · Root Veins
Owner task on `feat/f2a-ancient-tree-data` · [index](../AI_HANDOFF.md) · [B5](../NARRATIVE_SPINE.md)
baseSha `d21e4f9a32d376c51fb93b69f52bce55313b999c` (main).

## F2-B interface
- Call ancientTree(ecology, flags) with futureEcology output and the same world's ContentFlags.
- Disabled returns null. Enabled returns variant, mode, title and description (en/zh).
- Valley cover below / at / above initial 50 maps to halfDry / baseline / seedlings.
- Days already advance cover. Natural growth and replanting can look alike. Never infer irrigation or a prior cut.
- Keep the hand-laid stone ring in every view. No score, reward, penalty or forced causal link.
- No client import yet. Use a compile-time flag at the future view boundary and verify disabled chunks.
- No new event needed here. Owner decision required before adding knowledge or observation records.
- Keep v6, journal validation, grove echo, balance and feature defaults unchanged.

## Paths and line counts
- src/frontend/src/data/landmarks/ancientTree.json 25, src/frontend/src/timeline/projections/ancientTree.ts 19
- scripts/validate-data.mjs 96, scripts/lib/nested-content.mjs 203, tests/ancientTree.test.ts 29
- docs/AI_HANDOFF.md 11 (+1), this pack 23

## Evidence
- Linux Node 24.24.0, pnpm 10.26.1: targeted 6/6, full 1380/1380, typecheck, check, data, hygiene, dependency checks and build passed. All 56 JS files omit the localized tree copy.
- See draft for local checks on the candidate tree and automatic Quality Gate status.
- No scene, assets, audio, browser or device testing. Independent review and Prompt R pending.
