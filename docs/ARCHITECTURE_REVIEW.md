# Emberwood: Last Torch Architecture Review

The initial MVP review covered `GDD_AND_SPEC.md`, `MVP_HANDOFF.md`, `src/data/*.json`, `tools/validate-mvp.cjs`, and `src/vfx/*.js`. The validation script passed for 15 items, 9 recipes, 5 enemies, 4 regions, 2 fixed rewards, and VFX imports. It checked references. The findings below came from reviewing the documentation, JSON, and VFX source. Paths are relative to `src/frontend/src/` unless stated otherwise.

## 1. Inconsistencies and fixes

| # | Issue | Resolution | Location |
| --- | --- | --- | --- |
| 1 | The GDD described Vite and plain JavaScript. The project uses React 19 and strict TypeScript, and seven JavaScript VFX modules did not conform to the lint settings. | Enable `allowJs`, disable `checkJs`, retain `resolveJsonModule`, and exclude `src/vfx/**` in Biome. Preserve the VFX code and public signatures. | `tsconfig.json`, `biome.json` |
| 2 | The handoff documented `step(state, {sec,input,frame,commands}, systems)` without defining the `createRun(config, snapshot?)` config. | Use `step(state, request, systems?)`, defaulting to `getSystems()`, and `createRun(config?: {systems?, seed?, runId?}, snapshot?)`. Validate and clone snapshots first. | `core/run.ts`, `core/systems.ts`, `core/types.ts` |
| 3 | The GDD called a system function `inventory.use`. React hook lint treats names beginning with `use` as hooks and rejects conditional calls. | Rename it to `consumeItem`. The command type remains `use`. | `systems/inventory.ts`, `core/commands.ts` |
| 4 | The `snowland.json` map and Tiled atlas were missing, and region object IDs and spawn IDs needed coordinates. | Generate a seeded 96×64 collision and terrain grid containing `camp_edge` (x 0–47) and `old_mill` (x 48–95, y 0–47). Take object IDs from `regions.json` and centralize coordinates in `worldLayout.ts`. This is the layer to replace when introducing Tiled. | `systems/world/worldLayout.ts`, `systems/world/worldGen.ts` |
| 5 | `regions.json` includes `ice_gorge_relay`, which was outside the initial map and would inflate the unlit socket count. | Count sockets that exist in the current world for recipes and firelight. | `systems/crafting.ts` (`unlitRelaySlots`), `systems/campCircle.ts` |
| 6 | Stored day and phase values could conflict with `elapsedSec`. | Derive both values from `elapsedSec` and recompute them when loading. | `core/clock.ts`, `core/snapshot.ts` |
| 7 | Hunger used per-minute tuning while other stats used seconds. | Convert hunger to a per-second rate, preserving fractional values in state. | `systems/survival.ts` |
| 8 | Hits, hunger, and darkness share 0.65 seconds of invulnerability. The GDD did not say how to handle blocked hunger or darkness ticks. | Keep the timers when invulnerability blocks hunger or darkness damage and retry on the next frame. | `systems/survival.ts` (`damageHero`) |
| 9 | The end-state rule gave death priority but did not cover death and a storm timeout in the same frame. | Check HP ≤ 0 before `elapsedSec ≥ runLimitSec`. Stop stepping after the run ends. | `core/run.ts` (`checkEnd`) |
| 10 | Event `x` and `y` can be null, and VFX throws on invalid coordinates. | Return null from `toVfxEvent` for missing or nonfinite positions. Map `camp.upgraded` to an ignition burst. | `core/vfxBridge.ts` |
| 11 | Camp notes needed idempotent end-of-run handling by `runId`. | Store up to 20 `settledRunIds` and award notes once per `runId`. Save notes under an independent `metaKey`. | `core/meta.ts` |
| 12 | Invalid versions, corrupted saves, and unavailable storage needed distinct messages. | `loadRun` returns `empty/ok/recovered_backup/fallback_new/unavailable` with a player notice. It tries a backup on primary failure. Before writing, `saveRun` copies a valid primary to the backup key. A failure preserves the last good save. | `core/save.ts`, `core/storage.ts` |
| 13 | Fixed loot such as Ember Seals must remain on the ground when the inventory is full. | Store each `pickupId` under `changesByObjectId[...].loot` with `pending` or `picked`. `seals` records collected pickup IDs and reconstructs the `ember_seal` stack on load. | `systems/combat/loot.ts`, `core/snapshot.ts` |
| 14 | Night raid IDs were described as depending on wave and spawn point. | Use `night{round}_{spawnId}`, save `nightRound`, and remove the units listed in `nightRaid.spawnedIds` at dawn. | `systems/combat/enemySpawn.ts` |
| 15 | A map change or edited save can leave the hero inside a solid tile. | Validate finite, in-bounds coordinates. Reset a hero on a solid tile to `heroStart`. | `core/snapshot.ts` |
| 16 | Invalid item quantities, health, or timers in saves could corrupt the run. | Validate numeric bounds and finiteness. Treat an invalid save as corrupted. Item IDs must exist and quantities cannot exceed `maxStack`. | `core/snapshot.ts` |

