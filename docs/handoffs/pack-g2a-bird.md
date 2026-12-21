# G2-A · Bird canopy observation

Branch `feat/g2a-bird-data` · [Narrative spine §6](../NARRATIVE_SPINE.md)
baseSha `3ac3d99c45798c07577932089d71d923560ee68d` (main).

## View integration
- `birdForm` in `timeline/projections/birdEcology.ts` uses the air layer and has no combat or drops.
- `birdEcology(flags, snapshot)` reads one futureEcology snapshot. Disabled returns null.
- Valley cover stands in for canopy continuity. Keep raw cover out of the UI.
- The route crosses the grove at 50–100, the edge at 1–49 and neither at zero.
- Felling and regrowth change cover. Canal repair leaves it unchanged.
- Keep the eastern beacon and root stone ring visible on every route.
- `data/forms/bird.json` pairs singed frost crow feathers with a future flock in flight.
- Wind direction is an observation cue in the copy. The snapshot has no wind field.
- Adventure ambient birds, FormState, events, saves and client entry points are unchanged.
- Gate future view imports at compile time and recheck disabled chunks.

## Evidence
- `tests/birdEcology.test.ts` covers the flag, contract, four histories, recovery, repeat reads and C4.
- See the draft PR for verification. Independent Prompt R remains pending before merge.
