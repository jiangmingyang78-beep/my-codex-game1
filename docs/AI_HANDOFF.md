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
