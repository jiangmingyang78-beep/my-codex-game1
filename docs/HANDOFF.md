# Tool & Changed Files

**Codex**, committing Batch 41 density field and environmental content (excluding Batch 40). Baseline `084628d` contains integrated density systems, Frostbark Nuthatch, and fixes for dismantling, processor rejection, and occupied pen feedback.
- densityEnhancer.ts (260), oreClusterGenerator.ts (188), landmarkGenerator.ts (52), guaranteeTracker.ts (25): core density noise, ore clusters, landmarks, and guarantee tracking.
- adventureFrostbarkNuthatch.json (39), FrostbarkNuthatch.ts (64), adventureFrostbarkNuthatch.test.ts (27): original cosmetic bird in Adventure daytime.
- attributeProgression.ts (74), spatialGradient.json (+26 lines): schema extended with densityField parameters.
- GameSceneView.ts (189), farmBuildingTools.js (142), packTransfer.js (97): dismantling, pen protection, and processor feedback fixes.
- Eight browser smoke tests updated for the new bird, pen protection, pack rejection, and bundle automation cases.

# Verified Items

- All quality gates passed: typecheck, format, lint, dependencies, data, hygiene, 535 unit tests, 8 simulations, build, production and bundle checks.
- 20 files changed (1144 insertions, 55 deletions) pass all architectural guardrails:
  - Core/systems remain Phaser-independent (densityEnhancer imports only survivalNoise and types)
  - JSON source of truth extended (spatialGradient.densityField)
  - VFX modules unchanged
- Density systems designed but not yet wired into world generation (requires integration into survivalWorldGen.ts and survivalPasses.ts).

# Unverified & Known Risks

- Density field, landmark generation, and ore clusters are compiled but not integrated; they do not affect the live game until wired.
- Frostbark Nuthatch verified in Adventure daylight only; separate daytime blizzard visit untested.
- Firefox and physical touch untested for Batch 41 changes.
- The full 20-file change set passes all static checks but has not been tested in a production playtest (Batch 40 remains separate).

# Locked Interfaces & Constraints

- `spatialGradient.densityField` schema now mandatory for validation; existing saves with default parameters are unaffected.
- `DensityFieldEnhancer`, `LandmarkGenerator`, `GuaranteeTracker`, and `OreClusterGenerator` public interfaces locked (exported from systems/survival/).
- Frostbark Nuthatch remains cosmetic only, does not overlap night Frostquill or persist in saves.
- Dismantling preserves salvage and pen protection unchanged from Batch 41 start.

# Next Turn Tasks

1. Integrate density field into Survival world generation (`survivalWorldGen.ts`, `survivalPasses.ts`) to replace or augment existing tree/rock placement.
2. Wire ore clusters into mineral generation and add visual hints for players.
3. Test landmark generation with actual landmark assets (giant tree, stone circle, small camp remnants).
4. Production playtest of the wired density field for proper progression and game feel.