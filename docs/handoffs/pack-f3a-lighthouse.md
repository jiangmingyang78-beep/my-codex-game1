# F3-A · Inscriptions on the eastern beacon
Owner task on `feat/f3a-lighthouse-data` · [index](../AI_HANDOFF.md) · [B4 and F1](../NARRATIVE_SPINE.md)
baseSha `2160e92f2c1d70f0c85e907c0507d1f7ce83cb7d` (main).

## F3-B interface
- lighthouse(flags, records, cover?) returns null when flags.lighthouse is false.
- Use the existing final_beacon. Pass the complete known Inscription history or the prior inscriptions plus new records.
- Union takes max per layer. Output order is observatory then fireWatch, even for reversed or duplicate inputs.
- marks follows inscriptions. bothLayers is null until both are present. foundation always shows maintenance.
- Only inscriptions persist conceptually. The caller owns evidence. No event, knowledge source, receipt or save added.
- Pass current cover (0–100). Below 50 yields dimmed, otherwise steady. Omitted cover defaults to baseline 50.
- This display boundary follows F2-A. Light is recalculated on each call. grove is an ecology reference only.
- Keep canal, grove and ancientTree reversible. No new visual echo target or client entry.
- [Owner D1/D2](../OWNER_DECISIONS.md) adopted star-ring alignment before relighting with both seals, preserving wins.
- Owner to confirm whether to implement that ending step in F3-B. No ending change here. Keeper/core stay optional.
- Gate any future client import at compile time and rescan disabled chunks.

## Changed paths and lines
- src/frontend/src/data/landmarks/lighthouse.json 39, src/frontend/src/timeline/projections/lighthouse.ts 28
- scripts/lib/nested-content.mjs 229, scripts/validate-data.mjs 96, tests/lighthouse.test.ts 43
- docs/AI_HANDOFF.md (+1), this pack

## Local evidence
- Linux, Node 24.24.0, pnpm 10.26.1. Candidate on baseSha. See draft for final SHA and checks.
- Targeted runner 8/8 including 100 generated histories. JSON round-trip covers layer IDs only, not v6 integration.
- Isolated validator rejected wrong beacon ID and missing F1 link, human trace or dimmed translation.
- Disabled build: 56 JS files, zero hits for 15 distinct new strings including Unicode escapes.
- Independent Prompt R pending. No scene, audio, playtest, browser run, full E2E or deployment.
