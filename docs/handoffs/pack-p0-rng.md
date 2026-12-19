# P0 · Survival plant loot and safe world allocation

[Task](../prompts/p0-rng.md) · [Draft #82](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/82) · codex/survival-rng-isolation → main
- Original baseSha `a6d6e66c31346970a10d2fc9ef6a361741aa1509`
- Pre-sync headSha `787fd1de7a25b1082b94f2697f4c2e893a29530f` · [original handoff](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/787fd1d/docs/AI_HANDOFF.md) · [earlier push checks](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50540092549)
- Integration baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced` · [E0 checkpoint constraints](e0-save-integrity.md)
- The original draft conflicted in both handoffs and save.js. Keep the main milestone log intact and index this record at the end of AI_HANDOFF. Three pre-existing local design files matched an earlier main revision and were preserved outside the patch.

## Contract

- Each world owns survival.plantLoot.rng. [R1](pack-p0-rng-r1.md) supersedes the original fallback. New worlds derive the stream once. Current saves require a valid uint32, including zero. The file counts and checks below describe the pre-R1 integration.
- Both actChopPlant and harvestCrops inject `() => drawIsolatedStream(survival.plantLoot)` into the existing chopPlantAt and harvestCropChain parameters. The latter forwards it to harvestPlantAt. Keep fixed yields free of draws and preserve stream order on continue.
- Against the integration base the only save.js change is `const id = String(crypto.getRandomValues(new Uint32Array(1))[0]);`. Retain the 32-attempt limit, catalogue checks, current and legacy occupied-slot checks, recovery UI, stale-write guard and live-world path. Explicit seed parsing, map generation, v8 payload, v6 shards, device progression and replay contracts stay unchanged.
- The old unit fixture released memory storage before readCheckpoint. It now keeps storage through test cleanup. The browser collision test targets only a one-word Uint32Array and delegates other Web Crypto requests. All original recovery and byte-preservation assertions remain.

## Changed files relative to the integration base

- src/frontend/src/systems/survival/plantSystem.ts 239.
- src/frontend/src/survival/ — farmCoordinates.js 203, farmCultivatedTools.js 238, newSurvivalWorld.js 79, save.js 283*, saveCodec.js 209, survivalRunContext.d.ts 147.
- tests/ — fixtures/survivalFarm.js 120, survivalBatch5c.test.js 152, survivalPlantRng.test.js 224, e2e/survival-checkpoint-protection.smoke.spec.ts 232.
- docs/ — AI_HANDOFF.md 6834* (+1), prompts/p0-rng.md 7, handoffs/pack-p0-rng.md 29. A star marks ≥240 lines.

## Local integration evidence

- Windows, Node 22.23.5, pnpm 10.26.1. Tested the uncommitted combination of the two parents and the resolutions above. Git Bash and jq on PATH, native SWC user cache, KNIP_DISABLE_RAW_TRANSFER=1. Git auto-CRLF caused the first Biome failure. Restoring repository LF endings left no unrelated source diff.
- `node tests/run-unit-tests.mjs tests/survivalPlantRng.test.js` exercises actSurvival on stage 2 frost_pine with one HP, comparing the final strike with and without leafBurst(50, 50, 3) for seeds 1–100. Emitter-only mismatches fell from 96 to 0 and full particles from 91 to 0 in the original experiment. Both integrated comparisons again returned 0/100. Coverage includes continuous actions, fixed drops, chain harvests, save continuity and collisions.
- pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1,321 passed), build, knip, check:production, check:bundle and depcruise:budget 8a7f0ab passed. Plain dependency checks used the existing 37 exceptions. Budget reported zero errors and zero warnings.
- `pnpm exec playwright test survival-tree-feedback survival-crop-pickup-flight survival-farming-first-steps survival-seed-preview survival-action-save-retry world-transitions survival-checkpoint-protection survival-world-import-intent` passed 38/38 including all 11 checkpoint protection cases. `pnpm exec playwright test -c playwright.gate.config.ts` passed 6/6 on desktop and emulated landscape touch.
- Check automatic Actions against the new head and GitHub test merge after push. The earlier push did not cover these parents together. No manual reruns, physical-device tests, independent review, owner acceptance, merge into main or deployment.
