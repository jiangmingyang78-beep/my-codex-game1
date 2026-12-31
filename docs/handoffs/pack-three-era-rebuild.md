# Three-era rebuild plan

- Task. Owner-directed plan for rebuilding Emberwood as three games on one world. Authorized on 2026-12-30: commit to a new branch and open a draft PR.
- baseSha. `c981bb5`.
- Scope. New `next/` rules, contracts, roadmap and M0 task cards. Owner decisions recorded in `AGENTS.md`, `docs/OWNER_DECISIONS.md` and `docs/SURVIVAL_MERGE.md`. No game code, data, assets, workflows or dependencies change.
- Reading order. [Roadmap](../../next/ROADMAP.md), [rules](../../next/AGENTS.md), [contracts](../../next/shared/contracts.ts), [cards](../../next/tasks/README.md).
- Locks. None. The new rules for `next/` take effect only when the owner merges.
- Evidence. Commands and results are in the PR description. The atlas hash in card 0.2 matched on Node 22.24.0 and 24.22.3, Linux.
- Gaps. `next/` has no build yet (card 0.1). The compiler settings in card 0.1 type-check the contracts and pinned hex-world source in a temporary workspace. Device frame rate is unmeasured. Windows export of the atlas is unverified.
- Review. A review of `8478e31` relayed by the owner asked for changes before merge. Addressed in this revision: decision wording, authorization in prompts, full constitution reading, compiler scope, `@types/node` pin, host settings and the fixed-base diff. Kept `fflate`, which hex-world needs. Also fixed touch input in card 0.4. Re-review pending.
- Open owner decisions. Confirm the wording of rebuild decisions 1 and 2. Say whether the chronicle must survive between milestones.
