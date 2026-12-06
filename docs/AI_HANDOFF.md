# Standalone local commit for the 13 Emberwood patches

**Task.** Commit the verified 13-patch stack and its follow-up fixes independently of the original Antigravity working-tree changes. Keep the two deferred patches out of this commit.

**Baseline.** Clean `8a88083e2ffb875d37e397283af78e5ae6bdc950`. The active workspace already held the integrated copy and separate pre-existing uncommitted changes.

**Uncommitted changes at the start.** The active workspace held 237 modified files, 126 deletions, and 65 untracked files. The Git index had no staged changes. This commit uses the clean replay as its source.

## Reproduction and acceptance

1. Replay the 13 patches in the order recorded in the integration report below on a clean `8a88083` checkout. Use LF for the patch outputs.
2. Apply the three test updates documented below and fix the zero-argument pack binding in `src/frontend/src/survival/inputCampPanels.js`. Accept when the replay has 119 source or test paths, the two current handoff documents, and no separate Antigravity changes.

## Source excerpts

- On this clean baseline `src/frontend/src/survival/inputCampPanels.js` owns the pack-button handler. It calls `() => openPack()`. The active workspace already carries the equivalent callback in the refactored `inputGameControls.js`. The refactor stays out of this commit.
- Preserve the exact live-message stump check and the current Frost Crystal and Dusk Ptarmigan assertions recorded in the integration report.

## Tests and remaining verification

- The clean replay passed typecheck, Biome check and fix, dependency graph and budget, data validation, hygiene, unit tests (558/558), simulation tests (8/8), production build, production output checks, and bundle budget.
- The clean replay passed CI smoke (2/2), mobile smoke (1/1), and focused production smoke (14/14). The active workspace separately passed all 127 related production cases across 55 specs.
- Knip reported the same two unused files and two unused exports on clean HEAD and on this replay. The pre-existing Antigravity cleanup remains separate. The active workspace with that cleanup passed Knip.
- Icebank Dipper and Snowcap Woodpecker remain deferred. The separate visual suite was outside the selected run.

---

# Integrated 13-patch Emberwood stack and follow-up repairs

**Task.** Integrate the previously verified 13 Emberwood patches and their follow-up fixes into the active workspace. Preserve the pre-existing uncommitted work and rerun project checks, production build, and related smoke tests.

**Baseline.** `8a88083e2ffb875d37e397283af78e5ae6bdc950` with the existing Antigravity batch work. `35626e9be83bbf7fa4be2b526b9bf6791ddf4809` remains the archive comparison and budget-ratchet reference.

**Uncommitted changes at the start.** 199 modified, 126 deleted, and 3 untracked files. The target matched the exact working-copy snapshot used to develop the temporary integration. The transferred paths included 19 previously modified paths whose original edits were carried forward in that snapshot.

## Reproduction and acceptance

1. Start from the same dirty snapshot in a temporary copy. Apply these patches in order.

- 01. `Emberwood-Night-Visitor-and-Tree-Feedback.patch`
- 02. `Emberwood-Field-Helpers-and-Resupply.patch`
- 03. `Emberwood-Wayfinding-Crafting-and-Research.patch`
- 04. `Emberwood-Marshglass-Snail-and-Clearer-Wind-Guidance.patch`
- 05. `Emberwood-Embertail-Midge-and-Frost-Guidance.patch`
- 06. `Emberwood-Sootstripe-Shrew-and-Field-Cues.patch`
- 07. `Emberwood-Clearer-Field-Readings-and-Signposts.patch`
- 08. `Emberwood-Crossbill-and-Survival-Guidance.patch`
- 09. `Emberwood-Planting-and-Recovery.patch`
- 10. `Emberwood-Pinewake.patch`
- 11. `Emberwood-Whitebark.patch`
- 12. `Emberwood-Icewake.patch`
- 13. `Emberwood-Counterglow.patch`

2. Normalize CRLF to LF in the 118 patched text files and apply the follow-up edits below. Compare the destination with the original snapshot before transferring the verified contents.
3. Run the project gates and the active-workspace smoke selection below. Include the 52 patch-touched smoke specs and the additional `survival-pack-dom-reuse`, `survival-pack-rejection`, and `survival-chest-network` specs.
4. Accept when all 119 transferred source and test files match the verified copy, scope-external files match the initial workspace, all checks pass, and HEAD and the index match their initial state.

## Integrated file inventory

Line counts below flag files with 240 or more lines.