## 2. Edge cases covered

- A full inventory rejects gathering, reports why, and keeps the resource node available. See `pickUp` in `systems/inventory.ts`.
- Using a Bandage at full health rejects the action without consuming it. See `consumeItem` and `requiresBelowMax`.
- Crafting with missing ingredients reports the shortfall for each ingredient and consumes nothing.
- Unique equipment such as the Iron Lantern and Iron Spear can be crafted once. The number of Relay Braziers is limited by unlit sockets.
- Reusing Warm Frostcap Stew refreshes its duration. Its torch drain multiplier combines with the lantern's multiplier.
- `core/clock.ts` clamps negative, NaN, and oversized step durations to `[0, maxStepSec]`.
- The Old Mill gate requires a Level 2 campfire. The stable reason code is `camp_level_too_low`, which `reasonMessage` displays to the player.

## 3. Performance considerations

| Area | Observation | Handling |
| --- | --- | --- |
| Particle budget | Reduced motion has a hardcoded `Math.min(30, maxParticles)` independent of `balance.limits.reducedMotionMaxParticles`. The shock ring cap equals `maxParticles`, up to 120 rings. Ambient particles are capped at `min(150, 60%)`. | `particleBudget(data, reducedMotion)` in `core/vfxBridge.ts` keeps the scene limit consistent without changing the VFX interface. Scenes also cap events per frame. |
| Shock ring array | `rings.shift()` on overflow costs O(n). | The 120-ring bound is acceptable for the MVP. |
| Canvas texture cache | `setBounded` defaults to a first-in, first-out cap of 256 entries. Eviction does not release textures registered with Phaser. | Generate only needed textures at startup and call `fx.destroy()` when the scene ends. |
| Per-frame allocations | `step` creates an input object only when omitted. Collision reuses its output object. Enemy iteration uses `for...in`. `buildHudModel` allocates. | Reuse the scene request and refresh the HUD at about 10 Hz. |
| Active entities | The initial limits were 8 enemies and 12 projectiles. | Night spawns and projectiles check `balance.limits` in `enemySpawn.ts` and `enemyAi.ts`. |
| Step size | Simulation steps cap at 0.05 seconds, so the game clock slows below 20 FPS. | This matches the GDD's behavior during stalls. |
| File length | The GDD capped files at 299 lines. | The longest MVP file was `core/snapshot.ts` at 272 lines. |

## 4. MVP limitations and assumptions

- The initial MVP had no development switch for a 30-second day/night test. `RunConfig` did not expose a clock multiplier.
- The Ice Ram, Coal Shade, and Beacon Keeper were loaded but placed outside `camp_edge` and `old_mill`.
- `legacyAssetReferences` is migration reference data. The old `outputs/Emberwood.html` was missing from the handoff archive, so its references could not be checked. New runs use the new IDs.
- `core` and `systems` cross-reference types, such as `RunState` and `World`, without runtime import cycles.
- The procedural grid stood in for `snowland.json`. `createTileTextures` generated terrain art, and `worldLayout.ts` defined coordinates.
- Procedural textures and simple geometry stood in for the character, enemy, item, and icon atlas.
- Sound synthesis used the `GameEvent` stream because the original handoff included no audio files.
- Rule systems return stable reason codes. `reasonMessage` maps them to the current English interface.

