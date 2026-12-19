# F0-C · [Theme lint](../prompts/f0-c.md)

baseSha `c5a2858e931ce91b5466e7a32f64a62467a017c8` · work/f0-c → main
Reviewer pending. See the draft for the final candidate, checkout provenance and Actions outcomes.

## Boundaries

- Build-only. F0-B reads and parses the four registered domains. Lint runs on schema-valid files before domain status is finalized. No new runtime or save fields.
- No production records in those roots at base. Keep NOT_INTEGRATED distinct from passing content. The top-level legacy tables retain their own validation.
- The [legacy audit](../audits/CONSTITUTION_LEGACY_AUDIT.md) grants no class-C exceptions. The registry is empty. Never exempt a new record by metadata.
- Any later exception needs a reviewed audit ID, rule and expiry stage. Update reached stages when advancing milestones. Missing or reached expiries fail. No bypass for legacy gameplay was added.

## Authoring and review

- Spellings normalize case and separators. Check full keys and semantic write targets, not arbitrary string fragments.
- Use completion/ending/stage conditions with all/any trees or tagged operators and children. Arrays default to conjunction. Every alternative needs a positive understanding or repair predicate. Negation alone is not evidence.
- Animal definitions use kind/type animal, an animal collection or a recognized species and a nonblank ecologyRole. Future forms cannot expose attack inputs or damage. Use humanTrace (nonblank string or list) on each future record.
- Mark degraded states and their effects explicitly. Identify causes by action/event (present.fell or repairCanal), keeping grove and canal distinct, including across files.
- C4 checks player fields such as title, text, description, dialogue and tooltip. Compare to PR base, merge-group base, push before or local HEAD. Missing comparison data can produce extra advisories, never a gameplay verdict.
- This is a finite vocabulary, not a proof of arbitrary scripts. Review new domain spellings and narrative meaning when introducing production content.
- Design references: [condition groups](https://github.com/CacheControl/json-rules-engine/blob/master/src/rule.js) and [rule reporting](https://github.com/eslint/eslint/blob/main/docs/src/extend/custom-rules.md). No added dependency.

## Files and lines

- `scripts/lib/content-policy.mjs` 232
- `scripts/lib/previous-content.mjs` 36
- `scripts/lib/nested-content.mjs` 149
- `scripts/validate-data.mjs` 96
- `tests/nestedContent.test.js` 107
- `tests/contentPolicy.test.js` 132
- `docs/prompts/f0-c.md` 12
- `docs/handoffs/pack-f0-c.md` 39

## Verification

- Pre-push Linux, Node 24, isolated GitHub sources and candidate edits. Temporary resolver for TS, JSON and aliases. Node test runner, contentPolicy + nestedContent 12/12. Existing assertions preserved.
- Isolated Git fixture: unchanged title 0 C4 advisories, changed title 1. Charter version and digest verified with `node tools/check-constitution.mjs`.
- Reproduce via `node tests/run-unit-tests.mjs tests/contentPolicy.test.js` and `pnpm validate:data`. Hosted results belong in the PR.
- Web index pending under the [blocked rewrite fallback](../HANDOFF_PROTOCOL.md). No device testing, manual acceptance, merge or deployment.
