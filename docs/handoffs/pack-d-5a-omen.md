# Stage D · Pack 5a · Today's omen

Based on the local reconstruction of main 9ede854 (#51). The Survival header opens
`#omenFree` without a stand. `#omenOpen` and O retain the field book and offerings.
Both views pause gameplay. Close with Escape or `#omenClose`.

- `omenToday.js` reads the actual simulation age and calls `climateForDay(day + 1)`.
  It shows the current sky and any active ink clearing separately. There is no
  short-term prediction, draw, weather tick or forecast cache.
- The clue searches inside the starter camp from the player's tile, using the
  movement collision check and the same wild plant query as gathering. Trees,
  walls, closed gates, harvests and regrowth are rechecked on opening. Off-site
  players are asked to return. No route through the wilderness is suggested.
- `omenTodayText.js` uses the document language, defaults to English and supports
  Chinese. Active instruments use the four existing domain IDs.
- `omenPanel.js` bypasses field context and commands in the free view.
  `omenRuntime.js` runs sign synchronization on simulation updates and explicit
  commands only. No new save fields, rewards or dependency changes.

## Verification

- `node tests/run-unit-tests.mjs tests/*[Oo]men*.test.* tests/survivalInkGesture.test.ts`
  passed 15 tests, including a 90-day comparison, an actual stage-four night
  rewrite, harvest and obstruction checks, and 50 panel open/close cycles.
- Targeted Biome, timeline boundaries and Vite production build passed.
- Chromium production smoke on seed 52 displayed a berry at (5, 15), the
  unscheduled-weather disclaimer, and the original instrument controls after
  closing and reopening the field book.
- No physical phone or long-duration playtest in this package.
