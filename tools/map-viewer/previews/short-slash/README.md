# Emberwood short cut

A five-frame original Emberwood animation. Each transparent frame is 48 × 48
with the same origin (24, 24). Runtime packs them horizontally in
`src/frontend/src/assets/vfx/short-cut.png` and plays them on the existing
115 ms slash feedback timer. The sheet comes from the rendering tool only.
The application has no dependency on the editor, gallery, actor, or fonts.
The `.js.txt` recipe is an external editor template; its core imports resolve
inside that editor, not inside this game repository.

Use the Chinese Pixel FX editor
[bayshier/pixelfx-zh](https://github.com/bayshier/pixelfx-zh/tree/836f545ed8946fffc6b911ff645cad5bd8c372aa)
with the accompanying MIT license and notice. Copy the reference recipe
`emberwood-short-cut.js.txt` into the editor's `src/fx/melee/` as
`emberwood-short-cut.js`, then from the editor root run:

```sh
node tools/render.mjs melee/emberwood-short-cut --sheet --no-actor --bg none --seed 1819 --out ./emberwood-export
```

The browser comparison renders an actual normal Adventure slash in snow and
on the Old Mill floor, both near the middle of the effect.
