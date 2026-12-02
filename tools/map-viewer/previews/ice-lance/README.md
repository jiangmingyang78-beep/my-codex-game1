# Adventure ice-lance comparison

The two transparent PNGs use Patch's pixelfx `ice/ice-lance` at commit `5294518ce7c72e48b6100a744596e0acf57f2826`. The licensed source and original notices are linked below and bundled in this directory. Only the export and its one-pixel tip outline are used here.

- 24 native 176 × 64 frames at 30 fps. Each sheet is 6 columns × 4 rows, in row-major order. Pivot (146, 32).
- Exported with `node tools/render.mjs ice/ice-lance --sheet --no-actor --bg none --seed 1415`. Both variants use the same seed, alpha coverage, and animation. The variant edit adds a deep navy or ice-white outline around the opaque spear point. The body, glow and trail keep the original export colors.
- `snow-studies.visual.spec.ts` mounts the PNGs in an actual Adventure snow-night scene. The preview lives in the map tools and the visual fixture.

[Original effect](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/src/fx/ice/ice-lance.js) · [MIT license](LICENSE) · [Notices](NOTICE.md)
