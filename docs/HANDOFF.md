# Stage D cutover

Codex · arch/pack-d-cutover. See [the acceptance record](handoffs/pack-d-cutover.md) for the base, timing, verification and limitations. Prior handoff at 9ede8542. The four prerequisite packages are in fc435eab, a direct child of 9ede8542. Include that commit when integrating.

## Changes after fc435eab

Counts in lines. A star flags files at or above 240.

- UI · LandingScreen 75, TitleModeOptions 100, TitleScreen 241*, TitleShell 49, adapters/worldText 58.
- Forest Edge · eastArt 41, mapPainter 174.
- E2E · first-cycle 235, east-bank 55, future-deer 46, world-transitions 284*, game 90, quality-gate 84.
- E2E continued · adventure-regression 95, adventure-save-fixture 73, forest-edge 182, save-crash-recovery 176, title-lossless-portraits 93.
- Tests and tools · forestFutureDeer 115, lighting-stress 101, check-runtime-perf 169, map-viewer/verifyKeyboard 189, terrain-art/verify 196, verifyBatch7 123, verifyVariants 87.
- For the full delta use `git diff --name-only -z 9ede8542 HEAD | xargs -0 wc -l`.

## Verification and contracts

- New Game allocates a world. Continue uses the last confirmed v6 world. Eternal retains device progress. The separate Heroes & saves link uses #adventure and title.manage_saves. Controls are in the pause menu.
- Release builds passed the three desktop and three touch entry checks. All 1170 unit tests passed. Browser tests use normal inputs for the first cycle and read the published shard and painted canvas.
- Keep the herd observation marks above the stump layer. Water depends on canal repair and the herd route depends on valley cover. Local deer days do not advance camp recovery.
- Do not change existing storage keys, launch intents, receipt idempotency or thresholds.

## Next verification

Run the hosted CI matrix on the combined history and check the touch flow on physical hardware. Local Pages-path verification does not publish the site.
