# Offline pixel pipeline

[Task](../prompts/offline-pixel-pipeline.md) · baseSha b4a5887d3ef1648bb33ca14b6e98fd53dc994fe1
Lead branch chore/offline-pixel-pipeline. Independent reviewer pending.
Offline tooling only. Runtime, game data, generated assets, packages and CI locked.

## Added paths and lines

- tools/pixel-png.mjs 79
- tools/pixel-pipeline-check.mjs 121
- tools/pixel-pipeline-selftest.mjs 84
- tools/gen-normals.mjs 43
- tools/integrate-sprite-normals.md 43
- tools/bake-pixelfx.mjs 65
- tools/dual-grid-spec.md 47
- docs/ASSET_LICENSES.md 28
- skills/emberwood-pixel-pipeline/SKILL.md 68
- docs/prompts/offline-pixel-pipeline.md 7
- docs/handoffs/pack-offline-pixel-pipeline.md 31
- knip.json (one exact optional CLI name added after the Linux Knip failure)

## Evidence

Windows Node 22.23.5 and pnpm 10.26.1 on baseSha plus offline additions.
Help, temporary fixtures, seven PNG masters and missing CLI diagnostics passed.
Typecheck, data validation, depcruise and budget against baseSha passed.
pnpm check passed on LF index copy of unchanged frontend after CRLF failure.
pnpm test passed 1471/1471 with Git Bash and jq after PATH failures.
See draft for final build comparison, hygiene, bundle and automatic CI status.
Real CLI bakes, WebP adapter and art review pending. FX tests use a CLI double.
No runtime, visual, deployment or owner acceptance claim.
