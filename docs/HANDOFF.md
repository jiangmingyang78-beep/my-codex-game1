# Tool & Changed Files
**Antigravity.** Added `tools/tree-art/build.mjs` (260 lines) and updated:
- `src/frontend/src/data/survivalTerrain.json` (treeOrigin, treeCanvas)
- `src/frontend/src/data/survivalTreeSheet.json` (new)
- `src/frontend/src/game/textures/survivalTreeArt.ts` (167 lines)
- `src/frontend/src/survival/treeSprites.js` (190 lines)
- `src/frontend/src/survival/terrainSprites.js` (2 lines)
- `src/frontend/src/survival/survivalEntryWorld.js` (4 lines)
- `src/frontend/src/survival/main.js` (2 lines)
- `src/frontend/src/assets/survival/tree-sprites.png` (512×384)
- `src/frontend/src/assets/survival/tree-sprites.LICENSE.txt`
- `package.json` (added `assets:trees` script)

**Warning files:** `survivalTreeArt.ts` (167) and `treeSprites.js` (190) are under 240 lines.

# Verified Items
- `pnpm typecheck` – passes.
- `pnpm check` (Biome) – passes.
- `pnpm depcruise` – no dependency violations.
- `pnpm validate:data` – all JSON tables valid.
- `pnpm check:hygiene` – within ratchet.
- `pnpm test` – 510 Node tests pass.
- `pnpm build` – frontend builds successfully.
- Playwright smoke test (`node shot.mjs`) – survival camp loads and shows imported trees.
- Art pipeline: `node tools/tree-art/build.mjs` downloads DawnLike sprites, remaps colours, generates a 48‑tree sheet.

# Unverified & Known Risks
- Sprite splits (trunk + three canopy bands) are based on row opacity; a stray pixel could land in the wrong layer but is unlikely.
- The new canvas origin `[8,17]` and size 32×40 may affect shadow‑casting calculations; the solid‑terrain neighbour check still uses the old origin for the 26×30 box.
- The imported trees have not been playtested across all 12 biomes; visual consistency across the palette ramps is plausible but not verified beyond the meadow.

# Locked Interfaces & Constraints
- `survivalTreeArt.ts` exports `loadTreeSheet()` returning `TreeSheet | null` and `createSheetTreePainter(sheet)`. The sheet must have `tile` (32), `columns` (16), `bands` (4), `variants` (4) and `trees` (12×4 array of sprite indices).
- `survivalTerrain.json` now has `treeOrigin: [8,17]` and `treeCanvas: [32,40]`. Hand‑drawn and procedural trees are blitted into that canvas; legacy code still references the original 26×30 box via `LEGACY_BOX`.
- `tools/tree-art/build.mjs` expects the DawnLike commit `b5898187c2253d9213e4ae02d7228e81cdace302`. Colour roles are hard‑coded; changing the source palette requires updating the ROLES map.

# Next Turn Tasks
1. **Batch 2: rocks and ores** – use DawnLike boulder, brown rocks, rock and snow walls; follow `survivalRockArt.ts` PNG‑with‑fallback pattern.
2. **Batch 3: buildings** – use pixel‑buildings winter PNGs; scale to 48/64 px footprints for camp structures (`rendererStructures.js`).
3. **Batch 4: characters** – use DawnLike characters for survival heroes and enemies (`characterSprites.js`).