## 5. Survival shorelines and camp art

- Shorelines select pixel patterns from adjacent water, diagonal water, and biome. World changes clear terrain caches, while shoreline patterns can be reused between worlds.
- Wheat chooses one of four textures from saved growth. Fences connect to cardinal neighbors, and gates use their open state and neighboring fences. The combined fence and gate cache holds at most 48 textures.
- The Survival entry point generates both sets of textures through the pixel drawing functions. Terrain seeding, growth progress, collisions, and save fields keep their existing rules.
- Wetland, tundra, and fungal forest trees have roots and three canopy layers. Draw the pattern once, then apply mirror and height variants and wind offsets during rendering.
- Livestock feeding frames use the existing remaining feed time. Pausing freezes animation, while cooldowns and yields stay in the normal update path.
- The seven mineral icons and rock textures share the palette in `survivalRockArt.json`. Inventory, quick slots, pickup notices, and ground drops share item textures.
- The weather layer reports screen coordinates when selected raindrops hit the ground. Survival maps them to world coordinates and terrain materials. It retains at most 32 impacts, clips them to their tiles, and draws them before characters and lighting.
- Snowberry, Ice Bog Reed, and Frost Fungus use their mature palettes for seedling and intermediate textures. Saved growth selects the texture, and harvesting resets it to the seedling stage.
- Fence and gate previews use the same tile, occupancy, and material checks as construction. The preview uses the build texture for the target tile's neighbor mask and updates when adjacent structures change.

## 6. Survival night raids and camp projects

- At dawn, the current Survival day and weather set the three phase boundaries. The clock, terrain colors, farming, sleep, and raids share them. The default cycle is 192 seconds, and existing saves retain their original timeline for days survived.
- The world seed chooses raid days and whether arrival is at nightfall or midnight. Material contributions determine camp tier. Tier, day, and weather set the wave budget. The director records warnings, pending spawns, and living enemies. Candidates must be outside the viewport, reachable from the camp, within category capacity, and eligible under lighting rules. Lit Watch Beacons block their approach direction.
- Repelling a full wave marks its reward pending. Natural dawn and sleep use the same resolution. Ember Dust and the next raid schedule save together. Dawn removes remaining raiders if the wave was not cleared. Hearth Ash contributes to tier 3 and 4 facilities.
- `survivalCampProjects.json` defines three repairs and four camp defense tiers. Defenses accept partial contributions by the campfire. Weather affects hearth use. Lighting, heat, camp UI, decorations, and gameplay benefits share the resulting completion state. At the research table, each contribution is limited by missing materials and stock. A restored well automatically fills an equipped watering can within two tiles. Manual refills at wells and ponds remain immediate.
- `campProjects`, `landmarks`, and `landmarkTarget` save with the world. Older saves use defaults. Vein, crossing, and camp markers use world coordinates, with one marker per tile. Campfire Camp is a built-in target. Direction arrows and markers draw over the cached terrain minimap.

## 7. Survival encounter ambush persistence

- Revisiting a save after triggering a Shadowed Stone Circle revealed that surviving ambushers disappeared on reload. Save format 8 adds optional `survival.encounterEnemies`, keyed by encounter and entity index, with position and health. Loading restores surviving enemies from the current template for spent encounters and validates their health and coordinates.
- On defeat, a new save records both the ground loot and the removed ambusher. Raid cleanup leaves living ambushers in place. Older explored saves without the field continue to load with empty ambush state.

## 8. Eternal loadout keyboard ownership

