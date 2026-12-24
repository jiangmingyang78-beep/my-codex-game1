# [Bow audio clock](../prompts/bow-audio-clock.md)

2026-12-24 · baseSha 393e5d56653d512bed1afc2f2ca49b53b9cf97ae
Wait for the first native audio source to end before toggling mute. Preserve all assertions and the runtime voice budget.

## Changed files
- tests/e2e/snow-bow.visual.spec.ts (66 lines)
- docs/prompts/bow-audio-clock.md (10 lines)
- docs/AI_HANDOFF.md (39 lines)
- docs/handoffs/pack-bow-audio-clock.md (16 lines)

## Evidence and next steps
Windows Chromium, baseSha plus the test edit, before handoff files. E2E_TARGET=snow-night and VITE_EXPOSE_TEST_HOOKS=true.
Run pnpm exec playwright test snow-bow.visual.spec.ts --workers=1 --retries=0 --repeat-each=3 --update-snapshots=none --reporter=list. Passed 3/3.
Earlier local checkout 2da7edbda25a72ec67c55c2eb36089fa183cf559 with the same test edit passed 10 focused runs and 26 snow + 20 ink cases. Historical evidence only.
Next: inspect automatic checks and obtain independent review (reviewer pending). No manual playtest or merge.