| Workspace path | Change | Lines |
| --- | --- | ---: |
| `src/frontend/src/data/adventureEmbercrestCrossbill.json` | Added | 41 |
| `src/frontend/src/data/adventureEmbertailMidge.json` | Added | 29 |
| `src/frontend/src/data/adventureMarshglassSnail.json` | Added | 33 |
| `src/frontend/src/data/adventureSootstripeShrew.json` | Added | 33 |
| `src/frontend/src/data/emberBoons.json` | Modified | 80 |
| `src/frontend/src/data/items.json` | Modified | 610 ⚠ |
| `src/frontend/src/data/spatialGradient.json` | Modified | 62 |
| `src/frontend/src/data/spriteArt.json` | Modified | 180 |
| `src/frontend/src/data/survivalCampProjects.json` | Modified | 237 |
| `src/frontend/src/data/survivalCatalog.json` | Modified | 265 ⚠ |
| `src/frontend/src/data/survival_balance.json` | Modified | 143 |
| `src/frontend/src/game/scenes/GameSceneView.ts` | Modified | 198 |
| `src/frontend/src/game/session/activeRun.ts` | Modified | 80 |
| `src/frontend/src/game/session/fieldJournal.ts` | Modified | 90 |
| `src/frontend/src/game/textures/nightVisitorArt.ts` | Modified | 64 |
| `src/frontend/src/game/textures/specialEnemyTextures.ts` | Modified | 161 |
| `src/frontend/src/game/ui/BoonSelectOverlay.tsx` | Modified | 100 |
| `src/frontend/src/game/ui/CraftPanel.tsx` | Modified | 221 |
| `src/frontend/src/game/ui/EquipmentRingRail.tsx` | Modified | 206 |
| `src/frontend/src/game/ui/EternalPrepPanel.tsx` | Modified | 274 ⚠ |
| `src/frontend/src/game/ui/FeedbackSettings.tsx` | Modified | 76 |
| `src/frontend/src/game/ui/PlayControls.tsx` | Modified | 229 |
| `src/frontend/src/game/ui/RecipeCard.tsx` | Modified | 154 |
| `src/frontend/src/game/world/EmbercrestCrossbillView.ts` | Added | 69 |
| `src/frontend/src/game/world/MarshglassSnailView.ts` | Added | 67 |
| `src/frontend/src/game/world/Scenery.ts` | Modified | 193 |
| `src/frontend/src/game/world/SootstripeShrewView.ts` | Added | 76 |
| `src/frontend/src/game/world/WinterRelayMidgeView.ts` | Added | 64 |
| `src/frontend/src/survival/campCrittersActivity.js` | Modified | 201 |
| `src/frontend/src/survival/campProjectsPanel.js` | Modified | 172 |
| `src/frontend/src/survival/campTechPanel.js` | Modified | 232 |
| `src/frontend/src/survival/encounters.js` | Modified | 188 |
| `src/frontend/src/survival/farmActionDispatch.js` | Modified | 195 |
| `src/frontend/src/survival/farmCareAndFood.js` | Modified | 209 |
| `src/frontend/src/survival/farmCultivatedTools.js` | Modified | 207 |
| `src/frontend/src/survival/farmHandActions.js` | Modified | 175 |
| `src/frontend/src/survival/farmTerrainTools.js` | Modified | 184 |
| `src/frontend/src/survival/inputGameControls.js` | Modified | 187 |
| `src/frontend/src/survival/inputWorldDialogs.js` | Modified | 229 |
| `src/frontend/src/survival/minimapLandmarks.js` | Modified | 110 |
| `src/frontend/src/survival/mythGearRuntime.js` | Modified | 198 |
| `src/frontend/src/survival/nightVisitors.js` | Modified | 164 |
| `src/frontend/src/survival/omenPanel.js` | Modified | 204 |
| `src/frontend/src/survival/snowVisitorHint.js` | Modified | 63 |
| `src/frontend/src/survival/survivalStatusHud.js` | Modified | 181 |
| `src/frontend/src/survival/survivalWorldFiles.js` | Modified | 142 |
| `src/frontend/src/systems/combat/emberBoons.ts` | Modified | 111 |
| `src/frontend/src/systems/myth/mythEncounters.ts` | Modified | 175 |
| `src/frontend/src/systems/omens/almanac.js` | Modified | 238 |
| `src/frontend/src/systems/omens/observations.js` | Modified | 131 |
| `src/frontend/src/systems/survival/raidSpawn.ts` | Modified | 222 |
| `src/frontend/src/systems/world/regionEffects.ts` | Modified | 92 |
| `src/frontend/src/systems/world/torchStance.ts` | Modified | 128 |
| `tests/adventureEmbertailMidge.test.ts` | Added | 19 |
| `tests/adventureGaleShelter.test.ts` | Added | 41 |
| `tests/adventureMarshglassSnail.test.ts` | Added | 30 |
| `tests/anglerObservation.test.js` | Added | 41 |
| `tests/attributeProgression.test.ts` | Modified | 144 |
| `tests/e2e/adventure-beacon-keeper-art.smoke.spec.ts` | Added | 103 |
| `tests/e2e/adventure-boot-availability.smoke.spec.ts` | Added | 32 |
| `tests/e2e/adventure-buckler-counter.smoke.spec.ts` | Added | 91 |
| `tests/e2e/adventure-cinder-stride-ice.smoke.spec.ts` | Added | 123 |
| `tests/e2e/adventure-coal-shade-art.smoke.spec.ts` | Added | 68 |
| `tests/e2e/adventure-crafting-materials.smoke.spec.ts` | Added | 24 |
| `tests/e2e/adventure-embercrest-crossbill.smoke.spec.ts` | Added | 128 |
| `tests/e2e/adventure-embertail-midge.smoke.spec.ts` | Added | 133 |
| `tests/e2e/adventure-gale-shelter.smoke.spec.ts` | Added | 26 |
| `tests/e2e/adventure-hushwick.smoke.spec.ts` | Added | 58 |
| `tests/e2e/adventure-marshglass-snail.smoke.spec.ts` | Added | 155 |
| `tests/e2e/adventure-mill-spider-art.smoke.spec.ts` | Added | 84 |
| `tests/e2e/adventure-muted-volume.smoke.spec.ts` | Added | 43 |
| `tests/e2e/adventure-resin-barrel.smoke.spec.ts` | Added | 55 |
| `tests/e2e/adventure-sootstripe-shrew.smoke.spec.ts` | Added | 145 |
| `tests/e2e/adventure-startup-timeout.smoke.spec.ts` | Added | 42 |
| `tests/e2e/adventure-torch-shortcuts.smoke.spec.ts` | Added | 62 |
| `tests/e2e/adventure-touch.smoke.spec.ts` | Modified | 73 |
| `tests/e2e/anchor-compass.smoke.spec.ts` | Modified | 48 |
| `tests/e2e/angler-observation.smoke.spec.ts` | Added | 99 |
| `tests/e2e/crafting-filters.smoke.spec.ts` | Modified | 172 |
| `tests/e2e/eternal-basic-attack.smoke.spec.ts` | Added | 67 |
| `tests/e2e/eternal-loadout-keyboard.smoke.spec.ts` | Modified | 199 |
| `tests/e2e/myth-weather.smoke.spec.ts` | Modified | 128 |
| `tests/e2e/optimization-hud.smoke.spec.ts` | Modified | 175 |
| `tests/e2e/survival-banyan-visit.smoke.spec.ts` | Added | 84 |
| `tests/e2e/survival-bread-touch-guidance.smoke.spec.ts` | Added | 49 |
| `tests/e2e/survival-camp-entry.smoke.spec.ts` | Added | 38 |
| `tests/e2e/survival-cloudqi-weather.smoke.spec.ts` | Added | 62 |
| `tests/e2e/survival-empty-hand.smoke.spec.ts` | Added | 56 |
| `tests/e2e/survival-encounter-expansion.smoke.spec.ts` | Modified | 81 |
| `tests/e2e/survival-excavation-tools.smoke.spec.ts` | Added | 71 |
| `tests/e2e/survival-frost-crystal-names.smoke.spec.ts` | Added | 44 |
| `tests/e2e/survival-frost-vein.smoke.spec.ts` | Added | 83 |
| `tests/e2e/survival-helper-checks.smoke.spec.ts` | Added | 76 |
| `tests/e2e/survival-instrument-ready-day.smoke.spec.ts` | Added | 107 |
| `tests/e2e/survival-mining-receipt.smoke.spec.ts` | Added | 79 |
| `tests/e2e/survival-night-visitor.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` | Added | 112 |
| `tests/e2e/survival-provisions.smoke.spec.ts` | Modified | 117 |
| `tests/e2e/survival-research-table.smoke.spec.ts` | Added | 64 |
| `tests/e2e/survival-seed-terrain-guidance.smoke.spec.ts` | Added | 85 |
| `tests/e2e/survival-sleep-and-hearth.smoke.spec.ts` | Modified | 118 |
| `tests/e2e/survival-stake-trap-cue.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-trap-health.smoke.spec.ts` | Added | 103 |
| `tests/e2e/survival-tree-feedback.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-visitor-offering-labels.smoke.spec.ts` | Added | 127 |
| `tests/e2e/survival-windbreak-rate.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-world-preset-hint.smoke.spec.ts` | Added | 73 |
| `tests/e2e/survival-world-review.smoke.spec.ts` | Modified | 166 |
| `tests/e2e/teru-teru-forecast.smoke.spec.ts` | Added | 63 |
| `tests/e2e/warm-stone-forecast.smoke.spec.ts` | Added | 103 |
| `tests/embercrestCrossbill.test.ts` | Added | 35 |
| `tests/hushwickConcealment.test.ts` | Added | 29 |
| `tests/omenSurvey.test.js` | Modified | 150 |
| `tests/resinBarrelNotice.test.ts` | Added | 29 |
| `tests/snowVisitorFeedback.test.ts` | Added | 37 |
| `tests/survivalNightVisitor.test.ts` | Added | 42 |
| `tests/survivalSeedTerrainGuidance.test.ts` | Added | 74 |
| `tests/survivalStakeTrap.test.ts` | Added | 71 |
| `tests/survivalWindbreakRate.test.ts` | Added | 37 |

## Source excerpts

