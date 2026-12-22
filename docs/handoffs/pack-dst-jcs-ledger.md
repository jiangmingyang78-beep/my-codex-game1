# Deterministic world tests and v6 batch integrity

Owner task on feat/deterministic-dst-and-jcs-ledger, following [the G3 handoff](pack-g3-prompt-r-findings.md).
baseSha `b4a5887d3ef1648bb33ca14b6e98fd53dc994fe1` (main). Independent review pending.

## Reproduce
- Run `pnpm test:dst` for seeds 0 through 999. Run `pnpm test:dst 71` to replay one seed and print its trace.
- The unit runner also discovers the suite through `pnpm test`. Seeds run in ascending order. The first failure reports the lowest failing seed in that run and the executed prefix through the failure. It does not search all possible shorter schedules.
- The test-only Mulberry32 driver advances a virtual clock, supplies nonces and injects candidate, pending, ticket, corruption, first-frame, publication, lost-ack and flag-switch failures. Each seed exercises a paid repair, recovery, duplicate delivery and two round trips through openWorld.
- The driver uses memory storage, identity shard codecs and a synchronous exclusive callback. It does not model browser scheduling, real lease contention or disk durability. See [FoundationDB simulation](https://github.com/apple/foundationdb/blob/main/documentation/sphinx/source/testing.rst) for the seeded workload approach.
- Run `node tests/run-unit-tests.mjs tests/jcs.test.ts tests/batchLedger.test.js tests/mechJourney.test.js` for independent vectors and publication counterexamples.

## Format and trust boundary
- [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html) defines the UTF-8 bytes. JSON values use ECMAScript number and string serialization, raw UTF-16 key order and no normalization. The API accepts parsed JSON values. Duplicate names must be rejected at a text ingestion boundary before parsing can collapse them.
- S-05. The request digest covers JCS of [kind, shard, ordered commands, descent or null, original candidate checksum]. An absent command list means []. The stored batch string preserves the request even for repeated commands which emit no events. Retry keeps the original transaction identity and candidate rules.
- R-03. One link per publication covers JCS of [ledger header, scope, prevHash, revision, txId, request digest, from, end, original events in that half-open interval]. prevHash is the preceding stored hash or null at cutover. The previous end supplies from. Empty batches and implicit expansion events are covered.
- Both digests use [FIPS 180-4 SHA-256](https://csrc.nist.gov/pubs/fips/180-4/upd1/final), lowercase hex. Cold reads and the storage lease are synchronous. [SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest) requires a secure context and returns a promise. Node crypto independently checks the synchronous implementation.
- Verify the original canonical request bytes and original event values before restoreJournal, projection, shard decoding or any future upcast. Only additive changes or pure read-model upcasters are allowed. Never rewrite the evidence to fit a later model. Reject unknown ledger versions.
- The chain detects accidental damage and an isolated event replacement after outer resealing. It is unkeyed. It cannot authenticate the author, prevent complete local rewrites, detect rollback to another valid snapshot or strengthen the existing shard checksum.
- The last verified manifest per storage object can be reused only for identical bytes, key, scope and world. Its data is frozen. Pending records, shard bytes and authorization are always checked separately.

## Compatibility and recovery
- Unchained v6 loads as legacy-unverified with no writes. Keep legacy retries on their original fingerprint. Never infer earlier batch boundaries. On the first successful write record ledger.schemaVersion 1, chainStartRev, legacyCursor and the legacy-unverified prefix. New worlds start at revision 1 with no prefix.
- Keep the same key and sole manifest publication. Failed publication leaves the committed manifest and referenced shards intact. An inactive candidate may remain. After a lost acknowledgment, reload and retry the original transaction. Older readers may reject extended manifests. Preserve a pre-cutover export before rolling a client back. Do not strip proofs or clear saves.
- Storage grows with transactions and command bytes. Cold verification and manifest serialization scale with history. No compaction or long-session quota guarantee.

## Changed paths and local checks
- package.json 60, scripts/replay-dst.mjs 7. No dependency, lock, workflow, flag, balance or player-facing changes.
- src/frontend/src/adapters/storage/ jcs.ts 37, ledger.ts 169, sha256.ts 76, manifest.ts 217, publication.ts 174, world.ts 288.
- tests/ fixtures/worldDst.ts 186, worldDst.test.ts 30, jcs.test.ts 65, batchLedger.test.js 120, eventBaseline.test.ts 300, mechJourney.test.js 300, worldHistoricalAuthorization.test.ts 181.
- docs/handoffs/pack-dst-jcs-ledger.md 33.
- Local Windows x64, Node 22.23.5, pnpm 10.26.1. Tested baseSha plus candidate changes before commit. See the draft for results, measured timings and remaining gates.
- Independent review, physical devices, exhaustive schedules and owner acceptance pending. No merge or deployment.
