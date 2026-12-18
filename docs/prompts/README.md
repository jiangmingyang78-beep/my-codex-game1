# Task prompts

Use one short lowercase hyphenated ID throughout. Replace placeholders with full Git commit IDs and real paths. [AGENTS.md](../../AGENTS.md) governs authority, integration and verification. Follow the [handoff protocol](../HANDOFF_PROTOCOL.md).

## Start

> In jiangmingyang78-beep/my-codex-game1 read AGENTS.md and docs/prompts/<id>.md at <taskSha>. Use original baseSha <baseSha>. Verify scope and current refs before work.

Use the same ID for `docs/prompts/<id>.md`, `work/<id>`, `review/<id>` and `docs/handoffs/pack-<id>.md`. Read pinned files through GitHub by SHA, including linked rules at the relevant revision. Check current main for newer decisions or restrictions. A moving branch name cannot identify a review target.

- Existing task on main — use its pinned revision. Compare the prompt's baseline with the assignment.
- First dispatch — if absent, use the owner's explicit current assignment. The authorized lead includes the English prompt and handoff in the same draft as the work. Share the candidate SHA as taskSha, retaining the original baseSha. No preliminary main write or merge is needed. For implementation without write access, return an applicable patch based on verified source and list gaps.
- Existing draft — verify owner, scope, base and current head before resuming. Read the task and pack at that head, inspect the delta from the original baseline and reconcile any changes since dispatch. Reuse the draft.

## English task template

~~~text
Objective and acceptance evidence:
Allowed files and required inputs at baseSha:
Locked interfaces and exclusions:
Specific checks and expected results:
External blockers and affected steps:
~~~

## Optional role instructions

Choose only the roles needed. Apply the constitution's independent review requirements where applicable.

- Lead — share one baseline and file assignments, integrate returned diffs and verify the combined candidate.
- Implementation contributor — return only the assigned diff, evidence and gaps.
- Researcher — read only. Return sources, counterexamples and applicability.
- Reviewer — inspect the specified headSha read-only. Return findings citing paths, lines and runs. For player-facing changes, another model or the owner runs prompt R before merge in the [roadmap](../EMBERWOOD_ROADMAP_v2.3.md) under sections 0 and 9 of the [constitution](../THEME_CONSTITUTION.md).

## Resume or transfer

~~~text
Repository: jiangmingyang78-beep/my-codex-game1
Task: docs/prompts/<id>.md @ <taskSha>
Original baseSha: <baseSha>
Draft and review headSha: <URL> @ <headSha>
Role, allowed scope, exclusions and locks: <details>
Handoff: docs/handoffs/pack-<id>.md @ <candidateSha>
Verified: <run URL, testedSha, scope and result>
Gaps, concurrent owners and next action: <details>
~~~
