# Grass Sea prototype

[Task](../prompts/grass-sea-prototype.md) · [Reproduction and references](../../dev-lab/README.md#grass-sea)
baseSha 516a37d10a7b34f03fe3f8ea846ca90ce6f13ca0 on main.
Branch work/grass-sea-prototype. Reviewer pending.

Changed paths and lines
- dev-lab/grass-sea.html 24, meadow.js 112, meadow-art.mjs 21
- dev-lab/capture-meadow.mjs 55, renderer.js 185, serve.mjs 24, README.md 128
- docs/prompts/grass-sea-prototype.md 23
- docs/handoffs/pack-grass-sea-prototype.md 34, docs/AI_HANDOFF.md 31 after the art baseline integration

No game entry, save, production shader, workflow or new dependency.
Windows Node 22.23.5, pnpm 10.26.1, baseSha plus local lab edits.
Both node dev-lab/capture-meadow.mjs and node dev-lab/capture.mjs passed.
Chromium 145.0.7632.6 ANGLE SwiftShader. Discard 20 intervals and retain 60.
- Mouse drag 1120×780, RGBA16F, p50/p95 16.7/16.7 ms, bend 0.697 → 0.126.
- Touch tap 390×844, forced RGBA8, p50/p95 16.7/16.8 ms, bend 0.675 → 0.059.
- Screens and intervals locally in .cache/grass-sea/{mouse,touch}.{png,json}.
  Reviewed both images for depth, wake and unobstructed controls.
  No physical device, hardware GPU, Safari or Linux measurements.

pnpm typecheck, validate:data and check:hygiene passed. pnpm depcruise passed
on rerun after an abnormal Windows exit. An overlapping unit run was stopped.
pnpm check failed on CRLF checkout. git ls-files --eol reports LF in index.
Checked a clean index copy with core.autocrlf=false and the locked frontend
biome check src command. All 1258 files passed. No formatter changes.
pnpm test reported 1546 passes and 7 ciPages failures with no bash on PATH.
Git Bash alone left two replay failures. With Git Bash and jq available,
node tests/run-unit-tests.mjs tests/ciPages.test.js passed 13/13 including
the nested content checks. No green full rerun claimed.
pnpm build, check:bundle, check:production and pnpm exec playwright test -c playwright.gate.config.ts (6/6) passed.
Independent review, CI and owner acceptance pending.
No publication or merge by contributor.
