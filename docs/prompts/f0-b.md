# F0-B · Recursive content discovery and schema checks

Use GitHub main `ec83c5f5936fa98c4e4a4008089a83bef46a5b0e`. Confirm #73 and Pages run 50307219458.
Read AGENTS.md, docs/{HANDOFF,OWNER_DECISIONS,EMBERWOOD_ROADMAP_v2.3,THEME_CONSTITUTION}.md,
docs/prompts/{README,f0-a}.md and docs/handoffs/pack-f0-a.md. Check open PRs for overlap.
Stop on conflicting edits or incomplete F0-A acceptance. Preserve #60 and #63.

Extend scripts/validate-data.mjs with a build-only helper and isolated tests.
Reuse schemaChecks and the core/schema/crossRefGraph.ts index and link passes.
Keep top-level dataSnapshot and auxiliary validation intact. Register landmarks, traceGraph, forms
and abilities below src/frontend/src/data. Require deterministic recursive JSON coverage by
relative path. Report absent roots as NOT_INTEGRATED. Fail empty, missed or invalid inputs.
Check C5 era, eraQuestion and crossEraEcho against actual echo definitions. Check duplicate
IDs within their own domain. Resolve forward references and reject absent or unknown targets.
Keep parsed files, definitions, links and diagnostics available without reparsing.

Mandatory discovery regression even under future selective runs. Target with
`node tests/run-unit-tests.mjs tests/nestedContent.test.js tests/blueprintAndCrossRef.test.ts tests/dataValidator.test.ts tests/auxiliaryData.test.js`.
Use pnpm validate:data on real data. Reuse valid automatic Actions runs and verify the draft PR gate.
No production fixtures, runtime loading changes, content, saves, event changes, workflows, budget
changes, F0-C or F1. Deliver work/f0-b and docs/handoffs/pack-f0-b.md. Do not merge or deploy.
