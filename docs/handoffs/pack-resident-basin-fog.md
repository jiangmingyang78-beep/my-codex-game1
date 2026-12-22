# Resident basin fog

[Task](../prompts/resident-basin-fog.md) on base `cd1e75717fef81153d8eb0b91401250142b88073`. The authorized branch is `feat/resident-basin-fog`.

The original R29 implementation is unavailable. The equivalent target is non-generating, non-promoting reads of streamed terrain, retry on residency change, and a new strip after leaving the first basin. Keep the original seed 42 draw order and pixel hash. No persistent state or added feedback about ecological outcomes.

| Changed path | Lines |
| --- | ---: |
| src/frontend/src/systems/survival/survivalWorldGen.ts | 265 |
| src/frontend/src/survival/worldMap.js | 244 |
| src/frontend/src/survival/rendererFrame.js | 147 |
| src/frontend/src/survival/basinFogArt.js | 113 |
| tests/survivalBasinFogArt.test.js | 161 |

Reproduce by running the basin fog and chunk stream tests, then production checks and the seed 42 basin browser test. Compare Linux gzip to [Pages 107](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51027470895/job/157543832139). Results and exact revision belong in the draft. Prompt R and browser validation pending. No changes to the engine, artwork, input, audio, UI, flags or gates.
