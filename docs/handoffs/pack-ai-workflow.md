# ai-workflow · Documentation patch

Repository jiangmingyang78-beep/my-codex-game1 · work/ai-workflow → main
Original baseSha `ec83c5f5936fa98c4e4a4008089a83bef46a5b0e`
Task [ai-workflow](../prompts/ai-workflow.md) is included in this draft.
See the draft PR for headSha, testedSha and Actions links after publication. Review feedback on 32ecc32 addressed. Independent re-review pending.

## Resulting line counts (* ≥240)

- `.github/PULL_REQUEST_TEMPLATE.md` 66
- `AGENTS.md` 57
- `README.md` 96
- `docs/ARCHITECTURE_OPTIMIZATION_PLAN.md` 257*
- `docs/ARCHITECTURE_REVIEW.md` 293*
- `docs/DAWNLIKE_CHARACTER_HANDOFF.md` 1241*
- `docs/EMBERWOOD_ROADMAP_v2.3.md` 491*
- `docs/HANDOFF_PROTOCOL.md` 29
- `docs/MVP_CHECKLIST.md` 409*
- `docs/PERFORMANCE_OPTIMIZATION_INTEGRATION_PLAN.md` 388*
- `docs/ci-balancing.md` 105
- `docs/ci-pages.md` 128
- `docs/handoffs/pack-ai-workflow.md` 42
- `docs/prompts/README.md` 45
- `docs/prompts/ai-workflow.md` 19

## Evidence and limits

- GitHub tree complete (3,051 entries). Checked three recent commits and 14 open PR file lists.
- #19 proposes typecheck-only local coverage. Keep the existing CLAUDE import and full gates.
- #60 and #63 remain experiments. #64 changed Windows budget semantics and #68 retired the separate relative alert. See [CI evidence](../ci-pages.md).
- #73 integrated F0-A. #74 owns F0-B. No related branch, test or workflow edits here.
- Scratch checks on Git blob verified inputs passed: git diff --check, git apply --check, apply and compare, node tools/check-constitution.mjs, changed link paths, script names and PR fields.
- Walkthroughs only: bootstrap from explicit assignment, resume pinned draft, two readers inspect the same pin without writes, head drift invalidates affected review, docs skip indexes, CI failure blocks acceptance, implementation without write access returns a patch. Research returns evidence and review returns findings.
- Pre-publication checks cover documentation only. No merge, deployment, device testing or owner acceptance in this pack.
- Locked: charter and pins, owner log and D1–D7, architecture, startup, save compatibility, gate definitions, thresholds, historical evidence and both shared handoffs.

- Review follow-up on 32ecc32bad6cf1c92a8adba362a2060d265fa319 aligned role outputs, pack paths and prompt R with charter sections 0 and 9.

## Baseline only

- [Pages deployment](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50307219458/job/155191807794) succeeded. Scheduled E2E is tracked separately.
- #55 remains a draft. No E0 sign-off, Android result or release permission verified.
