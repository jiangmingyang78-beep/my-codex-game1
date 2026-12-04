# Tool & Changed Files
**Claude Code.** Batch 3 of the texture replacement: camp structures.
- `tools/structure-art/build.mjs` (new, 160 lines) – builds the structure sheet from 16 DawnLike cells.
- `tools/art-remap.mjs` – `remapSprite` now writes RGBA bytes directly; fixes a 4-element ink colour overflow.
- `src/frontend/src/assets/survival/structure-sprites.png` (new, 128×32) + `.LICENSE.txt`.
- `src/frontend/src/data/survivalStructureSheet.json` (new).
- `src/frontend/src/game/textures/survivalStructureArt.ts` (new, 74 lines) – `loadStructureSheet`, `createStructureArt`.
- `src/frontend/src/game/textures/survivalFarmArt.ts` – fence/gate take an optional `StructureArt`.
- `src/frontend/src/survival/terrainSprites.js`, `survivalEntryWorld.js`, `main.js` – thread `structureSheet`.
- `src/frontend/src/survival/rendererStructures.js` – bed, chest and wall use imported frames.
- `package.json` – adds `assets:structures`.
- `docs/AI_HANDOFF.md` – batch 3 section prepended.

# Verified Items
- `pnpm typecheck`, `pnpm check`, `pnpm depcruise` (714 modules), `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test`, `pnpm build` – all green.
- Playwright smoke (seed 52): camp fence and gate render from the imported sheet, aligned to the tile grid.
- Tree and rock sheets still hash unchanged after the shared `remapSprite` fix.

# Unverified & Known Risks
- The starter camp has only fences, a gate and the coop, so imported bed/chest/wall frames were not seen in a running world; they need a playtest after building them.
- The coop, braziers, torch, floor, research desk and production facilities keep their rectangle art; no DawnLike prop matched.
- pixel-buildings was not used: its 78–116 px frames with a 30° camera cannot be placed on a 16 px top-down grid without non-integer scaling.

# Locked Interfaces & Constraints
- `survivalStructureArt.ts` exports `loadStructureSheet(): Promise<StructureSheet | null>` and `createStructureArt(makeCanvas, sheet)` returning `{ frame(name), fence(mask) }`.
- `survivalStructureSheet.json` is `{ tile, columns, fences: {mask: cell}, gateClosed, gateOpen, bed, chest, wall }`; fence masks are N=1, E=2, S=4, W=8.
- `createSurvivalFenceArt(makeCanvas, structureArt?)` keeps its `(kind, neighbors, open)` contract; an unknown mask still falls back to the drawn rail fence.
- `tools/art-remap.mjs` owns remap/blit for every import tool; never re-implement it per batch.

# Next Turn Tasks
1. Batch 4: characters – DawnLike sprites for survival heroes and enemies in `characterSprites.js`.
2. Revisit the coop, the largest remaining rectangle-built structure.