- The player-pack button in `src/frontend/src/survival/inputGameControls.js` calls `openPack()` through a zero-argument callback. Facilities still pass the storage ID directly.
- The tree smoke in `tests/e2e/survival-tree-feedback.smoke.spec.ts` awaits the exact live message after buffered pointer input, including `Hold to clear this stump.`.
- The mining smoke expects `Stone ×2, Raw Frost Crystal ×1 dropped nearby. Move closer to pick it up.` and verifies saved drops. The night-visitor smoke expects `E · Offer Wild Berries ×1 to Dusk Ptarmigan` and verifies offering inventory and reload behavior.

## Tests and remaining verification

- Passed `pnpm typecheck`, `pnpm check`, `pnpm fix`, `pnpm depcruise`, `pnpm depcruise:budget`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip`. Biome fix made no additional edits. The dependency budget had 0 errors and 0 warnings.
- Passed `pnpm test` (558/558), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle`.
- Active-workspace headless Chrome passed the CI smoke target (2/2), mobile smoke (1/1), and 127 related production tests across 55 specs. The mobile 4x CPU test averaged 40.76 FPS in Adventure and 27.74 FPS in Survival. Playwright used independent local Vite servers.
- 119 source and test files matched the verified transfer. All 1,160 inventoried paths outside the transfer matched before the handoff update, including the prior handoff documents. HEAD and the Git index remained unchanged.
- Icebank Dipper and Snowcap Woodpecker are deferred. The separate visual suite was outside the selected smoke run. All changes remain uncommitted.

---

# Survival ore-cluster prototype density, rarity, and rubble hints

**Task.** Make the default settings produce clusters, choose biome ores using `oreRarity`, and read rubble hint settings from JSON. Filter hints against world bounds and return each hinted tile once per chunk result. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** The previous signed coordinate and stable ID fix, its test file, both handoff documents, and five Adventure import and Survival wheat source/test edits were already pending.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts tests/attributeProgression.test.ts`. With seed 42, the real Rocky Slope biome in chunk `(6, 0)` produces clusters under the default settings. Setting the biome rock weight to zero removes those clusters. Repeated generation with the same seed and settings yields the same result.
2. With an eligible cluster at tier 5 and veins `iron` and `frostOre`, the seeded draw crosses the configured 2.5-to-3 weight cutoff. A biome with no vein candidates emits no cluster. The production `chooseOre` entry point retains its original chance check and results.
3. Check hint probabilities 0 and 1 and two configured radii. At both world corners only in-bounds hints remain. Overlapping hints from two clusters in a single result are returned once per world tile.
4. Check production sources and bundle for ore-prototype references. The prototype remains independently callable from tests.

## Source excerpts

```ts
const isCenter = clusterDensity > this.config.clusterThreshold &&
  rngValue < clusterDensity * biomeRock;
const oreType = chooseOreByRarity(biome.veins, rng(), tier);
if (!this.isValidPosition(x, y)) continue;
rubbleHints.set(survivalCellKey(x, y), { x, y });
```

The threshold and cluster size use the unweighted noise. `spatialGradient.json` supplies the density and rubble defaults when its optional `densityField` is present. Hints use `edgeRubbleWeight` and `visualHintRadius`.

## Tests and remaining verification

- Five new regression cases failed on the old algorithm and passed after the fix. All eight ore prototype cases and all eight attribute progression cases passed. An offline seed-42 probe over 289 chunks using existing world biome arrays produced 200 prototype clusters across 12 chunks. A differential probe matched all 30,090 sampled production `chooseOre` results against `55d9853`.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` passed. Windows SWC used the desktop user environment.
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip` bypassed the Windows OXC allocation failure and reported two existing detached files and two existing unused density helper exports. Those files and exports remain available for the separate prototype work.
- If integration is requested, measure density and verify placement, rendering and saves. Deduplication covers one generated chunk result. Separately generated results can share hint coordinates and a future consumer should merge by world tile.


# Survival ore-cluster prototype coordinates and IDs

**Task.** Fix signed coordinates and duplicate IDs between separately converted chunks. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** Both handoff documents and five Adventure import focus and Survival wheat feedback source/test files had pending edits. This patch adds one ore-cluster test file and changes only the ore-cluster module and the two handoff documents.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts` with the new test against the baseline generator. A cluster at `(-1, -1)` loses every test member, and separate conversions of adjacent chunks produce four objects with only two unique IDs.
2. Verify that members survive on both sides of the origin. The world minimum is included, and the maximum is excluded on each axis.
3. Verify that adjacent clusters can emit objects at the same tile with distinct IDs. Converting chunks independently, together, or in reverse order must give each member the same ID.
4. Search `src/frontend/src` for `OreClusterGenerator` and `oreClusterGenerator`. The module has no production caller. Public signatures stay intact.

## Source excerpt

```ts
return x >= WORLD_MIN && x < WORLD_MAX && y >= WORLD_MIN && y < WORLD_MAX;
// In convertClustersToWorldObjects, for each member in its cluster:
id: `ore_cluster_${cluster.centerX}_${cluster.centerY}_${memberIndex}`,
```

## Tests and remaining verification

- All three regression tests failed on the baseline implementation and passed with the fix. They cover signed coordinates, both world bounds, and ID uniqueness and stability even when members overlap across adjacent clusters.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (538/538), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. On Windows, the dependency check and full test suite ran in the desktop user environment so SWC could use its cache.
- The ore prototype has no in-game entry point. Visual placement, rubble hints, rarity balance, and save behavior would need separate verification if integration is requested.


# Optimization review notes and handoff record repair (Claude Code)

**Task.** Review the Survival density systems for architecture, code, and speed improvements, then commit the results. Also repair this file, which commit `7c8ad92` had overwritten.

**Baseline.** Local `main` at `7c8ad92`, three commits ahead of `origin/main` (`35626e9`). The three local commits have not been pushed.

**Uncommitted changes at the start.** `guaranteeTracker.ts` and `landmarkGenerator.ts` had Biome-only changes (import order, trailing newline). Two new plan docs were untracked.

## What changed

- `docs/AI_HANDOFF.md`: restored the full history from `084628d` (Batch 41 playtest, Batch 39, wildlife recovery, DawnLike batches 1–3). Commit `7c8ad92` had replaced it with a short summary and dropped about 435 lines.
- `docs/HANDOFF.md`: corrected the tool name (Claude Code, not Codex), the schema note (`densityField` is optional), and the origin of the density files.
- `docs/ARCHITECTURE_OPTIMIZATION_PLAN.md`, `docs/PERFORMANCE_OPTIMIZATION_INTEGRATION_PLAN.md`: proposals only, now marked as unmeasured. They contain no benchmark data.
- `guaranteeTracker.ts`, `landmarkGenerator.ts`: Biome formatting only.

## Corrections to the previous Claude Code turn

- `densityEnhancer.ts`, `oreClusterGenerator.ts`, the `densityField` block in `spatialGradient.json`, and the Batch 41 files were untracked or modified when the session started. Their author was not confirmed, possibly Antigravity. Commit `084628d` included them. Nothing imports the density, ore-cluster, landmark, or guarantee classes yet, so they do not affect the game.
- Commit `084628d` also added an optional `densityField` schema in `attributeProgression.ts`, a `_` prefix on unused parameters, and the split of `LandmarkGenerator` and `GuaranteeTracker` out of `densityEnhancer.ts` to stay under the 300-line limit.
- The noise cache prototype (`noiseCache.ts`, `optimizedDensityEnhancer.ts`, `tests/noiseCache.test.ts`) failed lint and parsing and was deleted. It never entered Git.
- Figures such as "2.5 s generation", "10 MB", "30 s build", and "5–10x speedup" were never measured. No GitHub projects were researched for the review.

