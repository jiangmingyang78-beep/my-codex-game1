# Emberwood Knowledge System

An interactive map of this repository, from a stylized Milky Way down to individual documents in the Emberwood Solar System.

```
pnpm kb         # collect data, then open http://127.0.0.1:4190
pnpm kb:build   # collect data, then write a static site to tools/knowledge-system/dist
```

## What maps to what

| Body | Knowledge |
| --- | --- |
| Sun | README, design brief, AGENTS rules, repository metadata from GitHub |
| Planets | One domain each: Handoff, Architecture, Gameplay, Art, Lore, Tools, Performance, Source Map |
| Moons | Documents, sized by line count. Neptune's moons are the modules of `src/frontend/src` |
| Pluto | Documents not yet assigned to a domain |
| Commit Belt | Every commit on `main`, between Mars and Jupiter |
| Comets | GitHub repositories cited in the docs and `CREDITS.txt`, with live stars, license and topics |

Planet orbits use JPL's approximate Keplerian elements (J2000), so the planets start where they are on today's date. Distances are compressed with `70 + 112 * log2(1 + AU)` so every orbit fits on one screen. Planet facts come from the NASA NSSDCA Planetary Fact Sheet.

## Editing

- `constellation.json` is the source of truth for the mapping. Add a path or glob (`*`, `**`) to a planet's `docs` to move a document.
- Running `collect.mjs` reads the docs, local Git history and source tree, then writes `generated/knowledge.json` (ignored by Git). Importing the module does not start collection.
- `collectorCore.mjs` parses and classifies records in memory, links documents and commits, and builds the snapshot. A reference to a duplicated filename must include the repository-relative path. Module totals cover every file, with details for the 15 largest.
- `github.mjs` calls the GitHub REST API and caches the answers in `.cache/github.json`. `KB_OFFLINE=1` skips the network. `GITHUB_TOKEN` raises the anonymous limit of 60 requests per hour.

## Controls

The map opens at `#galaxy`. Click the central black hole for a closer look, or pick the gold star near the tip of a spiral arm to enter `#solar`. **Recenter** restores the galaxy view. **Galaxy** or `G` returns from the Solar System. Search and direct links work at both scales.

The galaxy is an illustration. Its spiral arms and star clusters are generated locally from a fixed seed. The black hole and Solar System are enlarged for navigation. The Solar System clock only advances in the Solar System view.

Drag with the left mouse button to orbit the selected body. Hold the middle mouse button and drag to pan the whole map. Scroll to zoom. Click a body to inspect and center it, or choose **Overview** to recenter the system.

`/` searches documents, code modules, commits and repositories. `0`–`9` jump to the Sun or a planet, `Space` pauses time, `Esc` goes back. Links such as `#docs%2FHANDOFF.md` open a body directly.

## Runtime

- `src/main.js` connects the snapshot, camera, controller, UI and frame loop. `runtimeState.js` creates each session's state. `knowledgeIndex.js` builds the document lookup and search index once. `system.js` owns the bodies and their positions.
- `router.js` decodes and formats hashes. `appController.js` resolves targets and updates the view, focus and URL together. Empty, malformed and unknown links return to `#galaxy`. A direct `#black-hole` link starts at the core. `#solar` shows the system overview.
- `uiBindings.js` handles canvas picking, hover and navigation buttons. Search, the reader and the inspector receive their own actions. The console exposes `window.__kb` with `app`, `system` and `cam`. Use `app.selectId(id)` to inspect a body, `app.openDoc(id)` to read a document and `app.back()` to navigate up.
- `frameLoop.js` caps elapsed time at 100 ms and cancels its pending animation frame on stop. The galaxy renderer is created on first use. The Solar System updates only in solar view, and pausing freezes its calendar.

## Offline verification

Run from the repository root in PowerShell with Chrome or Playwright Chromium installed.

```powershell
$env:KB_OFFLINE = '1'
$env:KB_NO_OPEN = '1'
node --test tests/knowledgeSystem.test.js tests/knowledgeCollector.test.js
pnpm kb:build
pnpm kb:smoke
```

The smoke test starts and closes its own local development and preview servers. It checks both 1440×900 and 390×844 layouts, including pointer gestures, navigation, hover labels, the simulation clock, search, reading and direct links.
