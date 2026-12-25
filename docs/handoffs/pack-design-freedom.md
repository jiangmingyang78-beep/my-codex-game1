# Design freedom · [Task](../prompts/design-freedom.md)

- baseSha `a9d988ed57628d359de188e86b59f4fad5bb2916` · 2026-12-25 · work/design-freedom → main.
- Scope: owner-requested documentation draft only. Separate local clone. #161 has no overlapping paths at inspection.
- [Sources, application and decision points](../proposals/design-freedom/README.md) · [73 review entries](../proposals/design-freedom/decisions.md).
- Preserved the tracked v1.1 candidate and digest, effective v1.0 §1, original story facts, authority, all inventory statuses, game, saves, test code, workflows and budgets.
- Windows, Node 22.23.5, pnpm 10.26.1. Frozen install with scripts disabled. Initial sandbox denied dependency access. Isolated retry passed `pnpm check:hygiene` (1,056 files, 22 size warnings) and `node tools/check-constitution.mjs` (tracked v1.1 file only).
- Candidate checks: staged diff, paths, added links and line ranges, commands and template, §1/§3/§10 of the charter and §1/§§3–5 of the spine compared to v1.0/v1. Verify final results and exact head in the PR.
- No local game suite, device or player test for this docs-only draft. Automatic Actions reported separately. No manual CI. Documentation-only task leaves handoff indexes unchanged.
- Independent review and owner decisions pending. No sign-off, merge, rollout or migration. Next: resolve the linked choices against the old rules and reconcile the final text before adoption.

| Changed path | Final lines |
| --- | --- |
| .github/PULL_REQUEST_TEMPLATE.md | 72 |
| AGENTS.md | 82 |
| DESIGN.md | 80 |
| README.md | 100 |
| docs/EMBERWOOD_ROADMAP_v2.3.md | 492 |
| docs/GOVERNANCE.md | 25 |
| docs/HANDOFF_PROTOCOL.md | 41 |
| docs/OWNER_DECISIONS.md | 95 |
| docs/SURVIVAL_MERGE.md | 71 |
| docs/ci-pages.md | 130 |
| docs/prompts/README.md | 50 |
| docs/region-rollout-plan.md | 77 |
| docs/prompts/design-freedom.md | 9 |
| docs/proposals/design-freedom/README.md | 49 |
| docs/proposals/design-freedom/decisions.md | 126 |
| docs/proposals/design-freedom/THEME_CONSTITUTION.md | 114 |
| docs/proposals/design-freedom/NARRATIVE_SPINE.md | 82 |
| docs/handoffs/pack-design-freedom.md | 31 |
