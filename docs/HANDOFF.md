# Stage D · First world cycle

Codex integrated four worktrees based on main 9ede854 (#51). The baseline tree matched GitHub 11c6cf5b6930f190fdded042bd4eca8117a14d0f. Previous record at 9ede854:docs/HANDOFF.md.

## Files and ownership

See docs/handoffs/pack-d-{5a-omen,6a-past,3b-present,4-future}.md for controls, code paths and individual checks.
For complete line counts run `git diff --name-only -z 9ede854 HEAD | xargs -0 wc -l`.
Files at or above 240 lines are listed below, relative to src/frontend/src except tests.

- adapters/storage/world.ts 299, adapters/transitionCoordinator.ts 293
- features/forestEdge/view/session.ts 296, sim/commands.ts 295, sim/ecology.ts 244
- survival/omenRuntime.js 292, survival/omenPanel.js 249
- game/scenes/GameSceneView.ts 249, game/ui/TitleScreen.tsx 242
- tests/e2e/world-transitions.smoke.spec.ts 284

## Shared contracts

- Home uses New world, Continue world and Eternal Mode. Secondary links keep independent saves accessible. Continue checks the active payload and manifest checksums before full validation on launch.
- LiveWorld.save(raw, commands) captures the camp day at enqueue time. Checkpoints publish native state and commands together. The verified journal and manifest become visible to controls after publication.
- Only the camp advances present.day. The past records the sluice plan plus a damaged echo. Repair requires that knowledge. prepareFuture projects the east belt on both first and repeat visits.
- A confirmed trip from the past grants sluice_fragment once. A future return after repair transforms it into river_glass once. Cards derive from the transaction and its own event window.
- No save migration, new device unlock, gameplay score, short-range weather roll or root CNAME change.

## Verification

- Node 24, Chromium 145, workspace dependencies. TypeScript including simulation, Biome, dependency boundaries and budget, data, hygiene, unit tests, simulation smoke, production build, production checks and gzip budget.
- Production Chromium passed 22 desktop scenarios including damaged saves, interrupted transfers, repeated trips, the old cellar, free reading, the deer, legacy modes and lazy portraits.
- Narrow-screen follow-up moved camp controls into the document flow. The three first-cycle tests include touch at 390 × 844 and an independent Eternal loadout.
- Six desktop and landscape touch entry checks passed. Gzip total 1,532,448 bytes. Largest JavaScript chunk 162,007 bytes.
- 1,169 unit tests passed in isolation. Weighted flow peaked at 0.116 ms on the serial run after reaching 1.477 ms during concurrent browser work. The 1 ms gate is unchanged. Eight simulation checks passed.
- The last automated run reached camp at 2.855 s, acquired plans at 11.528 s, repaired at 14.452 s, observed at 15.685 s and completed return, reload and Continue at 22.140 s. The 15-minute limit is a time budget. The test does not simulate human exploration speed.

## Remaining coverage

- Check physical phones and localized text wrapping. Run the full hosted browser matrix before merging into main.
- Keep the existing legacy links and the independent clocks when extending the four instrument sockets.
