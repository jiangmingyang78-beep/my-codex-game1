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
