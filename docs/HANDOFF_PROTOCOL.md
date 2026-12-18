# Multi-Tool Handoff Protocol (Codex ↔ SureThing ↔ Antigravity)

## 1. Task pack (`docs/handoffs/pack-<id>.md`, at most 60 lines)

The lead includes one handoff with the task diff. Use [AGENTS.md](../AGENTS.md) for permissions and verification. Separate current scope, full baseSha, changed paths and line counts, locked interfaces, actual commands and results, gaps and reviewer (pending if unknown) from dated background. Check current refs and decisions before carrying any old item forward.

For each run record baseSha, headSha, actual checked-out testedSha from logs, run URL and attempt, environment, coverage, outcome and gaps. Identify dirty changes. Mark missing values pending. Never infer checkout from job names or branch head. Distinguish passed, failed, skipped, not run, running and cancelled. Report automation, merge, deployment, device testing and owner acceptance separately. Put later SHAs and results in the authorized PR description and delivery report to avoid self-referential commits.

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
