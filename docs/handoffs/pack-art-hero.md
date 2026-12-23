# [art-hero](../prompts/art-hero.md)

2026-12-23 · Owner-authorized draft only. Original baseSha and integration base are 240517a459520e203c94dfbcf14f352bedcb0d54.
Front, back and side hood, folds, clasp and boots redrawn. Only heroPatterns, cloak colors and the local hero palette change. Existing action, mirror and armor paths retained.
Three owner references are external. Compare to #150 at seed 42. No lab import, Forest Edge change, gameplay, save, input, timing or baseline edit.

## Files
- src/frontend/src/data/survivalSprites.json (303 lines (>=240))
- src/frontend/src/survival/characterSprites.js (109 lines)
- docs/prompts/art-hero.md (42 lines)
- docs/AI_HANDOFF.md (31 lines)
- docs/handoffs/pack-art-hero.md (20 lines)

## Evidence and next steps
Local Linux working changes over baseSha, before GitHub publication. Temporary harnesses are outside Git.
Node and source comparison against baseSha checked all three 13x15 grids, allowed symbols, separated boot soles and unchanged non-hero data. Action and equipment renderers unchanged.
See PR and delivery for commit identities, combined checks and gaps. No independent branch CI or device claim here.
Reviewer pending. Require Prompt R and owner review of day, night and blizzard. Verify production motion, recovery and hardware performance before acceptance.
Keep concurrent index entries at integration. Roll back this pack as one unit, including its own index entry.
Follow-up to #151: restore cloak.b shared by animated sleeves. The original swing paint hash now passes unchanged (node tests/run-unit-tests.mjs tests/survivalHeroSwingArt.test.js, 9 including discovery controls).\n