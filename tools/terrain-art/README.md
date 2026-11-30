# Original terrain drafts

The editable pixel masters are in `docs/art/terrain-masters/tiles.json`.
Each tile uses three opaque colors on a 16 x 16 grid. `snow` follows the
existing Adventure snow palette; `frozen-soil` uses a cold gray base drawn
from Survival's alpine palette. These are original drafts, not copied assets.

Run `node tools/terrain-art/export.mjs` from the repository root. It validates
row sizes, symbols and opposite edges, then writes draft PNGs and enlarged
3 x 3 nearest-neighbor repeat previews to `.cache/terrain-art/`.
Matching edges are a mechanical check; assess visible repetition separately.

The checked-in PNG masters were exported with the official LibreSprite v1.3
Windows portable binary using the following command for each tile:

```powershell
$terrainEditor = '.cache/terrain-art-tools/libresprite-v1.3/libresprite.exe'
& $terrainEditor --batch .cache/terrain-art/snow.png --save-as docs/art/terrain-masters/snow.png
& $terrainEditor --batch .cache/terrain-art/frozen-soil.png --save-as docs/art/terrain-masters/frozen-soil.png
```

LibreSprite is an offline art tool, not a game dependency. Its cached portable
download is excluded from Git. Adventure now loads the snow PNG through the
existing `BootScene.TERRAIN_FILES` entry. Publish an updated master with:

```powershell
Copy-Item -LiteralPath docs/art/terrain-masters/snow.png -Destination src/frontend/public/assets/tiles/snow.png
```

At boot, the snow master now also produces a four-frame 64 x 16 atlas:
the original, two rearrangements of interior marks, and a quiet interior.
All frames preserve the source's two-pixel border, opaque three-color palette
and nearest sampling. Each frame gets matching baked normals for WebGL Light2D;
normals are not mirrored. The original `terrain-snow` texture stays 16 x 16.

The tile coordinate and `world.arena.seed` select a frame through a stateless
integer hash shared by WebGL and the Canvas world bake. Legacy/base worlds
default to seed 0. Reloading does not reshuffle marks, and gameplay RNG/save
fields are untouched. Canvas and `?light2d=0` crop the selected diffuse frame
and retain the existing night mask. A missing PNG generates the variants from
the original procedural snow instead. The frozen-soil draft remains unused:
`scorched` is burnt ground, not frozen soil.

For reproducible real-game screenshots, start Vite in `src/frontend` on port
4193, then run these commands from the repository root:

```powershell
$env:TERRAIN_PREVIEW_MODES = 'webgl'
node tools/terrain-art/verify.mjs single
Remove-Item Env:TERRAIN_PREVIEW_MODES
node tools/terrain-art/verify.mjs variants
```

The verifier uses independent browser contexts, seed 42, a fixed snow tile
outside camp lighting, a fixed camera and frozen core time. It lets visual
torch smoothing settle before capturing day, night and an extinguished torch.
The `single` baseline forces frame 0 only in intercepted development module
responses; it does not edit the worktree. The `variants` run checks WebGL,
lighting disabled, forced Canvas and a deliberate missing-PNG response. It
checks diffuse/normal frames, actual tilemap indices, exact Canvas crops,
renderer placement parity and stable placements after a real save reload.
Screenshots, texture checks and RGB samples are saved under
`.cache/terrain-art/`. The combined image is
`.cache/terrain-art/variants-comparison.png` (single left, variants right;
day above, night below).

Optional `before` / `after` stages compare procedural versus PNG snow while
retaining current variant selection. Their combined image is
`.cache/terrain-art/day-night-comparison.png`.
This verifier requires a Vite development server, not a production preview.
Override its URL with `TERRAIN_PREVIEW_URL`, and optionally select Chromium
with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. `TERRAIN_PREVIEW_MODES` optionally
selects comma-separated renderer modes. Physical-device and long-session
performance review remain manual checks.

After the Batch 7 merge, use `node tools/terrain-art/verify.mjs batch7` to
check the four renderer paths at the current native 400 x 225 viewport.
This stage saves independent evidence without comparing old zoom-3 metadata.
The fixed snow-patch RGB sample now scales from actual canvas/camera sizes.

Run `node tools/terrain-art/verifyBatch7.mjs` against the same dev server for
normal/reduced-motion rendering probes: trail coverage, stance pulse lifetime,
slash highlight/legacy API, snow texture upload/depth, simulation/RNG parity,
quarry sheet decoding and chest open/closed art. Results are saved to
`.cache/terrain-art/batch7/features.json`. These are isolated method/renderer
probes, not proof of live mining, chest reward persistence or all combat input.
Production viewport regression lives in `tests/e2e/batch7-viewport.smoke.spec.ts`.
