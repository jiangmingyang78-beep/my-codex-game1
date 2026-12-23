# [art-ground](../prompts/art-ground.md)

2026-12-23 · Owner-authorized draft only. Original baseSha and integration base are 240517a459520e203c94dfbcf14f352bedcb0d54.
A periodic shear and cooler moss shadows group light across cells. Broken glints preserve all four water phases. No tuft, flame or collision changes.
Three owner references are external. Compare to #150 at seed 42. No lab import, Forest Edge change, gameplay, save, input, timing or baseline edit.

## Files
- src/frontend/src/data/survivalTerrain.json (92 lines)
- src/frontend/src/game/textures/survivalShoreArt.ts (196 lines)
- src/frontend/src/survival/terrainPatterns.js (112 lines)
- src/frontend/src/survival/terrainSprites.js (266 lines (>=240))
- docs/prompts/art-ground.md (42 lines)
- docs/AI_HANDOFF.md (31 lines)
- docs/handoffs/pack-art-ground.md (22 lines)

## Evidence and next steps
Local Linux working changes over baseSha, before GitHub publication. Temporary harnesses are outside Git.
Node 24, node tests/run-unit-tests.mjs tests/survivalTerrainPatterns.test.js tests/survivalShorePreview.test.js with 02 and 06 over baseSha, 15 passed including discovery controls, negative wrapping and freeze/thaw. First draft lost cell-zero glints. Restored them and kept the test intact.
See PR and delivery for commit identities, combined checks and gaps. No independent branch CI or device claim here.
Reviewer pending. Require Prompt R and owner review of day, night and blizzard. Verify production motion, recovery and hardware performance before acceptance.
Keep concurrent index entries at integration. Roll back this pack as one unit, including its own index entry.
Restore the validated waterRamp as the single palette source. Only its six colors change in terrain data. The drawn palette, four phases, indices, collision and caches are unchanged from the draft.
