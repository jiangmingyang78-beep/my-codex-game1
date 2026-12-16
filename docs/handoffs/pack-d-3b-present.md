# Stage D · 3b · Present camp

Base snapshot 9ede854 (#51), worktree stage-d/present. The camp uses the shared timeline command definitions, live world publication and relic settlement from the integration branch.

## First visit

- Approach the hearth in play mode. The engraved dais at (5, 14) takes 1 wood. Its four sockets are decorative and never gate travel. The coordinator supplies unlocked heroes, locks the hero after the first visit, and offers Deer only for the future.
- Pick up the sluice plans in the first past ruin. Return for the fragment. Repair the east channel at (9, 16) for 1 wood and 1 stone. These two prices fit standard starting supplies.
- Visit the future, observe the bank and return. The published transfer turns the fragment into river glass. The card reads only the last committed trip. Reloading reopens the same card. The UI shows the first slot of the existing 1–3 slot protocol.

## Integration

- adapters/campActions.ts checks range, phase, knowledge, completed projects and supplies. It reserves payment from stock and serializes that state with the command in one publication. Failed saves refund the reservation. Stable IDs are camp:dais and east:canal. A published event blocks repeat payment.
- survival/survivalEntryLaunch.js binds the live clock and actions. Both terrain trees and cultivated trees emit present.fell on the final strike. Stump removal and ore extraction never emit a felling event. The first iteration maps logging to valley.
- survival/campDaisArt.ts uses the scenery pass. adapters/campPanel.ts and campText.ts add the English-first control strip and receipt to worldMenu. Legacy survival has no controls or timeline writes.

## Verification

Run node tests/run-unit-tests.mjs tests/presentCamp.test.ts. Four cases cover range, cost, concurrent requests, rejection, reload, one-slot settlement and felling. TypeScript, scoped Biome and Vite build passed locally.

Playwright uses the production build and the past-anchor helper from pack 6a. Run tests/e2e/present-camp.smoke.spec.ts and tests/e2e/world-transitions.smoke.spec.ts on the integrated branch. The latter pays for the dais before recording its baseline. See the integration report for browser results. Physical mobile testing remains open.
