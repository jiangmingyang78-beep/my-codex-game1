# D7 · Canal observation compatibility

[Task](../prompts/d7-observation-compat.md) · work/d7-observation-compat → main · [Codex review of 0e239a6e](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/93da95a423ffcc8deaa902074de365d66c49aa65/docs/reviews/d7-observation-compat-codex.md) · re-review pending
baseSha `632e15d6a8d7252db32d23ed4dbd3999f31b4020` · [owner hold](../OWNER_DECISIONS.md#task-09) · [N0 evidence](../audits/N0_SOURCE_ALIGNMENT.md)

## Recommendation for the owner

Keep v6 unchanged. For any later graph, separate a recorded visit from the world state at that visit. Show only facts with sufficient evidence. Leave individual sightings unknown when the record cannot prove them. Do not infer a herd sighting, coordinates or a water reading from a canal observation. This review does not approve a new event or implement F1.

## Existing contract and reproduced cases

- [Input](../../src/frontend/src/adapters/futureAdapter.ts#L62-L79) checks bank proximity and the latest departure.
  The live deer session supplies the active trip. The writer deduplicates by departure ID. [The event](../../src/frontend/src/timeline/types.ts#L35-L74)
  does not persist proximity, a water value or a herd path.
- [Travel receipt](../../src/frontend/src/adapters/campActions.ts#L113-L139) uses the last return and its
  preceding trip. Restored describes repair before return. Observation describes a canal event.
  Neither flag alone proves the player saw flowing water. Preserve both historical meanings.
- In the [test](../../tests/canalObservationHistory.test.ts), departure 4, observation 5 and return 6
  precede repair 7. The old receipt stays observed and unrepaired. Current flow is true.
  Returning without looking produces no second observation. A simulated revisit at 9 has a new ID.
  Replaying through each observation yields false then true, despite the identical camp day.
- Use the validated same-world prefix through the specific seq for historical state. Never
  backfill it from today's projection. [Echoes](../../src/frontend/src/timeline/projections/visualEchoes.ts)
  can also come from legacy past.repair. A restored echo alone is not a camp repair receipt.
- [Validation](../../src/frontend/src/timeline/validate.ts#L101-L151) rejects extra water fields.
  [Recovery](../../src/frontend/src/timeline/events.ts#L119-L156) checks IDs, sequence, world and parent
  existence. It does not certify trip provenance. With the dry fixture, substituting e:2 (plans)
  as the observation parent, an unrelated command ID or ridge as zone separately still restored and
  yielded observation=true in local probes. These are synthetic histories, not live player traces.
- Require a matching future trip, valley, canonical observation identity and consistent parent
  evidence before attaching trip-specific inferences. Treat ambiguous records as unknown without
  deleting them or invalidating old saves. Do not use command identity as proof of visual perception.
- [v6 reader](../../src/frontend/src/adapters/storage/manifest.ts#L102-L152) rebuilds the journal and
  compares receipts and transaction IDs. Avoid rewriting its schema or synthesizing old observations.
  A new versioned signal could capture richer facts only for future visits, with a separate owner
  decision, identity, replay, migration and rollback review. A silent payload extension fails today.
- Reference: [bounded event reads](https://github.com/commanded/eventstore/blob/master/guides/Usage.md).
  See also [event versioning](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing). No new dependency.

## PR #79 follow-up · I1, I2 and M1

- Before #70, [opening the overlay](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/951957dd9a1a39fec9aa904d2db154b2a70b43d9/src/frontend/src/features/forestEdge/view/session.ts#L55-L166) saved even at spawn. That revision’s futureAdapter.ts L54–70 took no position.
  Its normal off-bank event and a current near-bank event can match exactly, including trip ID, day and valley.
  Even a matched record and receipt cannot establish bank proximity, deliberate bank inspection or a sighting.
- The new day-three regression pins that payload offline. The tripless case is synthetic. Minimal journals
  omit the dais and automatic relics. Negative cases target kind and trip ID with and without an earlier visit.
- Near-bank tests pin world, valley, canal, departure day and `observe:<departure ID>`. D7 stays with the owner.

## Changes and validation

- tests/canalObservationHistory.test.ts (166), docs/prompts/d7-observation-compat.md (11)
- docs/handoffs/pack-d7-observation-compat.md (60), docs/AI_HANDOFF.md (6831, +1 only)
- Original 0e239a6e only: Windows Node 22.23.5, 31 base blobs verified by Git object hashes plus the new test.
  Node test runner with temporary TS transform and alias/JSON resolution, no production changes.
  Four new tests and nine forestFutureDeer tests passed. No full manifest, browser or device claim.
- Follow-up changed only the test and this pack. Linux Node 24.24.0, isolated TS/alias/JSON loader:
  5 history + 9 deer passed. A separate probe matched the old writer to the fixture. In-memory mutations
  to ridge, wrong ID and missing range check failed 4, 4 and 1 history tests respectively. Automatic CI pending.
- Standard reproduction: node tests/run-unit-tests.mjs tests/canalObservationHistory.test.ts tests/forestFutureDeer.test.ts
  (also includes nestedContent via the normal runner). Hosted evidence belongs in the PR.
