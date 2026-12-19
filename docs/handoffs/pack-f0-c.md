# F0-C · [Theme lint](../prompts/f0-c.md)

baseSha `c5a2858e931ce91b5466e7a32f64a62467a017c8` · work/f0-c → main
[Draft PR #77](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/77) · [Codex review of a706bf94](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/702b4cffa31f492f70c4c363233b5f0e9780f0a6/docs/reviews/f0-c-codex.md) requested changes. Follow-up review pending.

## Boundaries

- Build-only. F0-B reads and parses the four registered domains. Lint runs on schema-valid files before domain status is finalized. No new runtime or save fields.
- No production records in those roots at base. Keep NOT_INTEGRATED distinct from passing content. The top-level legacy tables retain their own validation.
- The [legacy audit](../audits/CONSTITUTION_LEGACY_AUDIT.md) grants no class-C exceptions. The registry is empty. Never exempt a new record by metadata.
- Any later exception needs a reviewed audit ID, rule and expiry stage. Update reached stages when advancing milestones. Missing or reached expiries fail. No bypass for legacy gameplay was added.

## Authoring and review

- Spellings normalize case and separators. Check full keys and semantic write targets, not arbitrary string fragments.
- Use completion/ending/stage conditions with all/any trees or tagged operators and children. Arrays default to conjunction. Every alternative needs a positive understanding or repair predicate. Negation alone is not evidence.
- Animal definitions use kind/type animal, an animal collection or a recognized species on a root definition or form and a nonblank ecologyRole. Future forms cannot expose attack inputs or damage. Use humanTrace (nonblank string or list) on each future record.
- Mark degraded states and their effects explicitly. Identify causes by action/event (present.fell or repairCanal), keeping grove and canal distinct, including across files.
- C4 checks player fields such as title, text, description, dialogue and tooltip. Compare to PR base, merge-group base, push before or local HEAD. Missing comparison data can produce extra advisories, never a gameplay verdict.
- This is a finite vocabulary, not a proof of arbitrary scripts. Review new domain spellings and narrative meaning when introducing production content.
- Design references: [condition groups](https://github.com/CacheControl/json-rules-engine/blob/master/src/rule.js) and [rule reporting](https://github.com/eslint/eslint/blob/main/docs/src/extend/custom-rules.md). No added dependency.

## Files and lines

- `scripts/lib/content-policy.mjs` 281 (≥240)
- `scripts/lib/previous-content.mjs` 36
- `scripts/lib/nested-content.mjs` 149
- `scripts/validate-data.mjs` 96
- `tests/nestedContent.test.js` 107
- `tests/contentPolicy.test.js` 233
- `docs/prompts/f0-c.md` 12
- `docs/handoffs/pack-f0-c.md` 50

## Original verification (a706bf94 only)

- Pre-push Linux, Node 24, isolated GitHub sources and candidate edits. Temporary resolver for TS, JSON and aliases. Node test runner, contentPolicy + nestedContent 12/12. Existing assertions preserved.
- Isolated Git fixture: unchanged title 0 C4 advisories, changed title 1. Charter version and digest verified with `node tools/check-constitution.mjs`.
- Reproduce via `node tests/run-unit-tests.mjs tests/contentPolicy.test.js` and `pnpm validate:data`. Hosted results belong in the PR.
- Web index pending under the [blocked rewrite fallback](../HANDOFF_PROTOCOL.md). No device testing, manual acceptance, merge or deployment.

## Review follow-up · 2026-12-19

- B1: keyed and tagged predicates share mandatory checks. Optional, disabled, negated, zero and conflicting combat predicates cannot establish a witness.
- B2/I5: read each event and landmark together, including trigger and when descriptors. Ordinary IDs and targets do not declare causes. Test lists, sibling rules and cross-domain collisions in both orders.
- I1/I2: allow layout.alignment display values while retaining numeric and counter checks. Match complete score/property pairs in semantic write paths after Unicode normalization.
- I3: propagate polarity through nested condition groups and invert the local trigger for else. Preserve enclosing degradation effects.
- I4: separate observation, reference and filter uses from species definitions. Keep explicit animal definitions, collections and form controls checked.
- Changed content-policy.mjs, contentPolicy.test.js and this pack only. Seven new regression groups check exact issue paths, domain status, collision provenance and legal neighbors.
- Static review only before push. Automatic Actions on the new head pending. Verify pnpm validate:data and pnpm test against actual checkouts. The original results above do not cover these edits.
- No manual dispatch, runtime edits, workflow changes, merge or acceptance. Keep the draft open for independent re-review.
