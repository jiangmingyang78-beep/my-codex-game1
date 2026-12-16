# Stage D · Pack 4 · Forest Edge

The v6 future uses the deer body. Standalone Forest Edge retains its original human controls, inventory, local saplings and save key.

- Use WASD, arrows or a map tap. Shift or Run speeds up movement. Cross the woods and East bank use animal passability. Observe or E shows the herd's actual patrol, and the first observation saves a canal record keyed by the incoming descent transaction. Return to present uses the shared coordinator.
- The channel at row 10 reaches the eastern waterline. A restored canal draws flowing water and reeds. A blueprint alone leaves the bed dry. Water never changes passability.
- Valley logging opens the fixed side belt at indices 4, 5, 8 and 9. Deer cross this gap toward the garden. With intact cover, deer use the western meadow. No moral score.
- The coordinator must call prepareFuture on both new and resumed target candidates before inspection. It replays futureEcology from a mature valley seed (100 cover) through the verified event sequence at the camp day. Each unit of lost cover takes one camp day to recover. A deer occupying a newly restored tile moves onto a reachable neighbor before staging.
- Only the local clock affects sleep, daylight, tracks and patrol progress. Deer dawn skips human meals and sapling growth. Repeat visits do not accumulate cross-era growth. The original v1 Forest payload stores the resulting cuts without a second editable ecology cursor.

## Verification

Run node tests/run-unit-tests.mjs tests/forest*.test.ts and the Playwright future-deer.smoke.spec.ts test. The headless controls compare no change, repair alone, felling alone and both changes, then cycle eight local dawns and reloads. The browser test covers the deer controls, both clocks, refresh, return and re-entry. The shared launch and event changes belong to the integration branch.
