# Multi-Tool Handoff Protocol (Codex ↔ SureThing ↔ Antigravity)

## 1. Task pack (`docs/handoffs/pack-<id>.md`, at most 60 lines)

The lead includes the pack with the draft under [AGENTS.md](../AGENTS.md). Link the task and record scope, baseSha, changed paths and line counts, locks, actual checks, gaps and reviewer (pending if unknown). Keep dated history distinct. Put later commit IDs and results in the authorized PR and delivery, without a self-referential commit.

### Evidence

- Write each distinct full SHA once per record, then refer to its field name. Keep original baseSha and candidate headSha. Identify current integration base, synthetic merge, actual checkout (testedSha), workflow revision including reusable calls, build source and deployed revision as applicable. State equivalence only when verified.
- Group by target, environment and scope. Record local command and uncommitted changes or event, run URL, attempt, jobs and checkout logs. Trace artifacts to producing jobs and inputs. For partial reruns keep each contributing attempt. Distinguish passed, failed, skipped (why), not run, running, cancelled and unknown. List gaps.
- Map each applicable requirement to local, automatic CI or other traceable evidence. Check changes to inputs, dependencies, baseline, environment and commands before reuse. Preserve execution dependencies such as build before artifact consumption. Reuse unaffected coverage with its rationale and original target. Fill gaps without relabelling an earlier run as a new pass.
- Follow the [CI checklist](ci-pages.md) through conditions, commands, failure propagation, shards and aggregation. Account separately for Linux and Windows, plain `pnpm depcruise` and `pnpm depcruise:budget` with its comparison base. A green badge, branch, PR description or previous success alone proves no coverage.
- Report design adoption, implementation, automated results, independent review, merge, deployment, device testing and owner acceptance separately.

### Independent review

Record the actual reviewed SHA, scope, findings, conclusion, evidence links and gaps in Markdown. On re-review link the original report at its immutable revision where available. Check the delta and invalidated assumptions, mark each earlier finding resolved, unresolved or unverified with evidence, and record new findings. A changed candidate inherits no approval.

Protect sensitive information from the start. Only a separately authorized lead may archive a publishable report after checking destination visibility, existing files and prior revisions. Use `review/<id>` and `docs/reviews/<id>-<reviewer>.md`. Preserve earlier reports in history and link their pinned commits. Keep a sensitive original private and intact. Only archive an explicitly authorized, labelled redaction with conclusions unchanged. Return the full archive commit SHA and permanent file link. Archiving neither modifies the candidate nor grants owner approval or merge authority.

## 2. Routine Milestone Handoff (`docs/HANDOFF.md`, overwrite ≤ 60 lines)
Leave this file unchanged on task branches. At milestone close, only the designated integrator overwrites it after verification.

1. **Tool & Changed Files**: Added/modified files and current line counts (flag files ≥ 240 lines).
2. **Verified Items**: Passing commands/CI checks and tested behaviors.
3. **Unverified & Known Risks**: Items only compile-checked and not yet playtested in-game (e.g., coordinates, collisions, feel).
4. **Locked Interfaces & Constraints**: Name the contract, dependent callers, decision or failure it protects, and scope or expiry. Distinguish an implementation example from an active lock. Preserve active constraints until their stated end or authorized replacement.
5. **Next Turn Tasks**: 1–2 most direct next goals.

## 3. Web AI handoff (`docs/AI_HANDOFF.md`)

The lead leaves this file untouched for documentation or prompts only. For ordinary code work append exactly one line at EOF, preserving concurrent entries.

`date｜pack name｜[pack file](handoffs/pack-<id>.md)`

If the cloud interface requires a full rewrite and that operation is blocked, preserve the original. Link the pack and candidate in the delivery and authorized PR, cross-reference the PR in the pack when available and mark the index pending in both. Do not bypass a refusal or retry the upload. Only update the body on an explicit owner request for a standalone web AI package.

For read-only transfer use the [resume block](prompts/README.md#resume-or-transfer). If repository access fails, include only permitted, sanitized excerpts and diffs with exact paths, versions, coverage and omissions. For a standalone package also include the following.

- Start with: task, baseline commit, uncommitted changes, reproduction steps, acceptance criteria.
- End with: minimal diff or key source excerpts, tests performed with results, and remaining verification gaps.
