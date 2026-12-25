# Design freedom · [Task](../prompts/design-freedom.md)

- baseSha `a9d988ed57628d359de188e86b59f4fad5bb2916` · 2026-12-25 · work/design-freedom → main.
- Scope: owner-requested documentation draft only. Separate local clone. #161 has no overlapping paths at inspection.
- [Sources, application and decision points](../proposals/design-freedom/README.md) · [73 review entries](../proposals/design-freedom/decisions.md).
- Preserved the tracked v1.1 candidate and digest, effective v1.0 §1, original story facts, authority, all inventory statuses, game, saves, test code, workflows and budgets.
- Original local checks on Windows, Node 22.23.5, pnpm 10.26.1. Frozen install with scripts disabled. Initial sandbox denied dependency access. Isolated retry passed `pnpm check:hygiene` (1,056 files, 22 size warnings) and `node tools/check-constitution.mjs` (tracked v1.1 file only).
- Pre-commit checks: staged diff, paths, added links and line ranges, commands and template, §1/§3/§10 of the charter and §1/§§3–5 of the spine compared to v1.0/v1. Verify final results and exact head in the PR.
- No local game suite, device or player test for this docs-only draft. Automatic Actions reported separately. No manual CI. Documentation-only task leaves handoff indexes unchanged.
- Owner response to d5ea583 recorded in the decision log. T1 and C6 amended, D1a accepted, D3b retained, remaining recommendations accepted. Independent review and final text approval pending. No merge or rollout.

## Follow-up on [#164](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/164)

- Reviewed draft head `00f92567a9257f122c75cc6cdc340a8112a86e05` against baseSha. Original [Quality Gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51808278338) and [health](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51808278331) outcomes concern that earlier revision only.
- Corrected linked decisions, rollout conditions, charter references, Prompt R, review template, current architecture and art scope. Traced entry, discovery and build assumptions in [CI guidance](../ci-pages.md#reading-a-candidate-run).
- [Partial decision examples](../proposals/design-freedom/README.md) cover retained and replaced behavior. No gate or runtime change. Current-version checks and remaining gaps in PR. This is a self-check, independent review remains pending.

| Changed path | Final lines |
| --- | --- |
| .github/PULL_REQUEST_TEMPLATE.md | 72 |
| AGENTS.md | 85 |
| DESIGN.md | 84 |
| README.md | 100 |
| docs/ART_STYLE_SPEC.md | 126 |
| docs/EMBERWOOD_ROADMAP_v2.3.md | 492 |
| docs/GOVERNANCE.md | 27 |
| docs/HANDOFF_PROTOCOL.md | 41 |
| docs/OWNER_DECISIONS.md | 116 |
| docs/SURVIVAL_MERGE.md | 77 |
| docs/ci-pages.md | 139 |
| docs/prompts/README.md | 50 |
| docs/region-rollout-plan.md | 79 |
| docs/prompts/design-freedom.md | 11 |
| docs/proposals/design-freedom/README.md | 68 |
| docs/proposals/design-freedom/decisions.md | 126 |
| docs/proposals/design-freedom/THEME_CONSTITUTION.md | 116 |
| docs/proposals/design-freedom/NARRATIVE_SPINE.md | 86 |
| docs/handoffs/pack-design-freedom.md | 38 |
