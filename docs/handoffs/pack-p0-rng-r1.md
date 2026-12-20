# P0 R1 · Protect the Survival plant loot cursor

[Draft #82](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/82) · codex/survival-rng-isolation → main · [P0 history](pack-p0-rng.md) · [Save policy](../OWNER_DECISIONS.md#development-builds-and-saves)
- Integration baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced`
- Reviewed pre-fix headSha `24a3e761949971e6654c67d164eedeaf55ef2984`. Clean worktree at start. Owner requested strict current saves under option A. No migration or cross-build acceptance required.

## Contract and reproduction

- Keep generation 6, payload 8, world v6, existing slot keys, receipts, device unlocks, replay formats and loot tables. No deletion or automatic repair.
- Create a fresh cursor in newSurvivalWorld. During hydration, readPlantLoot(raw) returns an independent copy for a uint32 including zero, otherwise null. Reject before mutating the payload. Only the existing pre-v8 conversion can initialize an absent cursor. All current saves require it.
- Standalone slots use the existing damaged-world picker and raw archive export. File preparation and v6 import or cold reads reject invalid data before publication. Pre-P0 g6/v8 worlds missing the cursor also fail closed. A valid but incorrect uint32 cannot be distinguished by this field check.
- Create a world, dig a snow berry bush, chop a two-HP mature frost pine once and save. Remove plantLoot or substitute {} or {rng:-1}. Retry loading, exporting and importing. Preserve original bytes and prevent publication. Valid restores must match the uninterrupted final hit and cursor.

## Files relative to the reviewed head

- src/frontend/src/systems/survival/plantSystem.ts 237 and src/frontend/src/survival/{newSurvivalWorld.js 79, saveCodec.js 219}.
- tests/{survivalBatch2.test.js 160, survivalPlantRng.test.js 228, survivalPlantCheckpoint.test.js 110, e2e/survival-checkpoint-protection.smoke.spec.ts 254*}. The Batch 2 fixture now carries a valid zero cursor.
- docs/{AI_HANDOFF.md 6835* index only, handoffs/pack-p0-rng.md 29, handoffs/pack-p0-rng-r1.md 26}. * marks files at least 240 lines.

## Local evidence

- Windows, Node 22.23.5, pnpm 10.26.1, uncommitted R1 delta. Run `node tests/run-unit-tests.mjs tests/survivalPlantCheckpoint.test.js tests/survivalPlantRng.test.js tests/survivalBatch2.test.js tests/worldV6Codecs.test.ts`. Three failures before the fix, then 19/19 passed including cold reads with valid shard checksums. Particle comparisons remained 0/100 different for both emitters and full particles.
- Synthetic memory experiments, seeds 1–100. Each corruption previously loaded 100/100 and changed 92 next drops. After R1 all 300 inputs returned damaged and retained their bytes. All 100 intact controls matched. With seeds 0 and 4294967295 added, standalone and v6 reloads each matched uninterrupted play 102/102.
- pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1323 passed), build, check:production, check:bundle, check:tapes (3 passed), depcruise:budget against integration base (0 errors, 0 warnings) and knip passed. Plain depcruise ignored 37 existing exceptions. The sandbox account failed SWC ownership checks. The normal Windows account passed with Git Bash and jq available, KNIP_DISABLE_RAW_TRANSFER=1.
- Production Chromium, `pnpm exec playwright test survival-checkpoint-protection survival-world-import-intent survival-action-save-retry world-transitions` passed 26/26 including retry and exit with damaged cursors. `pnpm exec playwright test -c playwright.gate.config.ts` passed 6/6 on desktop and simulated landscape touch.
- Verify automatic Actions against the pushed head and test merge. Independent review pending. No physical device test, manual CI, merge, deploy or owner acceptance.
