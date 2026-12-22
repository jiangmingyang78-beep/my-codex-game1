# Survival lighting probe · Phaser 3.90 / 4.3

This is an opt-in experiment outside the app and its Vite inputs. Run it from the repository root. Nothing here updates dependencies, production settings or gates. See [the assessment](../../docs/handoffs/pack-phaser-4-3-poc.md) and [import inventory](imports.csv).

## Inputs

Use an empty directory outside the repository for the following upstream **unmodified** files. Each runner verifies both SHA-256 values before use. Both are from the MIT-licensed [Phaser project](https://github.com/phaserjs/phaser). No engine is vendored.

| Name | Source |
| --- | --- |
| phaser3.js | [v3.90.0 ESM](https://raw.githubusercontent.com/phaserjs/phaser/v3.90.0/dist/phaser.esm.min.js) |
| phaser4.js | [v4.3.0 ESM](https://raw.githubusercontent.com/phaserjs/phaser/v4.3.0/dist/phaser.esm.min.js) |

## Replay

Use a graphical session with working WebGL. Set ENGINES to the directory above. For automated replay set MINIBROWSER to the local WebKitGTK MiniBrowser executable. Python 3.10+ standard library and Node 22+ are enough.

```sh
python3 tools/phaser43/probe.py "$ENGINES" --browser "$MINIBROWSER"
node tools/phaser43/measure.mjs "$ENGINES"
```

For interactive inspection, omit the browser option and open the two printed loopback URLs. Inspect window.result after frame 149. Stop the loopback server when done. Run one browser at a time. An unavailable WebGL context, runtime error, digest mismatch or missing result is a failed experiment. Neither the HTML harness nor the two engines together are included in the per-version asset measurement. Each side contains the same scene and one engine.

## Reading results.jsonl

Each line is a fresh browser process. Order 344334 balances three pairs. The scene uses 256 × 144 generated canvas textures, a sloped upper half and flat lower half, nearest sampling, one moving lamp and refreshed diffuse/normal uploads. The shipping game instead draws larger live canvases and drives its own game loop. The reduced-motion input is explicit.

- samples records two still frames under reduced motion, a moved lamp, and (v4 only) a 25% alpha fog mask on the right and a grayscale pass. The first four numbers are 8 × 8 mean red values at upper left, upper right, lower left and lower right. The last three are one RGB sample at the lower left.
- ms holds nearest-rank P50/P95 of frames 21–140, from the game prerender event through postrender with gl.finish(). This includes synchronization and texture refresh. No browser presentation or whole-game frame budget is inferred.
- camera indexes roundPixels false/true, then 60/120 Hz, then scrollX after 100/500 ms for a 100 px target step. These are engine calls with simulated deltas.
- matter holds both resolver defaults, bounce count (positive vertical velocity to below −0.1), maximum speed of three crates over the final 60 steps and final top crate y. The physics control runs 600 manual 60 Hz steps before rendering, with autoUpdate off.
- pass covers sample direction, reduced-motion stability, active submission, mask and color changes where applicable, sample count and GL error. The driver separately checks final stability and v4 follow invariance. It never declares pixel or performance parity.

## Replay the Linux archive audit

Download artifacts 17534544397 and 17533926782 from [Pages 107](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895) while retained. Keep the ZIPs intact. The check is bound to their digests.

```sh
python3 tools/phaser43/archive.py pages.zip verified.zip
```

markers.json freezes the marker strings from scripts/check-production-build.mjs and its five data inputs at the audited revision. This additional archive check only parses root-relative HTML href/src and quoted relative JS filenames. It cannot regenerate a source graph from a deployed ZIP. Use the original ownership check on the same build that emitted the sidecar.
