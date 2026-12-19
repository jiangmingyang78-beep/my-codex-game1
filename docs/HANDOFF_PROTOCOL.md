# Multi-Tool Handoff Protocol (Codex ↔ SureThing ↔ Antigravity)

## 1. Task pack (`docs/handoffs/pack-<id>.md`, at most 60 lines)

The lead includes the pack with the draft under [AGENTS.md](../AGENTS.md). Link the task and record scope, baseSha, changed paths and line counts, locks, actual checks, gaps and reviewer (pending if unknown). Keep dated history distinct. Put later commit IDs and results in the authorized PR and delivery, without a self-referential commit.

### Evidence

- Within a record, write each distinct full commit SHA once. Reference it by name elsewhere (e.g. testedSha = headSha only when verified). Distinguish the original base, candidate, merge checkout and build source when different.
- Tie each result to the actual tested revision, environment and scope using checkout logs or artifact provenance. Include the command or run URL and attempt, local changes and gaps. Mark unknowns explicitly. A branch name or run label cannot prove the target.
- Group checks sharing evidence. Separate passed, failed, skipped, not run, running and cancelled outcomes. Never count an earlier run as a pass for a new version. Keep automation, merge, deployment, device tests and owner acceptance distinct.

## 2. Routine Milestone Handoff (`docs/HANDOFF.md`, overwrite ≤ 60 lines)
Leave this file unchanged on task branches. At milestone close, only the designated integrator overwrites it after verification.

1. **Tool & Changed Files**: Added/modified files and current line counts (flag files ≥ 240 lines).
2. **Verified Items**: Passing commands/CI checks and tested behaviors.
3. **Unverified & Known Risks**: Items only compile-checked and not yet playtested in-game (e.g., coordinates, collisions, feel).
4. **Locked Interfaces & Constraints**: New export signatures or `WeakMap` conventions the next turn must not break.
5. **Next Turn Tasks**: 1–2 most direct next goals.

## 3. Web AI handoff (`docs/AI_HANDOFF.md`)

The lead leaves this file untouched for documentation or prompts only. For ordinary code work append exactly one line at EOF, preserving concurrent entries.

`date｜pack name｜[pack file](handoffs/pack-<id>.md)`

If the cloud interface requires a full rewrite and that operation is blocked, preserve the original. Link the pack and candidate in the delivery and authorized PR, cross-reference the PR in the pack when available and mark the index pending in both. Do not bypass a refusal or retry the upload. Only update the body on an explicit owner request for a standalone web AI package.

For read-only transfer use the [resume block](prompts/README.md#resume-or-transfer). If repository access fails, include only permitted, sanitized excerpts and diffs with exact paths, versions, coverage and omissions. For a standalone package also include the following.

- Start with: task, baseline commit, uncommitted changes, reproduction steps, acceptance criteria.
- End with: minimal diff or key source excerpts, tests performed with results, and remaining verification gaps.
