# Survival grass sea · 2026-12-23

[Task](../prompts/survival-grass-sea.md) · work/survival-grass-sea
baseSha 3830e2270c068bce04bc1637491fe1913c57a31e

## Scope and locks
Present-day Survival meadow floor only. Keep the camp center, crops, buildings, pickups, wild plants and burning cells clear of new roots. Player, existing enemies and animals cross wind-blown bands with temporary pressure and foot occlusion. Reduced motion freezes the new layer.
No lab runtime dependency, travel, story, combat, inputs, spawn, save, rendering backend or CI changes. Revert this presentation patch to roll back without migration.

Present question (C5) — how does the camp sustain hope through choices? Temporary tracks show daily passage around the camp while leaving player-tended ground clear. The existing lasting echo is the choice to spend camp resources repairing the canal and the future deer's east-bank observation (aq.obs.future_east_bank, adapters/campText.ts and adapters/futureAdapter.ts). Footfalls neither create nor change this record.
## Task diff excluding concurrent main changes
- src/frontend/src/survival/grassSea.js +178, actorFoliageUpdate.js +26/-8, terrainField.js +28/-7, rendererTerrain.js +8/-1
- Same directory, rendererFrameActors.js +2, rendererSurvivalActors.js +7/-1
- tests/survivalGrassSea.test.js +121, tests/e2e/survival-grass-sea.smoke.spec.ts +63
- docs/prompts/survival-grass-sea.md +13, docs/AI_HANDOFF.md +1 and this pack +31

## Practice and evidence
Adapt dev-lab/meadow.js to the shipped terrainField and actor depth pass. [Anchored blade tips](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass), [pre-rendered Canvas sprites](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) and [Y sorting](https://docs.godotengine.org/en/stable/classes/class_canvasitem.html) inform the implementation. No imported code or assets.
Use an immutable atlas because NormalSurface caches a paired normal by image identity. Replay only foreground intersections at feet.
Initial Windows worktree on baseSha before review fixes. pnpm build, check:production and check:bundle passed. Largest JS gzip 165729 bytes. An earlier line check found 301 lines in rendererTerrain. The shorter return passed check:hygiene.
Seed 42 west from camp, Chromium SwiftShader, 1280×760, first 20 intervals discarded, next 180 sampled. Median 16.7 ms on both. Desktop p95 rose from 83.3 to 133.4 ms. Touch D-pad moved west in emulation. No physical-device claim.
Comparison build b13f7fbce98b7386430bb450f76c96de5a6c0e70 has identical src/frontend to baseSha.
Earlier implementation passed pnpm test (1564), test:dst, typecheck, check, validate:data, depcruise and depcruise:budget. Confirm final checks in the PR.
After technical review, track livestock in a WeakMap, index foreground by row, keep low clearings beyond camp and check reload. Integration base e7dbc1e90ad3c608607ba1ac8bd0d8fe1c083a0b includes #152.
Windows on this integration with task edits passed 1565 tests, test:dst, typecheck, check, validate:data, check:hygiene, depcruise and budget, build, production and bundle (166015 bytes largest gzip), plus the extended save smoke. Restored LF locally for #152. An earlier parallel flow-field timing failure passed in isolation with Git Bash and jq available.
Same seed, west, visible game, ABBA, 60 warm-up then 120 intervals per run. Desktop p95 control 50/66.7 ms, candidate 83.4/116.6 ms. Touch 844×820 control 16.7/16.7 ms, candidate 16.8/16.8 ms. All medians 16.7 ms. Software desktop long frames remain a risk.
Technical and Prompt R reviews pending against the submitted head. Hold merge for checks and independent review.
Owner acceptance, physical hardware performance and publication remain unverified at draft preparation.

Integration follow-up on a9d988ed57628d359de188e86b59f4fad5bb2916 includes the existing tests/e2e/adventure-mirror-lamp-index.smoke.spec.ts (+2) HUD readiness fix from d8c407f.
Livestock add meadow pressure only. Skip fully offscreen strips while retaining edge overhang. Foliage and meadow unit run passed 14/14 including nested content. See PR #161 for final checks and review.
