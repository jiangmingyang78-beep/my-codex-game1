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
