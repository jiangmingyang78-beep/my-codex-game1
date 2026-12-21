# G2-B · Bird canopy observation

Branch `feat/g2b-bird-canopy-view` · [G2-A contract](pack-g2a-bird.md) · [Narrative spine §6](../NARRATIVE_SPINE.md)
baseSha `450ccd58ea4e48fa419bf95afdca3d0db803c927`

## Scope
- Added in `src/frontend/src/features/forestEdge/view/` — `BirdCanopyCard.tsx` (112), `birdCanopyPainter.ts` (63), `birdCanopyText.ts` (30).
- Added `tests/birdCanopyView.test.ts` (105) and `docs/handoffs/pack-g2b-bird-view.md` (34).
- No shared files with G1-C at `bddbc57c383c263d8c840f72c76a17ea89bf757c`. Shared handoff index excluded by task scope.

## Observation and landing
- Future, Echo, `grove` — where do migrating flocks cross the valley canopy? Past frost crow feathers retain scorch marks.
- Pass an existing Ecology snapshot to `<BirdCanopyCard snapshot={snapshot} flags={flags} />`. Omitted flags or bird off render nothing.
- Language defaults to deerLanguage. Optional lang selects en or zh. Wind is a grass cue without a snapshot reading.
- G2-A selects ridge → grove → valley (50–100), ridge → edge → valley (1–49), or ridge → valley (0).
- Always draw the eastern beacon and ring of hand-laid stones. Static silhouettes, dashed line and text work with reduced motion.
- Local perched / low / high switch moves the observer only. No events, RNG, FormState, combat, drops, scores or save writes.
- Air layer only. Adventure ambient birds, their positions, colliders, ticks and spawn rules are independent.
- In a 240 × 108 diagram, perched accepts a closed radius of 4 around (32,76) or (56,64). Default is the first.
- Test the raw point before clipping. Outside the circles or in flight, never snap. Clamp centers to [10,230] × [10,98].
- Nonfinite axes fall back to 10. This view has no free movement or world collision interface.

## Evidence and follow-up
- Local Node 24 / pnpm 10.26.1, baseSha plus the four code/test additions. See Draft PR for final head and CI.
- `pnpm test tests/birdCanopyView.test.ts tests/birdEcology.test.ts` passed 6 + 5 tests and 5 runner fixtures.
- Passed typecheck, check, hygiene, depcruise, validate:data, build, production and bundle checks.
- Extra scan of all 98 dist files found no G2-B markers (15 strings including SVG, bilingual copy and bird traces).
- Browser and full suite results are tracked in the PR. Real-device observation remains pending.
- Independent Prompt R pending before merge. No production imports or activation.
- Later DeerView work needs separate authorization. Gate the import at compile time, pass world-bound flags and a same-world snapshot.
- Rescan disabled eager and lazy chunks for the card, SVG and both languages after integration.
- Blind test on Windows and physical Android with no hints. Record first switch, route description and recognition of both landmarks.
- Compare felling, regrowth and canal-only histories. Ask what the grass suggests and how players connect feathers and flock.
- Check keyboard focus, touch targets, text wrapping, reduced motion and unchanged journal/save after repeated switches.