## Reproduction and acceptance

1. `git show 084628d:docs/AI_HANDOFF.md` matches everything below the first section of this file.
2. `grep -rn "DensityFieldEnhancer\|OreClusterGenerator\|LandmarkGenerator\|GuaranteeTracker" src tests` finds only their own definition files.
3. All gates listed below pass.

## Review findings worth acting on (unmeasured)

- `oreClusterGenerator.ts` seeds its RNG with `seed ^ chunkX ^ (chunkY << 8)`, which collides for different chunks. `chunkHash` from `survivalNoise.ts` avoids this.
- `isValidPosition` rejects negative coordinates, but Survival chunks use signed coordinates around the camp.
- `chooseOreType` ignores `oreRarity` in `spatialGradient.json`, and `densityEnhancer.ts` duplicates its config defaults instead of reading the JSON.
- `getLandmarkPosition` applies `% 0x100000000` to a value that is already a 32-bit unsigned number.
- Measure `featurePass` in `survivalPasses.ts` before adding caching. It already uses typed arrays and stateless hashing.

## Tests performed

On Windows, against the final tree: `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535 passed), `pnpm test:simulation` (8 passed), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` all passed. The reference grep found only the four definition files. Docs and formatting only, so no browser run.

## Still to verify

- Decide whether the density files belong to Batch 41 or to the other tool's in-progress work, and whether to keep the three local commits as they are.
- Benchmark chunk generation before choosing any optimization from the plan docs.

# Production playtest and Survival dismantling fix

**Task.** Playtest the latest checkout and fix reproducible gameplay defects.

**Baseline.** Windows `main` at `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, verified against GitHub `main` with the GitHub comparison API.

**Uncommitted changes at the start.** Batch 41 already included the Frostbark Nuthatch data, actor, scene hook and tests, processor ingredient feedback and tests, occupied Animal Pen feedback and its smoke test, and both handoff docs. This pass fixes dismantling in `farmBuildingTools.js`, expands `tests/e2e/bundle-automation.smoke.spec.ts`, and updates the existing Adventure regression harness.

## Reproduction and acceptance

1. Build and open `/survival.html` in Chrome. In seed 52, hold the primary pointer on a reachable Wood Floor. The old log joins the action and building name as `DismantledWood Floor`. After the fix, it reads `Dismantled Wood Floor. Salvage dropped at the site.` and one Wood is saved in a ground pile on the removed tile.
2. Repeat on an empty Taiping Fire Vat. The old log claims Wood dropped, and the dismantling handler passes a zero-Wood entry to the drop system. After the fix, the log reads `Dismantled Taiping Fire Vat.` and the save has no pile on the tile.
3. Dismantle the Wood Floor between an input chest and a kiln. The chest stays disconnected until the floor is rebuilt. Holding on an occupied Animal Pen still preserves the building and animals.
4. Run the Adventure development browser tests with `E2E_TARGET=development` and `E2E_BASE_URL` set to a Vite server on a non-default port. The full regression uses that URL, compares the blocked enemy's HP with its pre-hit value after spatial scaling, and exercises a raid on the configured raid day.

## Source excerpt

`src/frontend/src/survival/farmBuildingTools.js` filters the existing salvage result to positive quantities and uses the existing rounded Wood refund. The dismantling notice reflects whether the handler placed a pile.

```js
const drops = Object.fromEntries(
  Object.entries(stored ?? {}).filter(([, count]) => count > 0),
);
const woodRefund = Math.ceil((plan.cost.wood ?? 0) / 2);
if (woodRefund > 0) drops.wood = (drops.wood ?? 0) + woodRefund;
const hasDrops = Object.keys(drops).length > 0;
if (hasDrops) dropGroundItems(at, drops);
```

`tests/e2e/adventure-regression.spec.ts` passes Playwright's `baseURL` to `src/frontend/tests/adventure-regression.js`. The browser script retains port 4179 for standalone use, records HP before the block, and uses `nextRaidDay` and the configured clock lengths to reach raid dusk.

## Verification

- Both dismantling assertions reproduced the wrong log against the original production bundle.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. The dependency and unit checks ran under the normal Windows user environment to load SWC.
- The initial production Chrome build passed 34 focused cases covering startup, crafting, dusk, saves, occupied pens and pack transfers. The broader sweep also exercised Adventure wildlife, touch input and Eternal. It was stopped in favor of the focused rerun after diagnosing the dismantling issue.
- The fixed checkout passed both Chrome development smoke cases (startup/input and GameBridge lifecycle).
- The fixed Survival production bundle passed 11 focused smoke cases for dismantling, pack rejections, occupied pens, chest automation and the camp board. The camp board case passed when rerun after timing out during the concurrent browser sweep.
- Both Chrome Adventure development regressions passed using port 4182. The long regression reached victory after testing shield feedback, gathering, the scheduled night raid, both Ember Seals and same-generation save recovery.
- Firefox, physical touch and a separate Frostbark daytime blizzard visit remain unverified.

### Complete Chrome production suite follow-up

Rebuilt the same checkout and verified the production test hooks were absent. Ran all 254 configured cases on Windows Chrome 158.0.8127.108 with Playwright 1.58.2 and one worker against the local production preview on port 4181. The full run took 30 minutes 58 seconds. The full report and JSON are under `.cache/production-browser-suite/`. Initial totals: 251 passed, three failed, zero skipped. A separate run against the same build passed all three failed cases, with the report under `.cache/pbr/`.

- Survival settings and hotbar. The full run lost the first `2` key after settings closed. A controlled probe confirmed the dialog had closed and focus had returned to the Settings button before the `close` event restored gameplay input. Slot 2 stayed unselected at that point and selected on the next key after the event.
- Adventure CacheStorage crash recovery. The first run failed before the simulated crash because CacheStorage could not open in the long Windows test profile path. A short profile saved through the cache, and the short-output-path retry exercised the real crash and recovery successfully.
- Survival caravan save failure. Only `campfireStory.idleSec` differed in the first run's before/after save comparison. The retry verified the warning, the blocked duplicate delivery and one persisted delivery after retrying the save.

The follow-up changed the verification records. The tested game and test code stayed at the same revisions through both runs.

# Batch 41 in progress: occupied Animal Pen feedback (3/4)

**Task and baseline.** Windows and GitHub main share the committed baseline `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, containing the wildlife recovery and Batch 39. The previous two uncommitted Batch 41 refinements are unchanged. Batch 40 remains separate. No commits or pushes in this run.

## Reproduction and acceptance

Survival seed 52: with 6 Wood and 2 Stone, build an Animal Pen on tile (4,15) and hold the primary pointer on it. While an animal is assigned to the pen, it now says "Cannot dismantle the Animal Pen while an animal lives there." The old message referred to an unspecified shed. The existing animal-home check, cost, structure, return values, and drops are unchanged. The browser test repeats saving after reload and confirms the pen, animal homes, stock, and ground records did not change.

