# Task prompts

Use [AGENTS.md](../../AGENTS.md) for authority and integration and the [handoff protocol](../HANDOFF_PROTOCOL.md#evidence) for evidence. Use one lowercase hyphenated ID for `docs/prompts/<id>.md`, `work/<id>`, `review/<id>` and `docs/handoffs/pack-<id>.md`.

## Start

> Apply the [v1.2 charter](../THEME_CONSTITUTION.md), [spine](../NARRATIVE_SPINE.md) and [effective decisions](../proposals/design-freedom/decisions.md). Archived assignments do not restore single-mode, camp-only, fixed presentation, blanket innovation or universal parity requirements. Preserve still-applicable gates and owner decisions.

> In jiangmingyang78-beep/my-codex-game1 read AGENTS.md and `docs/prompts/<id>.md` at taskSha. Confirm the assignment, original baseSha and relevant current refs. Verify that the applicable instructions actually loaded. Read missing sources directly.

- Existing task on main — use its pinned revision and check current decisions.
- First dispatch — follow the owner's assignment. Include the English task and pack in the same draft. Share its head as taskSha and keep the original base. No preliminary main write.
- Existing draft — reuse it. Check owner, scope, base and head. Read the pinned task and pack. Revalidate earlier evidence against current sources. Investigate changes, contrary evidence and gaps under AGENTS.md before judging impact.

A prior task describes its own scope. Check its end condition and current owner decisions before carrying a lock forward. Identify the player or developer outcome before prescribing a mechanism. For a redesign, use the [inventory](../SURVIVAL_MERGE.md) and [decision record](../OWNER_DECISIONS.md) to distinguish retained behavior, intended changes and unresolved conflicts. Treat the inventory as coverage evidence for affected areas. The inventory alone cannot assign an unrelated feature to an old area, mode or renderer. Check the effective product direction separately. If changing a path, check both automatic discovery and explicit build, test, asset and CI lists. Keep routine iteration in the existing task. A prototype cannot authorize production adoption.

## English task template

Link shared rules instead of copying them. Include only task-specific details and necessary version or evidence links.

~~~text
Outcome, retained behavior, intended differences and acceptance evidence:
Allowed files and required inputs at baseSha:
Role, explicit task grants, lock sources and duration, exclusions:
Specific checks and expected results:
Deliverables, external blockers and affected steps:
~~~

## Optional role instructions

Choose only the roles needed. Apply the constitution's independent review requirements where applicable.

- Lead — share one baseline and file assignments, integrate returned diffs and verify the combined candidate.
- Implementation contributor — return the assigned diff, evidence and gaps without pushing, merging or deploying. Without write access, supply an applicable patch from verified source.
- Researcher — read only. Return sources, counterexamples and applicability.
- Reviewer — inspect the specified headSha read-only. Bind the [report and re-review](../HANDOFF_PROTOCOL.md#independent-review) to the actual reviewed revision. Cite paths, lines and runs. For player-facing changes follow [Prompt R](../EMBERWOOD_ROADMAP_v2.3.md) under §§0 and 9 of the approved constitution identified in [AGENTS.md](../../AGENTS.md).

## Resume or transfer

Use real paths and full SHAs once, then refer to their names. Check the scope of existing grants in the receiving session.

~~~text
Repository: jiangmingyang78-beep/my-codex-game1
Task: docs/prompts/<id>.md @ <taskSha>
Original baseSha: <baseSha>
Draft and review headSha: <URL> @ <headSha>
Role, allowed scope, exclusions and locks: <details>
Handoff: docs/handoffs/pack-<id>.md @ <headSha or other pinned revision>
Verified: <evidence link, testedSha, environment, scope and result>
Prior report and reviewed SHA if applicable: <permanent link and revision>
Gaps, concurrent owners and next action: <details>
~~~
