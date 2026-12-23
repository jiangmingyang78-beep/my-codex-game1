# [art-rocks](../prompts/art-rocks.md)

2026-12-23 · Owner-authorized draft only. Original baseSha and integration base are 240517a459520e203c94dfbcf14f352bedcb0d54.
Original indexed patterns shared between the atlas and fallback. PNG +207 B, data +734 B. Existing copper and iron veins still take precedence.
Three owner references are external. Compare to #150 at seed 42. No lab import, Forest Edge change, gameplay, save, input, timing or baseline edit.
The adjacent LICENSE.txt documents the earlier DawnLike import. Its process description is historical. Preserve attribution and reconcile that text before release under separate scope.

## Files
- src/frontend/src/assets/survival/rock-sprites.png (1636 bytes)
- src/frontend/src/data/survivalRockArt.json (89 lines)
- tools/rock-art/build.mjs (110 lines)
- docs/prompts/art-rocks.md (44 lines)
- docs/AI_HANDOFF.md (31 lines)
- docs/handoffs/pack-art-rocks.md (21 lines)

## Evidence and next steps
Local Linux working changes over baseSha, before GitHub publication. Temporary harnesses are outside Git.
Node 24, pnpm --config.verify-deps-before-run=false assets:rocks and preview identical after pnpm 11 auto-install blocked. Chromium 143 isolated Canvas harness checked 16 silhouettes, 48 atlas/fallback comparisons, corrupt image and cache. Simulated quartz/frost light registration.
See PR and delivery for commit identities, combined checks and gaps. No independent branch CI or device claim here.
Reviewer pending. Require Prompt R and owner review of day, night and blizzard. Verify production motion, recovery and hardware performance before acceptance.
Keep concurrent index entries at integration. Roll back this pack as one unit, including its own index entry.
