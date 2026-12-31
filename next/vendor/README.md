# Vendored code

When source is copied into `vendor/<name>/`, record for each entry:

- source repository and pinned commit
- licence, with the licence file copied alongside the source
- which files were copied and which were left out
- every local change, file by file

## hex-world

- Source: https://github.com/loyalj/hex-world
- Pinned commit: `e9989671b827bfa5b3dc1516f5b7a040a85e3861`
- Licence: ISC, copied to `hex-world/LICENSE`
- Copied: `src/` into `hex-world/src/`, except `src/demo/` which was left out
- Local changes (card 0.4), one file only:
  - `hex-world/src/camera/RtsCameraController.ts`: mouse events replaced
    with pointer events. Left-drag and one-finger touch now pan (right-drag
    pan and middle-drag orbit and wheel zoom are unchanged), two-finger
    pinch zooms toward the pinch midpoint, lifting one finger after a pinch
    resumes panning without a jump, and the canvas gets
    `touch-action: none`. No other copied file is modified; this was
    verified by diffing the copy against the pinned commit (only the
    camera file differs, plus the excluded `src/demo/`). The pointer
    capture call is wrapped in try/catch with an explanatory comment:
    synthetic pointers (tests) may not be capturable, and dragging must
    still work when capture fails.

## fury-survivors

Source: https://github.com/leinstay/fury-survivors, commit `05ba43309c60da52f64f6cc1b90a236a56db74d7`, MIT. The licence is in [fury-survivors/LICENSE](fury-survivors/LICENSE).

Ported to TypeScript in `past/sim/combat/`, with numbers in `past/data/`. No art, text or audio was copied.

| Here | From |
| --- | --- |
| `sim.ts`, `damage.ts`, `shots.ts`, `spawn.ts` | `src/core/sim.js` |
| `director.ts` | `src/core/director.js`, `src/data/stages/forest.js` |
| `grid.ts`, `stats.ts`, `progress.ts` | `src/core/grid.js`, `stats.js`, `upgrades.js` |
| `slash.ts`, `weapons.ts` | `src/behaviors/weapons/` |
| `enemies.ts`, `boss.ts` | `src/behaviors/enemies/` |

The enemies, bosses and their names are Emberwood's. Their numbers are based on the source. Changes: the run has no 15-minute ending, enemy speed rises without limit after the timeline, obstacles stop bodies, and co-op, evolutions, chests, unique items, the reaper, status effects and props are left out.
