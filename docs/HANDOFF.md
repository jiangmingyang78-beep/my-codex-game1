# Tool & Changed Files

**Codex**, detached ore-cluster prototype patches based on `55d9853`.
- `densityEnhancer.ts` (280, ≥240) separates the noise threshold from biome placement odds and reads density and rubble settings from JSON.
- `spatialGradient.ts` (85) shares the rarity-weighted ore sampler with the prototype. `oreClusterGenerator.ts` (226) uses that sampler and returns unique, in-bounds hints per chunk result.
- `survivalOreClusterGenerator.test.ts` (220) covers default generation, biome and rarity selection, rubble settings and boundaries, signed members, and stable cross-chunk IDs.
- `AI_HANDOFF.md` (556 committed lines, ≥240) records the patch and preserves the existing history. `HANDOFF.md` (31) records the current baton.
- Wheat feedback and Adventure import retry focus were separate local changes at commit time, with their own handoff entries in the working copy.
- `084628d` introduced Batch 41 and the detached density prototypes. The local `origin/main` reference was `35626e9` at commit time.

# Verified Items

- All eight prototype cases passed, including five new regressions. With seed 42, a separate Node probe generated clusters from real world biome arrays. Production sources and bundle contain no prototype caller.
- `fix`, `typecheck`, `check`, `depcruise`, `validate:data`, `check:hygiene`, 543 unit tests, 8 simulations, production build, production entry and bundle budget passed. A 30,090-case differential check matched the former production ore selector.
- Knip ran with `KNIP_DISABLE_RAW_TRANSFER=1` and flagged the existing landmark and guarantee files plus two existing density helper exports.
- The earlier browser review passed 27 production Chrome cases plus 2 Adventure development cases.

# Unverified & Known Risks

- The density, ore-cluster, landmark, and guarantee prototypes remain detached. In-game density, placement, rendering, and save behavior require verification if integration is requested.
- The optimization plans contain proposals without measurements. Firefox, physical touch, and a daytime blizzard bird visit remain unchecked.

# Locked Interfaces & Constraints

- Keep the ore-cluster prototype detached from production world generation. Generator signatures and `ore_cluster_<centerX>_<centerY>_<memberIndex>` IDs are unchanged. Hints are unique within one result, and a future consumer should merge adjacent results by tile.
- `spatialGradient.densityField` is optional. Frostbark Nuthatch remains cosmetic, daytime only, and outside saves. Dismantling preserves positive salvage and the existing Wood refund.

# Next Turn Tasks

1. Continue independent gameplay work. If ore integration is requested, verify the density distribution, placement and save compatibility before wiring.
2. Measure `featurePass` and chunk streaming before selecting a performance optimization.
