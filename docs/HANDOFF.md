# Tool & Changed Files
**Claude Code (Antigravity session).** Batch 2 of the texture replacement: rocks and ores.
- `tools/art-remap.mjs` (new, 112 lines) – shared DawnLike download, palette remap and blit helpers.
- `tools/rock-art/build.mjs` (new, 112 lines) – builds the rock sheet from `boulder` and `pile of stones`.
- `tools/tree-art/build.mjs` – refactored onto `art-remap.mjs`; output byte-identical.
- `src/frontend/src/assets/survival/rock-sprites.png` (new, 128×32) + `.LICENSE.txt`.
- `src/frontend/src/data/survivalRockSheet.json` (new).
- `src/frontend/src/game/textures/survivalRockArt.ts` – adds `loadRockSheet()` / `RockSheet` and a sheet branch in `frame()`.
- `src/frontend/src/game/textures/survivalTreeArt.ts` – formatter only.
- `src/frontend/src/survival/ecologyContent.js`, `survivalEntryEcology.js`, `main.js` – thread `rockSheet`.
- `package.json` – adds `assets:rocks`.
- `docs/AI_HANDOFF.md` – batch 2 section prepended.

# Verified Items
- `pnpm typecheck`, `pnpm check`, `pnpm depcruise` (711 modules), `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532 pass), `pnpm build` – all green.
- `pnpm assets:rocks` regenerates the sheet; the tree sheet still hashes `4f9b888a…7bdf75` after the shared-module refactor.
- Playwright smoke (seed 52): camp loads, rock tile draws from the sheet, and `rock-sprites.png` / `tree-sprites.png` / `quarry-veins.png` all return 200 and pass their dimension checks.

# Unverified & Known Risks
- Only the coal/stone-family tile near the starter camp was seen in a running world; quartz, clay, salt and frost ore were verified in the sheet preview only.
- Inventory icons remain the original 12×12 patterns, so a world rock and its item icon differ in style. Converting icons would move every hardcoded icon offset.
- Rocks are 1:1 at 16×16, so no mixel risk, but edge tiles next to water or cliff edges were not stress-tested.

# Locked Interfaces & Constraints
- `survivalRockArt.ts` exports `loadRockSheet(): Promise<RockSheet | null>` and `createSurvivalRockArt(ores, pixelArt, makeCanvas, oreSheet?, rockSheet?)`. `RockSheet` is `{ image, tile, columns, forms }`; `forms` maps material id to cell indices.
- `survivalRockSheet.json` layout is `{ tile: 16, columns: 8, forms }`; cell index = material row-major order × 2 forms.
- Copper and iron keep `quarry-veins.png` while it loads; the imported sheet is their fallback. Do not delete that asset without replacing the vein look.
- `tools/art-remap.mjs` owns the DawnLike commit pin and the `#141824` ink; new import tools must use it instead of re-implementing the remap.

# Next Turn Tasks
1. Batch 3: buildings – pixel-buildings winter PNGs for camp structures in `rendererStructures.js`, scaled to 48/64 px footprints.
2. Batch 4: characters – DawnLike sprites for survival heroes and enemies in `characterSprites.js`.