- Phaser's global keyboard captures can prevent Space from activating a focused DOM button. A panel that receives keyboard focus must stop its navigation events before they reach Phaser. This follows the separation of UI and gameplay actions described in [Godot's keyboard navigation guide](https://github.com/godotengine/godot-docs/blob/master/tutorials/ui/gui_navigation.rst), with the capture behavior verified against [Phaser 3.90.0](https://github.com/phaserjs/phaser/blob/v3.90.0/src/input/keyboard/KeyboardManager.js).
- `game/ui/useLoadoutKeyboard.ts` owns loadout focus and keyboard propagation. A focused panel marked `data-game-input-block` makes `InputController` reset held gameplay keys. Preparation retains Escape-to-pause; resupply handles Escape locally. Combat time continues while choosing resupply gear.
- Closing the panel restores the resupply trigger, or Pause when no picks remain. Restoration only runs while playing and never replaces focus already assigned to another control. The existing command signatures, runtime WeakMap, save format, Phaser version, and VFX interfaces remain unchanged.

## 9. Survival provision effects

- Standard-mode hot food previously replaced an existing longer cold-resistance expiry with a shorter one. Applying the longer expiry follows [Mindustry v146's same-effect refresh rule](https://github.com/Anuken/Mindustry/blob/v146/core/src/mindustry/entities/comp/StatusComp.java), without changing food costs or configured durations.
- `survival/provisionEffects.js` shares the no-benefit check between actual consumption and backpack availability. It calls the existing Cozy recovery function on a temporary needs object, keeping its temperature, minimum fullness, and shivering behavior in one place.
- Refused consumption reports a reason before modifying stock, stats, save data, or VFX. Successful feedback comes from the applied Health, displayed Fullness/Warmth differences, and retained cold-resistance expiry. This is a local adaptation of [CDDA 0.H's checked-consumption boundary](https://github.com/CleverRaven/Cataclysm-DDA/blob/0.H-RELEASE/src/consumption.cpp).
- Existing factory exports, JSON tuning, localStorage fields, automatic food selection order, Phaser 3.90.0, and VFX interfaces remain unchanged.

## 10. Adventure authored snow PNG

- `BootScene.TERRAIN_FILES.snow` now loads an original opaque 16x16 diffuse from `assets/tiles/snow.png`. The existing terrain bake generates matching wrapped snow normals and retains the current transition atlas, palette, nearest sampling and VFX interfaces.
- WebGL Light2D uses the normal source; Canvas and `?light2d=0` bake the same diffuse into the world and retain the night mask. A deliberately missing PNG was verified to use the original procedural snow without blocking play.
- `tools/terrain-art/verify.mjs` observes the real development scene in isolated browsers. Seed, position, camera, phase and torch fuel are fixed; visual smoothing settles while core time remains frozen. Baseline interception changes only browser responses. No production debugging globals or save migrations were added.
- WebGL, lighting-disabled and Canvas screenshots confirm day/night changes and a brighter, warmer snow sample with a fueled torch. Physical-device review remains follow-up work.
- `snowVariants.ts` derives four 16x16 frames from the existing source: original, two interior offsets and a quiet interior. The two-pixel border and palette stay intact. A separate 64x16 `terrain-snow-variants` diffuse/normal atlas is built once at boot; each new normal frame is rebaked, not mirrored. The public 16x16 `terrain-snow` texture is preserved.
- `snowVariantAt(x, y, seed)` is a stateless integer hash of tile coordinates and `world.arena?.seed` (default 0). `ElementSurfaceView` uses indices 48–51 after the unchanged 48-frame transition atlas; the Canvas world bake crops the same selected frame and still accepts the legacy 16px source. No gameplay RNG, save fields, VFX interfaces or terrain semantics change.
- Real Chrome checks cover all four diffuse/normal frames, all 7,327 snow-based tile selections and reload stability at seed 42. Lighting-disabled and forced Canvas each match 5,207 undecorated snow crops pixel-for-pixel. Full unit tests pass 366/366; production Adventure start/reload and Eternal HUD smoke checks pass 3/3. This is a bounded repetition improvement, not a physical-device or long-session performance certification.

## 11. Batch 7 cumulative import and merge boundaries

- The archive descends from `e5a4532`, while the local baseline is `91210b1` with additional uncommitted snow work. Merge independent changes against that ancestor; do not replace the repository with the full snapshot. Backend, dependencies, local snow loading/atlas and previously built behavior are preserved.
- Adventure uses a 400x225 native canvas with integer CSS zoom and proportional fallback below 1x. Its disposer restores the prior scale mode/centering before title or Eternal. Prompt and toast anchors convert between DOM and native coordinates; production tests wait for both resize dimensions and centering, not just unchanged 2x dimensions.
- `trailSnow` is a clamped visual coverage field, defaulting to 0 in older snapshots. `stepRunEnvironment` accumulates snowfall and decays it in clear weather, excluding Eternal; the new overlay skips mill interior. The field is additive/backward-compatible, so no save-generation or format bump is needed. Terrain IDs and collisions are unchanged.
- Survival ambient budgeting uses sustained-frame hysteresis and affects ambient, snow and fog counts, not rain impacts or combat warnings. Seeded `snowGust` is sampled once per weather frame and composes with the baseline's per-particle `drift` and shelter attenuation.
- Snow distance groups reuse the existing spawn roll and alter draw positions only; browser probes compare all simulated coordinates and random draw counts. Reduced motion retains its existing no-ambient policy and allocates no parallax layer. Normal/Eternal consumers retain the existing effects factory methods; `syncHeroSlash` remains callable alongside additive event-driven `triggerHeroSlash`.
- Quarry patterns remain JSON-backed with an optional 64x16 PNG sheet and fallback. DawnLike chest PNGs use existing spent encounter state; attribution is distributed as `public/assets/CREDITS.txt` (CC BY 4.0). No new runtime package or backend behavior is introduced.
- Automated probes verify texture decoding, distinct chest open/closed rendering, pulse lifetime, one slash highlight (none under reduced motion), legacy slash compatibility and actual snow texture pixels. Seed-52 mining and chest interaction/save-reload gameplay were not replayed in this merge; archive claims are not substituted for current playtesting. Physical devices, long GPU sessions and Firefox/Safari remain open.

## 12. Batch 12–13 cumulative import

- The source snapshot is based on `4374726`. The integration keeps the same Phaser 3.90.0 runtime, dependency budget, terrain generation and save schema.
- Ice riposte damage remains a simulation rule. The simulation emits `combat.ice_impact` after a hit, and the Adventure view owns the 16-image pool, updates and cleanup. Blizzard lightning and cottage occlusion also belong to the view. The scene delegates to those layers.
- Survival samples ground and snowmelt after collision resolution. The sound mixer decodes two wet-snow recordings and continues to handle mute and volume. Screen shake and reduced motion are separate settings, so disabling shake preserves weather and enemy tells.
- The snowfall draw predicate and Survival particle observer are optional. Existing callers get the original behavior by default. The snow GPU timer and scene hook are confined to development.
- Dependency Cruiser reports 0 errors and the same 38 baseline warnings. The production build check confirms both entry points and the absence of test hooks. Physical audio balance and hardware GPU performance remain open.

## 13. Batch 14–15 cumulative import

- The merge applies the difference between the Batch 12–13 and 14–15 archives to `6d1c0aa`. This preserves the local Adventure checkpoint regression fix. Dependency Cruiser still reports 0 errors and 38 baseline warnings.
- Survival fog has its own two-second render clock with a reset on world changes. Weather mode, visibility, particle density and wind still use the simulation clock.
- Adventure's torch band and pose hold studies can only be activated in development. The view reads existing lighting and combat events and owns the temporary graphics or animation state. The simulation continues to update during the pose hold.
- Ice lance, snow and grass, and quarry atlas previews stay in the map tool directory with their source notes. Production terrain and combat rules keep their existing data.

## 14. Batch 16–17 cumulative import

- Adventure's snowfall clock belongs to the footprint view. Clear weather keeps the existing lifetime and fade. The Old Mill lamp is a depth-sorted image, and the snow weasel outline follows the active windup sprite. These changes add no collision rules or save fields.
- Survival draws the splash from the existing one-shot bite feedback. The catch window, bobber, sound and rewards stay in their existing owners. The world change handler clears the splash.
- The optional pine sample shares the existing wind gain and uses a development flag. The performance recorder adds annotations through intercepted development responses and writes Chromium trace JSON outside the game.
- The archive delta applies cleanly over the local Batch 14–15 merge. Core and systems remain independent of the browser-facing additions. Dependency Cruiser reports 0 errors and 38 baseline warnings.

## 15. Batch 18–21 cumulative import

- The Batch 20–21 archive contains Batch 18–19 changes too. Its older CI, ignore, Knip, architecture documents and Adventure checkpoint regression file are excluded from replacement. Existing Windows clock scheduling fixes are preserved; the new shared Survival fixture uses the same two-second scheduling margin.
- Mine route markers, short-slash sprites, burn indicators, wet mud, low fog and offscreen projectile cues are view concerns. The Wisp cue reads the existing trajectory, lifetime and collision-path query; transient projectiles carry a source ID. Combat damage, loot, world generation, save schema and VFX public interfaces retain their owners and signatures.
- Before adding the sprite hook to the oversized combat feedback layer, Canvas ghost tinting is moved without behavioral changes into `CanvasDashGhost.ts`. The feedback layer shrinks from 467 to 418 content lines. No hygiene baseline or dependency limit is relaxed.
- Mining haptics is opt-in, requests 24 ms only after a genuine ore vein completes, and is disabled without the browser API. Storage denial switches preference persistence to session-only; no empty catch is introduced. Node tests cover opt-in/out, restoration, activation, missing API and storage failures.
- A single bounded Canvas caches static terrain and dither. World identity, removed-resource count and tile-aligned camera coordinates invalidate it. Water, shores and cracks remain dynamic. Wet-mud overlays suspend caching to preserve compositing order. Cache parity and removal invalidation are verified through the profiling script, separately from hardware performance claims.
- The external editor recipe is retained as `emberwood-short-cut.js.txt`: its imports belong to the referenced editor, so it is a text template rather than an unresolved game module. Dependencies, Phaser 3.90.0 and client-side storage architecture are unchanged. Dependency Cruiser remains at 0 errors and 38 baseline warnings.

## 16. Optimization 161–200 and Snow/Bow integration

- Select 38 of 40 proposed optimizations against the actual working tree, including its Batch 18–21 changes. The legacy weather factory and `makePixelHole` have already been removed, so their two patches are excluded. Fireproof checks are adapted to their current owner in `runTerrain.ts`.
- Range checks retain original exact distance predicates at candidate boundaries; ordered scans preserve first-hit, item, recipe and event ordering. Fixed geometry, four water phases and structure positions have bounded caches. Dynamic doors, adjacency, rain impacts and wet mud retain their existing owners.
- The active view weather renderer uses squared-distance inner/outer tests and evaluates the original falloff only in its transition band. Deterministic Canvas comparisons verify the real renderer, shared random sequence and rain callbacks. The added bow sound uses existing ZzFX and mute/unlock controls; simulation damage, loot, save schema and dependencies are unchanged.
- Equipment artwork uses a memo child for successful image URLs. The existing URL cache remains authoritative; fallback icon lookup still retries each render, while cooldowns, tooltips and focus update in the parent. No global JSX cache is added.
- Differential tools accept an external baseline tree. Test-only helper exposure and baseline URL routing remain in the tools, never in game exports or production. Canvas biome identity is shared only for the unchanged table. The production check still rejects leaked hooks.
- GitHub references, all 40 decisions and local operation counts are in `OPTIMIZATION_161_200_REVIEW.md`. The existing dependency budget remains 0 errors and 38 warnings; no hygiene limit is raised. Physical-device and overall FPS claims remain unverified.

## Dual-device phase 1 (Codex, 2026-12-02)
- Browser lifecycle ownership is isolated in game/runtime, with a Survival adapter. Core/systems/data and VFX APIs are unchanged.
- Phaser retains resource reconstruction ownership; the adapter resumes after RESTORE_WEBGL, preserving overlapping hidden/BFCache reasons and external pauses.
- Audio statechange observers close the delayed-unlock race: pending resume/focus work cannot reactivate audio while suspended. Preboot gesture unlock hands off to persistent lifecycle gesture listeners.
- The Phaser step boundary clamps exceptional deltas to 50ms before all managers/scenes; Survival retains its 35ms limit. No combat formulas or ordinary-frame timing changed.
- Minified vendor chunks are independent of app changes (filenames and SHA-256 verified); CI compares gzip ceilings against the base commit and uploads mobile CPU/heap telemetry.
- Full scope, measurements, commands and real-device/CI limitations: [DUAL_DEVICE_PHASE1.md](DUAL_DEVICE_PHASE1.md).
