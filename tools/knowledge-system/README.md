# Emberwood Knowledge System

An interactive knowledge base for this repository, drawn as the Solar System.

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
- `collect.mjs` reads the docs, `git log` and the source tree, and writes `generated/knowledge.json` (ignored by git).
- `github.mjs` calls the GitHub REST API and caches the answers in `.cache/github.json`. `KB_OFFLINE=1` skips the network. `GITHUB_TOKEN` raises the anonymous limit of 60 requests per hour.

## Controls

Drag to rotate, scroll to zoom, click a body to inspect it. `/` searches documents, code modules, commits and repositories. `0`–`9` jump to the Sun or a planet, `Space` pauses time, `Esc` goes back. Links such as `#docs%2FHANDOFF.md` open a body directly.
