# [art-camp](../prompts/art-camp.md)

2026-12-23 · Owner-authorized draft only. Original baseSha and integration base are 240517a459520e203c94dfbcf14f352bedcb0d54.
Original camp drawings. PNG +406 B. Keep cells 0–19, use spare cell 20 for the bowl with rectangle fallback. Retain flame parameters.
Three owner references are external. Compare to #150 at seed 42. No lab import, Forest Edge change, gameplay, save, input, timing or baseline edit.

## Files
- src/frontend/src/assets/survival/structure-sprites.LICENSE.txt (31 lines)
- src/frontend/src/assets/survival/structure-sprites.png (1161 bytes)
- src/frontend/src/data/survivalStructureSheet.json (27 lines)
- src/frontend/src/survival/rendererStructures.js (147 lines)
- tools/structure-art/build.mjs (244 lines (>=240))
- docs/prompts/art-camp.md (46 lines)
- docs/AI_HANDOFF.md (31 lines)
- docs/handoffs/pack-art-camp.md (23 lines)

## Evidence and next steps
Local Linux working changes over baseSha, before GitHub publication. Temporary harnesses are outside Git.
Node 24, pnpm assets:structures twice identical. Temporary decoded pixel and mocked Canvas checks covered masks 1–15, isolated fallback, open/closed gates in both orientations, cache and bowl registration. Corrected the horizontal gate seam before the final check.
See PR and delivery for commit identities, combined checks and gaps. No independent branch CI or device claim here.
Reviewer pending. Require Prompt R and owner review of day, night and blizzard. Verify production motion, recovery and hardware performance before acceptance.
Keep concurrent index entries at integration. Roll back this pack as one unit, including its own index entry.
Document the new atlas source and checksum, separating the prior import notes without removing credit. No pixel or runtime changes in this follow-up.
