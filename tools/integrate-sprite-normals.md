# Sprite normals for Light2D

Use a reviewed, pinned [MIT CLI](https://github.com/Hugo-Dz/spritefusion-sprite-normals)
on PATH outside the project. Check its help first. The wrapper runs no installer.

```sh
spritefusion-sprite-normals --help
node tools/gen-normals.mjs hero.png
node tools/gen-normals.mjs walk.png 32x32
```

Equivalent upstream sheet invocation in a fresh staging directory

```sh
spritefusion-sprite-normals walk.png --frame-size 32x32 -o walk_n.png
```

Use static PNG inputs. Frame isolation prevents relief bleeding across cells.
Keep the sheet's generated walk_n.color.png and walk_n.frames.json for layout
review. The wrapper copies the aligned color and normal to a separate pair/
directory. Run the checker there with the same grid. Preserve animation order,
trim, origin, alpha silhouette and dimensions. Do not replace game timing
with the CLI's default sheet delay.

Use lossless RGB tangent-space normals, neutral near (128,128,255), OpenGL
positive Y by default. Inspect a raised asymmetric shape under lights moving
left/right and above/below at game scale. Verify that highlights face the light.
If vertical relief inverts, compare a separate bake with --normal-format directx.
Never invert twice. Check frame seams, transparent halos and the unlit Canvas
fallback. Reject lossy normal compression.

For a separately approved import, match the exact normalFile path in
[heroSprites.json](../src/frontend/src/data/heroSprites.json) and inspect the
[loader](../src/frontend/src/game/world/heroAnimations.ts). The loader consumes
explicit pairs. Finding a sibling on disk alone does not bind the texture.

## Art acceptance

Keep baked shadows and highlights minimal in the diffuse art. Require the
shader to quantize the diffuse lighting term into **2–3 bands** before tinting.
Reject oily continuous sheen or a second fixed shadow under moving lights.
Stock Phaser 3.90 Light.frag computes continuous diffuse lighting. Banding is
a future shader acceptance target and needs separate runtime authorization.