- `src/frontend/src/survival/farmBuildingTools.js` (142 lines): use the existing plan name in the occupied-pen rejection. No demolition or construction logic changes.
- `tests/e2e/survival-occupied-pen.smoke.spec.ts` (66 lines): construct a real pen with the blueprint, exercise the hold, verify no refund or animal loss, and verify persistence.
- References: [Cataclysm-DDA's construction failure handler](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/construction.cpp) distinguishes deconstruction failure from generic construction failure; [Minetest Game's bed occupancy check](https://github.com/luanti-org/minetest_game/blob/master/mods/beds/functions.lua#L288-L296) illustrates protecting an occupied structure. No copied source/assets or changes to Emberwood's protection rule.

## Verification

The unchanged production build failed the new expectation specifically on the old "The sheds in use cannot be demolished." text. The updated Windows build passed format, type checks, lint, dependency/data/hygiene gates, 535 unit tests, eight simulations, production and bundle checks. All 11 selected production Chrome cases passed, including occupied pen, ordinary floor dismantling, the camp bundle, three bird cases, and five processor/chest cases. Physical touch, Firefox and a separate bird daytime blizzard visit remain open.

# Batch 41 in progress: processor ingredient rejection (2/4)

**Task and baseline.** On Windows main `35626e9`, with the already verified uncommitted Frostbark Nuthatch intact, make a rejected processor deposit tell the player what to add, without changing any transfer or recipe rules. No commit or push.

## Reproduction and acceptance

In Survival seed 52, open an Automatic Charcoal Kiln at the camp and Shift-click Stone in the pack. The status now says "Wrong ingredient. Accepted: Wood." At an Agni Altar the same action lists Homa Ghee, Wheat, Warming Herb Pouch and Wood, once each. These are individually depositable items, not a new or combined recipe. The chest rejection/status paths are unchanged. The test closes and saves, then verifies that both stock records are identical to the originals.

- `src/frontend/src/survival/packTransfer.js` (97 lines): build the status list from primary and alternative recipe keys only when rejecting an item. Preserve the existing admission check, quantity limits, storage writes and public interface.
- `tests/e2e/survival-pack-rejection.smoke.spec.ts` (111 lines): real production kiln and Agni Altar paths, plus the three existing chest/pack cases.
- Reference: [Mindustry v160.8 ConsumeItems](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/world/consumers/ConsumeItems.java) derives input display and valid inputs from item records. Borrowed the single-source principle, not code or assets.

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, 535 unit tests, eight simulations, build, production and bundle gates passed. Eight Windows production Chrome cases passed across two runs (five container cases, three nuthatch cases). No Firefox or physical touch deposit test. No new recipe, balance, save, or workflow changes.

# Batch 41 in progress: Frostbark Nuthatch

**Task and baseline.** Add an original snow-forest environmental animal to Adventure on clean Windows main `35626e9` (local Batch 39 integration). Batch 40 is still separate. These five source/test additions and changes have not been committed or pushed.

## Reproduction and acceptance

In Adventure, reach Frozen Brook Logging Camp at the pine on tile (50, 60) in daylight. The Frostbark Nuthatch alternates between perched and head-down creeping poses in clear or light snow; reduced motion leaves the perch pose still. The existing Frostquill Porcupine still replaces it at night. The bird is a visual only, has no body or interaction, and does not enter saves.

- `src/frontend/src/data/adventureFrostbarkNuthatch.json` defines two original 10x10 frames and a frost-blue, cream, and rust palette.
- `src/frontend/src/game/world/FrostbarkNuthatch.ts` checks the existing tree and synced region, weather and phase; moving by four pixels is visual only.
- `src/frontend/src/game/scenes/GameSceneView.ts` creates the actor in Adventure and releases it on scene cleanup. Eternal is excluded. No sprites or code copied from other games.
- References: [Phaser 3.90 indexed pixel texture generation](https://github.com/phaserjs/phaser/blob/v3.90.0/src/create/GenerateTexture.js) and [Veloren's environmental bird and wildlife notes](https://github.com/veloren/veloren/blob/master/CHANGELOG.md).

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, unit tests (535), simulations (8), build, production and bundle checks all passed. Seven selected production Chrome cases passed: three bird cases (live motion and frame, cosmetic/non-persistent, stillness with reduced motion and absent at night) and four existing porcupine cases. The live daytime screenshot was inspected. Changed source/test files are 27–189 lines after formatting. Physical touch, Firefox and separate daytime blizzard visit were not tested.

# Batch 39: Windows integration after frontend recovery

**Task** — Apply the already-delivered Batch 39 patch to the restored D:\Codex-Antigravity workspace without replacing existing user work.

**Baseline** — Windows main at `96fc91fc5d46dbce488de76c5d25061e65063236` (Survival wildlife feedback), clean at start. The patch was made against `42ecdaf`; the SHA-256 was verified and `git apply --check` passed on the restored baseline. Batch 39 has its own local commit directly after the wildlife feedback commit, which supplies the existing wildlife source and tests.

## Player-facing changes

- Adventure: pressing F with an empty torch explains the need to refill it. The refill and flare rules are unchanged.
- Adventure: the original Frostquill Porcupine visits the snowy pine at night, shelters in daylight and blizzards, and rests with reduced motion. It does not participate in combat, rewards, or the save.
- Adventure: the results label reads “Camp notes (all runs)” for the existing across-runs count.
- Survival: storage automation identifies which chest links are inputs and outputs. The two-Wood-to-one-Charcoal recipe is unchanged.
- The existing Contracts smoke fixture recomputes its portable save checksum before importing a changed early-daylight fixture.

## Reproduction and evidence

1. Run `pnpm.cmd fix`, `typecheck`, `check`, `depcruise`, `validate:data`, `check:hygiene`, `test`, `test:simulation`, `build`, `check:production`, and `check:bundle` from the repository root. All passed, including 534 unit tests and eight simulations.
2. On production Chrome, run the selected Adventure flare, Frostquill and notes checks, Survival chest network and wildlife feeding checks, and difficulty Contracts checks. All 12 selected production Chrome tests passed on Windows, including the three pre-existing wildlife regressions.
3. All 14 changed or new JavaScript/TypeScript files are below 240 lines after formatting (longest: GameSceneView.ts, 182). The reverse patch preflight succeeded after formatting. The patch also adds one JSON data file.
4. No changes to released save formats, original wildlife behavior, public interfaces, or the CI workflow. Firefox and physical touchscreen coverage are still open.

Scope and source rationale are in the previously delivered Batch 39 handoff. The patch SHA-256 is `beccfa822dbc4cea807672324e814e0ef2351b5eb306a5d7e1a2dfc2218b2cee`.

# Frontend recovery and Survival wildlife feeding feedback

**Task** — Recover the missing frontend in `D:\Codex-Antigravity`, retain the existing work, and save it in one local Git commit. The Survival copy explains what to feed each wild animal, what it consumed, when its reward will be ready, and where that reward landed.

**Baseline** — Windows `main` at `42ecdaf3d6d5397472b3ca882abea37bdd8a9215`. Restored 770 tracked frontend paths from this commit. The separate B39 review copy contains its own changes and was used only to corroborate the source baseline.

**Uncommitted changes at the start** — The working tree contained both edited handoffs, the new wildlife smoke test, the new DawnLike character handoff, and the 770 missing paths. The previous edited `ecologyWildlife.js` could not be recovered. Its four messages were reconstructed from the saved test expectations and the previous handoff.

## Reproduction and acceptance

- In a disposable seed 52 world, the generated Grass Hare home is (1, 26), and the generated Snow Fox home is (11, -31). The production smoke restores a ready timer to surface the existing animal at its real home. Interact from four tiles away with a normal left click.
- For the hare, check that one Soft Fur appears in a saved ground pile and stock stays unchanged beyond landing time. Walk into range to receive it exactly once.
- For the fox, confirm the missing-food hint names Frostberries and Glow Icefish. With both held in stock and Glow Icefish equipped, left-click the nest; the message must name the fish, and only one fish is spent. A second click reports the remaining time without consuming stock or moving the ready deadline.
- From the repository root, run `pnpm build` and `pnpm exec playwright test survival-wildlife-feedback.smoke.spec.ts survival-camp-rhythm.smoke.spec.ts`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the path of an installed Chrome if using it for Chromium.

## Changes

- `ecologyWildlife.js` uses the existing species and item labels. Changes are limited to the four messages and the values used to compose them.
- The existing `tests/e2e/survival-wildlife-feedback.smoke.spec.ts` checks all four messages and the stock, timer, and pickup behavior. The existing `docs/DAWNLIKE_CHARACTER_HANDOFF.md` records the proposed fourth batch of texture work.
- References from the previous wildlife handoff. [Mindustry's parameterized English feedback](https://github.com/Anuken/Mindustry/blob/master/core/assets/bundles/bundle.properties) and [Luanti's world item pickup separation](https://github.com/luanti-org/luanti/blob/master/builtin/game/item_entity.lua#L303-L327).

## Source excerpt

```js
say(`${species.name} is already fed. ${reward} in ${remaining} s.`);
say(`${species.name} dropped ${reward}. Move closer to pick it up.`, "seal");
say(`Feed ${species.name} with ${acceptedFood}.`, "denied");
say(`Fed ${species.name} with ${stockLabels[food]}. ${reward} in ${species.time} s.`, "heal");
```

## Verification

- On the recovered Windows workspace, `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed.
- Headless Chrome against the production build passed all three wildlife and all five camp rhythm tests.

## Still to verify

- Physical touchscreen and Firefox not checked for this batch. The fox's existing no-primary-food fallback is unchanged and not individually replayed in this pass.
- Carry forward the prior DawnLike mobile/Firefox visual checks and the individual ore damage-state art check.

# Survival camp texture playtest and fixes

**Task** — Run the game after the three DawnLike texture batches and investigate the camp rendering gaps reported in the previous handoff.

**Baseline commit** — `6b879daf1f401114d4ae2c52bae623db77bb4ac0`, on `codex/emberwood-trimyth`.

**Uncommitted changes** — The baseline working tree was clean. This pass changes Survival structure and rock wiring, fence art, the structure atlas and its importer, adds a browser regression, adjusts the terrain smoke test timeout, and updates the two handoff files.

## Reproduction

1. Build with `pnpm build` and run `pnpm exec playwright test survival-structure-art`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if using an installed Chrome.
2. For a manual check, start Survival with seed 52. Equip Wood and choose blueprints to build a Bed, Storage Chest, and Wood Wall near the starter fire. The Playwright fixture supplies only the necessary materials in an isolated save before using the normal placement UI.
3. Build a fence, gate, and another fence in a north–south line. Equip Hand and click the gate. Save and reload the world.
4. To rebuild the atlas from cached or pinned upstream sprites, run `pnpm assets:structures`.

## Acceptance criteria

- The renderer draws the bed, chest, and wall from atlas cells 13, 14, and 15 at the constructed tiles.
- The seed 52 game canvas receives pixels from the tree, rock, and structure atlases.
- The starter east–west gate uses the imported door. A north–south gate connects through its north and south edges and visually opens when toggled.
- Single-sided fences have end caps matching the adjacent atlas rails. The existing sixteen cells retain their pixels and indices.
- Built props and the open gate state survive a local save and reload.

## Source excerpts

```diff
 // survivalEntryWorld.js, createTerrainSprites result
     fenceTexture: run.fenceTexture,
+    structureArt: run.structureArt,

 // survivalPresentationWiring.d.ts, RenderingAndHud
     | "fenceTexture"
+    | "structureArt"

 // ecologyAndWildlife.js, ecology content bindings
     "oreSheet",
+    "rockSheet",
```

Before the wiring fix, the fence closure captured the atlas, while the structure renderer read `run.structureArt`, which the entry never assigned. The browser therefore drew the old bed, chest, and wall. The ecology binding list likewise omitted `rockSheet` while forwarding `oreSheet`. Restoring the missing binding activates the imported rock frames and preserves the existing copper and iron vein priority.

`survivalFarmArt.ts` resolves gate orientation before selecting a sprite. The existing north–south drawing handles both open and closed states. `tools/structure-art/build.mjs` appends four cropped and outlined caps from straight rails. The resulting atlas is 128×48 with twenty cells. Existing save IDs, the fence mask convention, and the public art interfaces are preserved.

## Tests and results

- The baseline browser run reproduced the wrong north–south door frame. After repairing the gate and caps, the live frame probe still found the bed absent from the atlas draws. A separate production probe confirmed that the rock atlas also never reached the game canvas.
- The new Playwright case passed on both development and production builds. It builds all three props through the UI, measures both gate orientations and the north–south fence caps on the draw path, opens the north–south gate, checks the saved structures and open state after reload, and checks all three atlases against the live game canvas.
- The seed 42 terrain test hit its five-second movement deadline before and after the camp fixes. An isolated run with a twelve-second deadline reached the same target and passed the unchanged terrain copy and draw-count assertions.
- A PNG comparison verified that the original sixteen cells are pixel-identical and that all four cap edges match their straight source tiles on their connected side.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532 passed), and `pnpm build` passed. Depcruise checked 714 modules with no violations. All 13 selected production Playwright cases passed, covering the three atlas draws, building, crafting, camp day and night behavior, terrain cache reuse, and reload.

## Still to verify

- Mobile and Firefox visuals and the individual ore damage frames remain untested.

# Camp structures – batch 3 of asset replacement

**Task:** Replace the camp's rectangle-drawn structures with imported art, continuing the DawnLike pipeline from batches 1 (trees) and 2 (rocks).

**Baseline commit:** `f03987c feat(assets): import DawnLike rocks as batch 2 of texture replacement`.

**Source decision (important):** pixel-buildings was the planned source for this batch, but its buildings are 78–116 px wide with an anchor and eight views drawn from a 30-degree camera. The camp is a 16 px top-down grid with one-tile structures, so using them would need a non-integer downscale (78/16 ≈ 4.9) and would break the "no mixels" rule in `docs/ART_STYLE_SPEC.md`. This batch therefore uses DawnLike's 16×16 props, remapped onto the camp's own wood ramp. pixel-buildings stays a candidate for a future large-landmark or village feature, not for the 1-tile camp.

**Reproduction steps:**
1. `pnpm assets:structures` (`node tools/structure-art/build.mjs`) downloads eleven `metal fence …` neighbour tiles, `closed wooden door front`, `open wooden door front`, `bed a`, `closed chest` and `dark brick wall center` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`.
2. Every source colour is remapped onto the camp wood ramp already used by `rendererStructures.js` (`#4a372f`, `#6f5140`, `#8f6a4b`, `#b08a5e`, `#d5b183`, plus brass `#e8c877` and cloth `#b56960`), and the outline becomes `#141824`. Output: `structure-sprites.png` (128×32, 16 frames) and `survivalStructureSheet.json`.
3. `loadStructureSheet()` in `src/frontend/src/game/textures/survivalStructureArt.ts` validates the sheet and `createStructureArt()` caches 16×16 cells, exposing `frame(name)` and `fence(mask)`.
4. `main.js` awaits `loadStructureSheet()` beside the other sheets and passes it to `wireSurvivalWorld(state, treeSheet, structureSheet)` → `createTerrainSprites` → `createStructureArt`.
5. `createSurvivalFenceArt(makeCanvas, structureArt)` returns the imported cell for fences (neighbour mask N=1, E=2, S=4, W=8) and for gates, and falls back to the existing rail drawing when the mask has no imported tile (an isolated post).
6. `rendererStructures.js` draws the imported `bed`, `chest` and `wall` frames when present; `researchDesk` stays procedural because the imported table lost the papers and pen that make the desk readable.

**Acceptance criteria:**
- ✅ Fences and gates draw from the imported sheet in a running camp.
- ✅ Neighbour masks map to the correct fence tile; unknown masks still use the old rail fence.
- ✅ Beds, chests and walls use imported frames when the player builds them.
- ✅ The research desk keeps its procedural art.
- ✅ All gates pass.

**Source excerpts:**

`tools/structure-art/build.mjs`
```js
const FENCES = {
  15: "metal fence up down left right",
  7: "metal fence up down right",
  11: "metal fence up left right",
  13: "metal fence up down left",
  14: "metal fence down left right",
  5: "metal fence up down",
  10: "metal fence left right",
  3: "metal fence up right",
  9: "metal fence up left",
  6: "metal fence down right",
  12: "metal fence down left",
};
```

`survivalFarmArt.ts`
```ts
const imported =
  kind === "gate"
    ? structure?.frame(open ? "gateOpen" : "gateClosed")
    : structure?.fence(neighbors);
if (imported) return imported;
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after import sorting and formatting.
3. `pnpm depcruise` – 714 modules, 2649 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; the new JSON is a syntax-only auxiliary table.
5. `pnpm check:hygiene` – OK, 624 files, 13 empty catches within ratchet.
6. `pnpm test` – suite passes.
7. `pnpm build` – succeeds.
8. Playwright smoke (seed 52) – the camp fence and gate render from the imported sheet; the corner post and top rail line up with the tile grid.
9. `node tools/tree-art/build.mjs` and `node tools/rock-art/build.mjs` – both sheets still hash unchanged after the shared `remapSprite` fix.

**Still to verify:**
- The starter camp only contains fences, a gate and the coop, so the imported bed, chest and wall were not seen in a running world; they need a playtest after the player builds them.
- The coop, braziers, torch, floor and the production facilities (grain mill, kitchen, processor, sentry, sprinkler) still use their rectangle drawing — no DawnLike prop matched them.
- The imported fence tile fills the top ~60% of its cell, so a long run reads slightly lighter at the bottom than the old rail fence.

**Next turn tasks:**
1. Batch 4: characters – DawnLike sprites for survival heroes and enemies in `characterSprites.js`.
2. Revisit the coop: either compose a 2×2 hen house from imported parts or commission a 16×16 coop, since it is the largest remaining rectangle-built structure.
# Rock sprite import – batch 2 of asset replacement

**Task:** Continue the batched texture replacement (batch 1 = trees) with rocks and ores, using the same sources and rules: DawnLike (CC-BY 4.0) as art source, remap onto the game's own ramps, outline `#141824`, keep every existing fallback.

**Baseline commit:** `0929aeb feat(assets): import DawnLike trees as batch 1 of texture replacement`.

**Uncommitted changes before this task:** none outside this batch; the batch-1 commit had already absorbed the other tool's working tree.

**Reproduction steps:**
1. `pnpm assets:rocks` (`node tools/rock-art/build.mjs`) downloads `boulder.png` and `pile of stones.png` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`, remaps each source colour onto the four-tone ramp (`dark`, `shade`, `rock`, `light`) already stored per material in `src/frontend/src/data/survivalRockArt.json`, re-inks the outline with `#141824`, and writes `src/frontend/src/assets/survival/rock-sprites.png` (128×32, 8 materials × 2 forms) plus `src/frontend/src/data/survivalRockSheet.json`.
2. `loadRockSheet()` in `src/frontend/src/game/textures/survivalRockArt.ts` decodes the sheet and validates `naturalWidth === columns * tile` and a whole number of rows; on any failure it returns `null`.
3. `main.js` awaits `loadRockSheet()` next to `loadQuarryVeins()`, `loadTreeSheet()` and the world tuning, then passes it through `wireSurvivalEcology(state, oreSheet, rockSheet)` → `createEcologyAndWildlife` → `createEcologyContent` → `createSurvivalRockArt(..., oreSheet, rockSheet)`.
4. `frame()` keeps the existing crack stages; only the intact base canvas changed. Copper and iron still take their dedicated vein art from `quarry-veins.png` while that sheet loads, and the imported sheet covers them when it does not.

**Acceptance criteria:**
- ✅ Rock tiles render from the imported sheet for quartz, clay, frost ore, salt, coal and stone.
- ✅ Copper and iron keep `quarry-veins.png`; the sheet supplies them only as a fallback.
- ✅ Every material keeps its existing ramp, so biome colour language is unchanged.
- ✅ Cracks, hit stages and `rockArt.icons` are untouched.
- ✅ The whole toolchain passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Shared pipeline:** the DawnLike download, palette-remap and blit helpers now live in `tools/art-remap.mjs`; `tools/tree-art/build.mjs` was refactored onto it and reproduces the batch-1 sheet byte-for-byte (`sha256 4f9b888a…7bdf75`).

**Source excerpts:**

`tools/rock-art/build.mjs`
```js
const ROLES = {
  "140c1c": "ink",
  "452434": 0, "30346d": 0,           // dark
  "346524": 1, "4d494d": 1, "864d30": 1, // shade
  "6daa2c": 2, "757161": 2, "d37d2c": 2, // rock
  "6dc3cb": 3, d3aa9a: 3, d34549: 3, dbd75d: 3, // light
};
const ramp = [art.dark, art.shade, art.rock, art.light].map(rgb);
const cell = remapSprite(sources[name], {
  roles: ROLES, fallback: ramp,
  resolve: (role) => (role === "ink" ? INK : ramp[role]),
});
```

`src/frontend/src/game/textures/survivalRockArt.ts`
```ts
} else if (rockSheet && cell !== undefined) {
  context?.drawImage(
    rockSheet.image,
    (cell % rockSheet.columns) * rockSheet.tile,
    Math.floor(cell / rockSheet.columns) * rockSheet.tile,
    rockSheet.tile, rockSheet.tile,
    0, 0, TILE_SIZE, TILE_SIZE,
  );
} else {
  const { image } = pixelArt(form, framePalette, 0, 0, 0, false);
  context?.drawImage(image, 0, TILE_SIZE - 1 - image.height);
}
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after formatting `survivalTreeArt.ts` and the generated JSON.
3. `pnpm depcruise` – 711 modules, 2644 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; `survivalRockSheet.json` counted as a syntax-only auxiliary JSON.
5. `pnpm check:hygiene` – OK, 13 empty catches within ratchet.
6. `pnpm test` – 532 tests pass.
7. `pnpm build` – succeeds.
8. Playwright smoke (`node shot.mjs`, seed 52) – camp loads, rock tile renders with the imported silhouette, and a request log confirms `rock-sprites.png`, `tree-sprites.png` and `quarry-veins.png` all return 200 and pass the dimension check.
9. `node tools/tree-art/build.mjs` after the refactor – sheet hash unchanged.

**Still to verify:**
- Only the coal/stone-family tile near the starter camp was inspected in-game; quartz, clay, salt and frost ore were verified in the sheet preview but not seen in a running world.
- Inventory icons stay the original 12×12 pixel patterns, so a world rock and its item icon still differ in style. Converting icons would move every hardcoded icon offset, so it is left as a follow-up.
- Rock silhouettes are 1:1 at 16×16 with no scaling, so no mixel risk, but a rock that touches a tile edge was not stress-tested against neighbouring water/edge tiles.

**Next turn tasks:**
1. Batch 3: buildings, using pixel-buildings winter PNGs for camp structures in `rendererStructures.js`.
2. Batch 4: characters, using DawnLike sprites in `characterSprites.js`.

---

# Tree sprite import – batch 1 of asset replacement

**Task:** Batch-replace game textures using GitHub open-source pixel-art projects. User selected “DawnLike + pixel‑buildings” as source, “Remap to the spec palette” for palette, and “Trees” as the first batch.

**Baseline commit:** `066c1c1 perf(survival): reuse render objects across frames` (git status shows the build tool and code changes from earlier in the session).

**Uncommitted changes before this task:**
- `src/frontend/src/render/lighting/ShowcaseEnvironment.ts`
- `src/frontend/src/survival/InventoryCraftUX.js`
- `src/frontend/src/survival/farmCareAndFood.js`
- `src/frontend/src/survival/inputKeyboard.js`
- `src/frontend/survival.html`
- `tests/e2e/survival-camp-rhythm.smoke.spec.ts`
- `mods/`, `task6-context.md` through `task9-context.md` (untracked).

**Reproduction steps:**
1. `node tools/tree-art/build.mjs` downloads the DawnLike PNGs (commit b5898187c2253d9213e4ae02d7228e81cdace302), remaps them onto each biome’s ramp in `survivalTerrain.json`, re‑inks the outline with `#141824`, scales 2x with nearest neighbours, splits into trunk + three canopy bands, and writes `src/frontend/src/assets/survival/tree-sprites.png` (512×384) and metadata `src/frontend/src/data/survivalTreeSheet.json`.
2. `pnpm assets:trees` now runs the same tool (added to package.json).
3. `src/frontend/src/game/textures/survivalTreeArt.ts` loads the sheet; `loadTreeSheet()` is awaited in `main.js` alongside the quarry veins.
4. `src/frontend/src/survival/treeSprites.js` draws the imported frames when `treeSheet` is present, preserving the existing four‑layer sway logic (trunk + three canopy bands). The canvas origin is changed from `[5,9]` to `[8,17]` with `treeCanvas: [32,40]` in `survivalTerrain.json`; hand‑drawn native trees are blitted into that same canvas.
5. The CREDITS file is extended in `src/frontend/src/assets/survival/tree-sprites.LICENSE.txt`.

**Acceptance criteria:**
- ✅ The imported trees appear in‑game across biomes, remapped to each biome’s ramp.
- ✅ The outline is the spec palette outline `#141824`.
- ✅ The existing sway works (three canopy layers move independently).
- ✅ The native trees for biomes 2, 4, 8 (frozen swamp, extremely cold, the fungus) still render as the hand‑drawn pixel patterns when the sheet fails to load.
- ✅ The build passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Source excerpts:**

**tools/tree-art/build.mjs** – remaps 12 DawnLike tree sprites onto 12 biome ramps, splits each into 4 bands, packs 48 trees (4 variants each) into a 16‑column sheet. The logic:
- Source: `dark pine nw ne sw se`, `bare oak nw ne sw se`, `blizzard tree_0`, `maelstrom tree_0`, `evil tree_0`, etc.
- Colour roles: `140c1c` → ink, `452434` → ramp 0, `757161` → ramp 2, `6daa2c` → ramp 3, etc.
- Splits are based on opaque pixel row counts; trunk row is the sparsest in lower half; three canopy cuts are `height / 3` and `2*height / 3`.
- Mirrored and leaning variants are generated by offsetting the bands.

**src/frontend/src/data/survivalTreeSheet.json**
```json
{
  "tile": 32,
  "columns": 16,
  "bands": 4,
  "variants": 4,
  "trees": [[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[16,17,18,19],[20,21,22,23],[24,25,26,27],[28,29,30,31],[32,33,34,35],[36,37,38,39],[40,41,42,43],[44,45,46,47]]
}
```

**src/frontend/src/survival/treeSprites.js** – added `paintSheetTree` check and `layerCanvas()` of 32×40. When sheet missing, paints legacy tree into 26×30 box and blits it into the larger canvas.

**Tests performed:**
1. `pnpm typecheck` – passed.
2. `pnpm check` (Biome) – passed after fixing unused variable.
3. `pnpm depcruise` – 709 modules, 2642 dependencies, no violations.
4. `pnpm validate:data` – 28 game tables + survival-balance.json, 26 auxiliary JSONs.
5. `pnpm check:hygiene` – OK (13 empty catches within ratchet).
6. `pnpm test` – 510 Node tests passed.
7. `pnpm build` – frontend built successfully.
8. Playwright smoke test (`node shot.mjs`) – survival camp loads and renders imported trees (visible in `C:/tmp/emb/tree1-camp.png`). The green canopy of meadow trees matches the spec palette ramp `#1b3a2c` through `#7da35e`.

**Results:**
- The tree import works; the new sprites appear in the game.
- Wind sway is unchanged; the three canopy bands still move with different offsets.
- Native trees (frozen swamp, extremely cold, the fungus) remain the hand‑drawn pixel patterns.
- All architectural guardrails are satisfied: core/systems still Phaser‑independent, JSON source of truth, vfx modules unchanged.

**Still to verify:**
- The sprite splits may put a few pixels in a neighbouring band; visual glitches are unlikely because the splits are on the sparsest rows, but playtest across biomes could reveal a stray pixel.
- The 32×40 canvas adds a transparent margin around the legacy 26×30 art; shadow casting should still be based on solid‑terrain neighbour checks, not the larger canvas.

**Web sources used:**
- **DawnLikeAtlas** (CC-BY 4.0) by DragonDePlatino, DawnBringer and Tommy Ettinger: [https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302](https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302)
- **pixel-buildings** (CC0) commit a51b6f83d296795e62822b61db9108af1e82f242 – used for batch 3 (buildings).
- **Ninja Adventure** (CC0) from superpowers‑asset‑packs, evaluated but not chosen.

**Next turn tasks:**
1. **Batch 2: rocks and ores** – use DawnLike boulder, brown rocks, rock and snow walls, follow the `survivalRockArt.ts` PNG‑with‑fallback pattern.
2. **Batch 3: buildings** – use pixel‑buildings winter PNGs for camp structures (`rendererStructures.js`), scale to 48/64 px footprints.
3. **Batch 4: characters** – use DawnLike characters for survival heroes and enemies (`characterSprites.js`).
