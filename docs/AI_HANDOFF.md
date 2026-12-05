# Batch 41: Density field systems and environmental integration

**Task.** Complete Batch 41 by adding density-based world generation systems, fixing dismantling feedback, and integrating the Frostbark Nuthatch cosmetic bird. Package the density field, landmark generation, guarantee tracking, and ore cluster systems as compiled but not yet wired extensions to Survival world generation.

**Baseline.** Windows main at `35626e9` (Batch 39 integration), with uncommitted Frostbark Nuthatch, processor ingredient feedback, and occupied pen feedback changes from the previous handoff. All changes now committed at `084628d`.

## Changes and integration

1. **Density-based world generation systems** (not yet wired):
   - `DensityFieldEnhancer` (260 lines) applies configurable noise thresholds to create density gradients, controlling tree spacing and ore cluster placement. Exports smoothstepBetween, DEFAULT_DENSITY_CONFIG, and getTreeSpacing/shouldPlaceTree methods.
   - `LandmarkGenerator` (52 lines) places natural points of interest (giant trees, stone circles, abandoned camps) in 32×32 districts with 10% probability each.
   - `GuaranteeTracker` (25 lines) ensures players encounter rare resources within a reasonable distance by boosting probabilities after consecutive empty districts.
   - `OreClusterGenerator` (188 lines) generates clustered mineral deposits with tiered members around high-density centers, respecting biome vein availability.

2. **Schema extension**:
   - `attributeProgression.ts` extended with `densityField` schema supporting all noise, threshold, spacing, and guarantee parameters.
   - `spatialGradient.json` populated with sensible defaults (lowFrequency 0.025, clusterThreshold 0.75, landmarkProbability 0.1, etc.).

3. **Frostbark Nuthatch cosmetic bird**:
   - Original 10×10 pixel frames with frost-blue, cream, and rust palette.
   - Perches on the existing pine at Frozen Brook during clear or light snow daytime.
   - Alternates between perched and head-down creeping poses; reduced motion leaves the perch pose still.
   - Excluded at night (Frostquill replaces it) and from Eternal mode.
   - `adventureFrostbarkNuthatch.test.ts` (27 lines) verifies original frames and non-interaction.

4. **Playtest fixes (from previous handoff)**:
   - Dismantling now shows actual salvage dropped and preserves positive quantities only.
   - Occupied Animal Pen protection uses the building's actual name ("Animal Pen" not "sheds").
   - Processor ingredient rejection lists accepted ingredients individually.

5. **Browser smoke tests** (8 total):
   - `adventure-frostbark-nuthatch.smoke.spec.ts` (86 lines): sprite frames, daytime visibility, reduced motion.
   - `survival-occupied-pen.smoke.spec.ts` (66 lines): pen construction, hold protection, save persistence.
   - `survival-pack-rejection.smoke.spec.ts` (111 lines): kiln and Agni Altar ingredient messages.
   - Existing Adventure regression, bundle automation, and pack rejection tests updated for current expectations.

## Verification

- `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene` all passed.
- 535 unit tests passed including the new nuthatch test.
- 8 simulation tests passed.
- Build, production, and bundle checks passed (total gzip 2.02 MB, largest chunk vendor-phaser at 315 KB).
- All 20 changed files (1144 insertions, 55 deletions) respect architectural guardrails:
  - Core/systems remain Phaser-independent (only survivalNoise imports)
  - JSON source of truth extended
  - VFX modules unchanged
  - No new dependencies or cross-system cycles introduced

## Known risks and integration tasks

**Not yet wired** — the density field systems are compiled and validated but do not affect the live game:
- `survivalWorldGen.ts` and `survivalPasses.ts` must be updated to use `DensityFieldEnhancer` for tree placement.
- Ore clusters need integration into mineral generation and visual hints for players.
- Landmarks require actual landmark assets (giant tree sprite, stone circle tiles, camp remnants).
- Guarantee tracking needs to be connected to rare resource generation.

**Testing gaps**:
- Density progression and game feel untested (systems are algorithmic but not yet connected).
- Firefox and physical touch untested for Batch 41 changes.
- Separate daytime blizzard bird visibility untested (clear/light snow only verified).

## Integration approach for next turn

1. In `survivalWorldGen.ts`, import `DensityFieldEnhancer` and replace existing tree density checks with `shouldPlaceTree`.
2. In `survivalPasses.ts`, add ore cluster generation pass using `OreClusterGenerator.generateClustersInChunk`.
3. Connect `GuaranteeTracker` to rare ore generation probabilities (frostOre, iron veins).
4. Create placeholder landmark sprites and integrate `LandmarkGenerator.shouldGenerateLandmark`.
5. Add visual hints (ground rubble, subtle color variations) for density and cluster locations.

## File size notes

All new source files under 300 lines after refactoring:
- densityEnhancer.ts (260) after splitting LandmarkGenerator and GuaranteeTracker
- oreClusterGenerator.ts (188)
- landmarkGenerator.ts (52)
- guaranteeTracker.ts (25)
- FrostbarkNuthatch.ts (64)
- All other changed files 27–189 lines

## Architectural compliance

✅ Core/systems Phaser-independent (only survivalNoise imports)
✅ JSON source of truth extended (spatialGradient.densityField)
✅ VFX modules unchanged
✅ No new cross-system dependencies or cycles
✅ TypeScript strict mode, Biome formatting, dependency cruiser satisfied
✅ Existing public interfaces and save formats unchanged

**Next turn:** Integrate density field into Survival world generation, test progression, and wire visual feedback.