# F0-B · Content validation
Base `ec83c5f5936fa98c4e4a4008089a83bef46a5b0e` · reviewer Codex integration lead.
F0-A verified by Pages run 50307219458. No local checkout.
- scripts/validate-data.mjs (95 lines)
- scripts/lib/nested-content.mjs (142 lines)
- src/frontend/src/core/schema/crossRefGraph.ts (270 lines)
- tests/nestedContent.test.js (107 lines)
- docs/prompts/f0-b.md (21 lines)
- docs/handoffs/pack-f0-b.md (27 lines)

## Contract
- One parsed map per CLI invocation. Preserve top-level snapshot and all legacy rules.
- Node recursive enumeration mirrors tests/run-unit-tests.mjs. Keep the runtime-created tree test mandatory.
- Content metadata follows roadmap F0, constitution §2/C5 and timeline/types.ts.
- Accept a record or list, with one key or a nonempty list. Preserve domain payload fields.
- Explicit IDs use the containing content domain. Do not infer IDs from file names or references.
- Echo definitions come from echoView({}) only. No optional-domain bypass for these links.
- validateContent returns per-file parsed values/schema status, definitions, references, errors and warnings.
- All four roots absent on base. No final payload schemas or runtime imports yet.
- New validation stays in scripts. Runtime data loading, event and save contracts remain locked.
- Historical AI index untouched due to overlapping PRs and the blocked full-file upload.

## Verification
- Static review complete. See draft PR for actual checkouts, results and run URLs after push.
- Existing Actions run pnpm validate:data and pnpm test. No standalone targeted workflow available.
- Require nestedContent, blueprintAndCrossRef, dataValidator and auxiliaryData plus automatic Quality Gate.
- No manual game testing, production content integration, merge or deployment.
