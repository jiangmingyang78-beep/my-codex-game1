# Lantern Reach · WebGL 2 lighting and feedback

Use Node 22 and the repository's locked pnpm install. From the repository root run

```sh
node dev-lab/serve.mjs
```

Open [the local lab](http://127.0.0.1:5193/pixel-lighting.html). Stop with Ctrl+C.
This separate development server binds loopback, rejects production mode and
uses dev-lab as its Vite root. The page and module check import.meta.env.DEV.
The game has no link, import, asset, configuration or storage dependency here.

## Controlled comparisons

- Pause to hold the scene still. At camera 0 vary sources from 1 to 64.
  The wall at x=80 blocks the source at (74,94). Watch (85,94) in the
  transmission readout. With two lamps also inspect the trunk at x=174.
  The probe shows pre-shading energy. Direct radial light ignores obstacles.
  Four-neighbor breadth-first propagation uses grid distance and cannot enter
  solids. A finite wall can still be lit around its ends or from the far side.
  Both CPU solvers use radius 25, the same quadratic falloff and a shared
  texture for summed energy and direction. Compare linear addition with
  V = m / (1 + 0.68 m), then continuous diffuse with two or three levels.
  Compression reduces clipping without guaranteeing an in-gamut result.
- Enable Rebuild every frame for changing-light cost. Otherwise the light
  field is cached until source count or solver changes. Solve time excludes
  texture upload. Frame time is the smoothed requestAnimationFrame interval.
  GL draw count covers the history, scene and shoreline passes. The text HUD
  uses a separate 2D canvas. Pausing can skip the history pass.
- Pulse the meadow and river. The two nearest-sampled textures alternate
  reads and writes. World x modulo 320 selects a slot. Camera steps use
  integer render pixels across a 480×180 world. History is discarded only
  for incoming columns during pan. The decay pass still updates the entire
  field. A reset, precision change or feedback restart reallocates the pair.
  Red stores bend. Green and blue split signed height. Alpha stores velocity.
  Try Decay lens and repeat the pulse after switching to 8-bit truncation.
  Auto checks EXT_color_buffer_float, HALF_FLOAT and framebuffer completeness.
  Append ?noFloat to exercise the fallback.
- Drag on snow or the frozen inlet. Pan right to mark the far bank. Pan
  away and return, then thaw and refreeze within 18 simulation seconds.
  A sparse CPU map holds original timestamps independently of the GPU ring.
  The visible R8 mask is rebuilt from that map. Nothing survives page reload.
- Drag through the cedar with up to four actors. A single material texture
  supports alpha fade, half-coverage Bayer, silhouette with a one-pixel rim,
  and four retained pixels per 4×4 cell. A 9×15 actor box latches at 25%
  overlap and releases at 8%. The protected bottom starts at row 98.
- Compare nearest-sampled reflection with reflection off. Row displacement
  is integer-valued. Wave advance takes 20% of a cycle, retreat 80%.
  Time since local retreat controls the two wet-sand stages. Sunset at
  0, 50 and 100 selects day, blue hour and night. Eleven material ramps
  interpolate in OKLab with five lightness steps, then convert to sRGB.
  Compare at the same sunset setting against the full-screen blue overlay.

## Reproduce

```sh
node dev-lab/capture.mjs
node dev-lab/capture.mjs --native
```

The first command requests SwiftShader. The second leaves adapter selection
to Chromium. Check report.json for the actual renderer. The runner starts its
own server on 5194 and writes 15 PNGs and JSON to .cache/pixel-lab/.
Archive each run separately if comparing adapters. It checks obstacle probes,
hysteresis, protected rows, offscreen tracks, refreezing, expiry, rendered
canopy differences, ring wrap, precision loss, fallback and GL errors.
Fixed-step screenshots have identical initial conditions within each pair.

### Windows · Chromium 145.0.7632.6 · ANGLE SwiftShader

320×180 internal resolution, 1440×1060 page, DPR 1. Per case discard 20
frame intervals and record 60. Software rendering and browser scheduling
limit these comparisons. No GPU timer query or physical-device FPS claim.

| Solver | Sources | Refresh | History | Draws | p50 ms | p95 ms |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| Flood | 32 | cached | RGBA16F | 3 | 16.7 | 16.8 |
| Point | 32 | cached | RGBA16F | 3 | 16.7 | 16.8 |
| Flood | 64 | cached | RGBA16F | 3 | 16.7 | 16.7 |
| Flood | 32 | cached | RGBA8 | 3 | 16.7 | 16.8 |
| Flood | 32 | cached | off | 2 | 16.7 | 16.7 |
| Flood | 64 | per frame | RGBA16F | 3 | 16.7 | 16.8 |
| Point | 64 | per frame | RGBA16F | 3 | 16.7 | 16.7 |

CPU solve p50/p95 in ms from 10 samples after four warmups

| Lights | Flood | Point |
| ---: | ---: | ---: |
| 1 | 0.9 / 1.1 | 0.9 / 1.2 |
| 32 | 2.8 / 7.9 | 2.5 / 2.9 |
| 64 | 2.6 / 3.0 | 3.9 / 4.1 |

The 32-light flood tail varied. Small sample sizes and refresh pacing do
not establish a general speed ranking. Wall energy was 0 versus 0.7056.
A 30 × 100 ms controlled grass decay read back 0.017395 in half float
and zero in truncated bytes. The ring sample over pans 0 → 80 → 160 → 0
was 1 → 1 → 0 → 0. Linux and Safari remain unmeasured.

## References

- [Float render targets](https://developer.mozilla.org/en-US/docs/Web/API/EXT_color_buffer_float)
- [Toroidal addressing and incremental updates](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry)
- [Flood-fill lighting](https://0fps.net/2018/02/21/voxel-lighting/)
- [OKLab conversion](https://bottosson.github.io/posts/oklab/)
- [Existing 4×4 Bayer ordering](../src/frontend/src/game/textures/terrainBasePaint.ts)

## Grass Sea

Use the same development server and open [Grass Sea](http://127.0.0.1:5193/grass-sea.html).
Click, drag or tap to move the Snowcuff Hare between short teal and tall yellow-green patches.
Cross the Rimecrest Skunk above and below its feet to compare sprite depth.
Nearer grass hides lower pixels of both animals. Follow the dark trail as the stems rise again.

The lab reads only poses and palettes from the two existing Forest Edge JSON files
through a virtual module. No production import or filesystem allowlist expansion is needed.
The renderer reuses the red bend channel and ping-pong targets in shaders.js and renderer.js.
The meadow pass samples roots in depth order and displaces tips while keeping roots still.
See [GPU Gems chapter 7](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass)
for wind displacement, [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
for capture and [Vite virtual modules](https://vite.dev/guide/api-plugin.html#virtual-modules-convention)
for the development-only data adapter.

Run `node dev-lab/capture-meadow.mjs` to reproduce mouse drag and emulated touch
with forced byte fallback. Screenshots and interval samples land under
`.cache/grass-sea/{mouse,touch}.{png,json}`. The runner checks movement,
partial bend, subsequent recovery and WebGL errors. It measures requestAnimationFrame
intervals during automation, including probe overhead, discarding 20 and retaining 60.
