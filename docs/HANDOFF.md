# Tool & Changed Files

**Codex**, Windows playtest of the uncommitted Batch 41 checkout. Baseline `35626e9` matches GitHub main. Batch 40 remains separate.
- GameSceneView.ts (189), FrostbarkNuthatch.ts (64), adventureFrostbarkNuthatch.json (39): original cosmetic daylight bird at Frozen Brook.
- adventureFrostbarkNuthatch.test.ts (27), adventure-frostbark-nuthatch.smoke.spec.ts (86): sprite, tree, live rendering, motion and persistence.
- packTransfer.js (97), survival-pack-rejection.smoke.spec.ts (111): rejected machine deposits list actual valid ingredients.
- farmBuildingTools.js (146), survival-occupied-pen.smoke.spec.ts (66), bundle-automation.smoke.spec.ts (169): show the correct dismantling result and persist a ground pile only when salvage exists. Preserve occupied-pen protection and automation connectivity.
- src/frontend/tests/adventure-regression.js (384, over 240), tests/e2e/adventure-regression.spec.ts (94): respect the configured test server, check shield HP relative to the pre-hit value, and use the current raid schedule.

# Verified Items

- Windows typecheck, format, lint, dependencies, data, hygiene, 535 unit tests, eight simulations, build, production and bundle gates passed.
- 34 focused Chrome production cases passed before the fix. The repaired build passed 11 focused Survival cases including both dismantling paths, the camp board, occupied pen, storage and processors.
- Both Chrome development smoke tests and both development Adventure tests passed. The full Adventure run reached victory via the scheduled raid, gathering, saves, and both Ember Seals.
- Complete Windows Chrome production suite: 254 executed, 251 passed on the full run, three passed on a separate rerun. Reports are in `.cache/production-browser-suite/` and `.cache/pbr/`.

# Unverified & Known Risks

- Firefox, physical touch and a separate bird daytime blizzard visit remain unchecked. The full-run failures were a reproducible Survival settings/input timing window, a long Windows CacheStorage profile path, and a caravan checkpoint comparison that differed only in the campfire idle timer.

# Locked Interfaces & Constraints

- Bird remains cosmetic only and does not overlap night Frostquill.
- Dismantling preserves all positive salvage and the existing Wood refund formula. Save schema and public interfaces are unchanged.
- The standalone Adventure test keeps its default development port. The Playwright wrapper supplies its configured base URL.

# Next Turn Tasks

1. Review the uncommitted Batch 41 diff and its playtest evidence before packaging the batch.
