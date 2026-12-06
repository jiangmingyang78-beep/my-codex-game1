# Tool & Changed Files

**Claude Code** reworked the Survival terrain textures on top of `2b333cc`. The earlier Antigravity uncommitted batches remain untouched.
- `src/frontend/src/survival/terrainPatterns.js` (106, new), `terrainSprites.js` (218), `terrainField.js` (155), `staticTerrainCache.js` (139)
- `src/frontend/src/survival/rendererTerrain.js` (262 ⚠, two call lines; the rest is prior Antigravity work)
- `src/frontend/src/data/survivalTerrain.json` (92), `scripts/data-validation/survival-art.ts` (273 ⚠)
- `src/frontend/public/assets/CREDITS.txt` (22), `tests/survivalTerrainPatterns.test.js` (84, new)
- `docs/AI_HANDOFF.md` (1128 lines, size warning, prior history preserved)

# Verified Items

- Passed typecheck, check, depcruise, validate:data, check:hygiene, knip, unit tests (564/564), and build.
- `E2E_TARGET=snow-night` visual suite passed 25/25. Mobile smoke at 4x CPU: Survival 27.10 FPS, Adventure 40.01 FPS.

# Unverified & Known Risks

- Daytime, rain and the ice biome have not been judged by a person. The visual specs check frame stability, not pixel baselines.

# Locked Interfaces & Constraints

- `groundTexture(land, detail, floor, variant, tx = 0, ty = 0)` and `waterTexture(tx, ty, frame)` in `terrainSprites.js`. Callers must pass tile coordinates.
- `survivalTerrain.json.blueNoise` must stay a 16x16 permutation of 0-255 (CC0, Calinou/free-blue-noise-textures `a64e300`).
- `terrainPatterns.js` stays free of DOM and Phaser. `vfx/textureTiles.js` (Adventure) is unchanged.
- Visual runs need `VITE_EXPOSE_TEST_HOOKS=true` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` on this machine.

# Next Turn Tasks

1. Play Survival through day, rain and the ice biome, then commit the terrain files.
2. Optionally apply the same patterns to Adventure terrain through `vfx/textureTiles.js` without changing its interface.
