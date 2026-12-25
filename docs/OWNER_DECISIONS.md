# Owner decisions

Check each entry's source, authority, scope and end condition. Keep dated evidence when a decision expires or is superseded and link the successor. A proposal or pending confirmation carries no approval. Completion of an action creates no continuing grant.

## Design freedom review

**Owner response to #164 at d5ea583, 2026-12-25.** The owner accepted the remaining recommendations as presented, including D1a and the v1.2 direction, with the following specific decisions. This records the response, not a signature on the revised text or permission to merge.

- T1: AI may independently research and validate original technology only after searching open-source games and establishing that available implementations do not directly meet the requirement. Preserve the search evidence and compare results. No automatic production adoption.
- D1a: lift the permanent two-seal requirement. Protect existing seal progress and wins. D6 governs the current two-seal design.
- D3b: the proposed relaxation was rejected. The Past is fully combat-based, drawing on dungeon crawlers and roguelikes. Retain combat and drops for all seven encounters. Ecological causes may enrich combat. D3a and C7 still apply.
- C6: allow real ecological risks and death. After extinction, the game may use respawn or regeneration mechanics to reintroduce a species.

All other recommendations retain their reviewed scope, including pending matters. Formal charter adoption and implementation remain separate.

**Original request.** The owner requested a draft that keeps the story outline and theme intact while allowing modes, gameplay and implementation to evolve. The owner separately identified Tidal 2.4 as the direct replacement for the exploration portion. This identifies a design target, with no implied retirement of a particular mechanic, route, test or save. No runtime switch is authorized here.

The [decision table](proposals/design-freedom/README.md) maps the proposed revisions to the original decisions below. The technology policy, Survival direction, Task 09 and F0 remain in force within their recorded scopes. Use the [pre-proposal rules](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a9d988ed57628d359de188e86b59f4fad5bb2916/AGENTS.md) for conflicts. The [approved constitution](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/THEME_CONSTITUTION.md) and [spine](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/d0f25ab3d955b534f165bde355f9761cef4e1cdc/docs/NARRATIVE_SPINE.md) remain the content baseline. Neither a pinned candidate nor a merged proposal establishes adoption.

### Resolving partial decisions

For each adopted item record its exact wording, reviewed revision, date, effective conditions and the original clause it replaces. Keep the original text as history. At review time apply **only effective changes** to the record below, independently by subject. No change to a pending, expired or untouched item is implied. Earlier links to the charter and spine are historical references. Resolve the applicable versions through [AGENTS.md](../AGENTS.md#theme-constitution) and the approval history above.

| Scope | If adopted, replace only this obligation | Independent concerns |
| --- | --- | --- |
| P1 / P2 / P4 | Single main mode / camp as required gateway / destination for new features, respectively | Each can change alone. Keep the eras, their meaning and the separate Eternal decision. Check any conflict with the effective era table before changing content. |
| P5 / P6 / X1 | Retirement equivalence / legacy URL handling / legacy content review, respectively | The first concerns behavior, the second navigation, the third charter compliance. Keep owner authority, effective tests, safe recovery and separate cutover authorization. |
| T1 / T4 | Eligibility of original research / permission for bounded experiments within the assignment | Neither adopts an engine or permits deployment. T2 (runtime and tools) and T3 (interfaces and data) require their own scope. |
| D1–D7 / F0 | Only the recorded subdecision and affected contract | Preserve prior wins, unlocks, authentic history, observation evidence and atomic recovery. Check D1a with D6 and D5b with C7b. |
| Charter and spine | The final paired text approved by the owner under §10 | Approving a product choice cannot amend the charter. A charter amendment does not silently revoke a separate product decision. |

Where old and new obligations conflict without a recorded resolution, describe the conflict and hold only the affected step. Do not revive expired assignments or treat policy acceptance as operational permission.

## Development-stage policy

The owner's 2026-12-19 [ai-rules-v2 assignment](prompts/ai-rules-v2.md) and accompanying rules prohibit autonomous technical innovation during current game development, subject to later owner revision. Follow [engineering selection](../AGENTS.md#工程选型). Ordinary implementation, necessary integration, adaptation and game-specific logic remain permitted. Original narrative, art, worldbuilding and gameplay within approved design remain welcome.

A failed search does not justify inventing a mechanism. Do not introduce unproven original techniques as adaptation, optimization, refactoring or rebuilding. Explain the case for innovation research separately and obtain explicit owner authorization before starting it. This record grants no implementation or migration authority.

### Development builds and saves

Effective 2026-12-19 until revised. The owner confirmed that all Emberwood versions to date, including GitHub Pages deployments, are development tests. The game has had no formal release. Tags, GitHub Releases and production-mode builds do not establish a support commitment.

Maintain only the latest effective version. Check current main and applicable changes before implementation and keep explicitly assigned review revisions pinned. Older playtest saves need no backward compatibility, migration or cross-build acceptance testing. Existing readers may still accept older inputs. That behavior alone creates no continuing obligation.

Protect current save/reload, recovery, deterministic replay and original receipt meanings within a world. Preserve prior wins and device unlocks under D1/D4. This decision grants no permission to erase or overwrite existing data. For incompatible changes, plan safe isolation or rejection, including on Pages. Observe [Constitution §§8 and 10](THEME_CONSTITUTION.md) for existing content and refer any conflict to the owner before implementation.

This narrows the [earlier D7 scope](#task-09) only for cross-build saves. See [F0-E](#f0-e-semantic-parents) for parent validation. New observation events, graph inferences, E0 acceptance and release remain separate decisions.

## Confirmed decisions

AI summary of explicit owner instructions dated 2026-12-17. Formal adoption of project rules remains pending. The table retains the original durations for traceability.

| Decision | Status | Source | Scope | Expiry |
| --- | --- | --- | --- | --- |
| Use GitHub as Emberwood's sole authoritative source of project facts. | Confirmed working preference | Tasks 02–05 and this revision | Consult source, docs, PRs and Actions first. Share the lead's pinned baseline across agents. Avoid searching old local projects or requesting files already on GitHub. Preserve authorized work in branches, PRs and handoffs. | Until revised |
| Keep C0-min as the sole writer of `AGENTS.md` during this pack. | Expired temporary assignment | C0-min writer instruction and [original log][c0-log] | C0-min only. [#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) integrated the fixes into the candidate. | When [#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) merges into main or the owner revises the assignment |
| Leave [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) untouched during C0-min. | Expired temporary hold | C0-min and this revision | Review #19 separately, read-only, after C0-min merges. | Hold ends at C0-min merge. Any write requires separate permission. |

Both temporary entries expired when [#65 merged into main](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) on 2026-12-18 at the Task 09 baseline below. #66 only integrated into the intermediate branch. #19 is closed without merge. Its status grants no write permission.

GitHub-first grants no permission to write remotely, merge, release or deploy.

### Survival as the single main game

Effective 2026-12-23 until revised by the owner. In the A–E assignment the owner was asked “是否确认冒险与 Forest Edge 并入生存，过去与未来从营地进入，Eternal 去留另议？” and replied “确认，按这段目标记录”. “探索” refers to Forest Edge.

Adventure and Forest Edge will join Survival. Keep all three eras, with the present camp as the starting point for visits to the past and future. Eternal remains undecided. Direct new gameplay to Survival and keep the existing entries functional through the transition. A region needs equivalent behavior and passing tests in Survival before its old code or coverage can be retired.

This decision sets product direction. It does not approve an implementation, renderer, entry removal, save change or constitutional amendment. The [constitution](THEME_CONSTITUTION.md#2-三时代的问题) and [narrative spine](NARRATIVE_SPINE.md#2-时间分层) retain their current authority pending separate owner approval. Escalate conflicts before changing content.

### Task 09

Effective 2026-12-18. Source — the owner's explicit Task 09 follow-up, “D1–D6 按建议采纳，D7 先审查兼容方案，暂不新增事件类型。” This is a transcription and summary, not a signature or implementation grant. See the [C1 audit](audits/CONSTITUTION_LEGACY_AUDIT.md) and [N0 findings](audits/N0_SOURCE_ALIGNMENT.md) at baseline `0d5ad4e0be7b0c632a5872ba8d22917b5c020d26`.

| ID | Decision and scope | Status and duration |
| --- | --- | --- |
| D1 | Retain the two designated seals. Align the star ring at the existing eastern beacon before relighting it as the ending's understanding step. Preserve prior wins. | Adopted design until revised. Not implemented at baseline. |
| D2 | Keep the Beacon Core as optional historical evidence. Do not require defeating the Keeper or obtaining the core for victory. | Adopted until revised. |
| D3 | Reinterpret all seven legacy animal encounters through ecological causes and echoes. Preserve combat and drops. | Adopted until revised. |
| D4 | Retain Gale and Corvus device-level unlock rules and all existing unlocks. | Adopted until revised. |
| D5 | Retain the legacy Forest Edge wolf pressure and keep deer form noncombat. | Adopted until revised. |
| D6 | Preserve the Ice Gorge seal as a historical item. It cannot replace either designated seal. | Adopted until revised. |
| D7 | Review compatibility first. No new observation event type is approved. Preserve historical evidence and v6 receipts. | [Updated save scope](#development-builds-and-saves). [F0-D follow-up](#f0-d-observations-and-parents) adopts the evidence distinction. No new signal approved. |

### F0-D observations and parents

Effective 2026-12-19 until revised. The owner replied “允许1，2” to the two recommendations following the parent replay fix in [draft #80](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/80). The scope of that confirmation is recorded below.

1. D7. Preserve original observations, settlements and v6 receipt meanings within the current world. Separate recorded actions, trip attribution, reconstructed world state and actual sightings. Reconstruct state only from the verified history through the relevant event sequence. Later repairs cannot upgrade earlier evidence. A matching observation command alone cannot establish proximity, deliberate inspection, visible flow or deer sightings. Leave unsupported facts unknown.
2. Semantic parents. F0-D called for candidate relationships by event family before deciding the formal rules. The [original proposal](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/8a7f0ab771b103a1d9239e131daab23ae5666ced/docs/F0_EVENT_BASELINE.md#parent-relationships-by-family) preceded the [F0-E decision](#f0-e-semantic-parents).

This follow-up authorizes neither a new event or save format nor changes to production validation or F1 implementation. The current-build support scope above still applies.

### F0-E semantic parents

Effective from the owner's confirmation on 2026-12-20 following the final review of [PR #81](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/81) at [`57738d997284ea64b9609ea588189b39c5d57642`](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/57738d997284ea64b9609ea588189b39c5d57642). The owner stated “确认采纳报告中的 A、B、C 三项裁决，自本次确认起生效，不追溯此前授权。” A and B apply until revised. C is limited to this candidate.

The [earlier entry](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/57738d997284ea64b9609ea588189b39c5d57642/docs/OWNER_DECISIONS.md#L58-L64) attributed approval to 2026-12-19. The original source for that attribution remains unverified. This concerns the timing and scope of prior authorization and does not establish any defect in A–C. The present confirmation has no retroactive effect.

- **A — Family rules.** Adopt the [parent table](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/57738d997284ea64b9609ea588189b39c5d57642/docs/F0_EVENT_BASELINE.md#parent-relationships-by-family). Discovery and observation may reference their respective current departures. Canal construction may reference the earlier sluice discovery. An observation with a parent and an `observe:` command must also match the departure transaction and day, valley and canal. The other nine families forbid a parent. An absent parent does not authenticate a sighting. D7 evidence limits remain in force.
- **B — Atomic rejection and data protection.** Apply the rules to first deliveries during command dispatch, journal restore and v6 reconstruction. Honor identical retries before checking the current trip. Reject the entire invalid batch. Preserve original data and any previously recoverable state. Do not sort, drop, clear, rewrite or overwrite invalid history. The [current-build policy](#development-builds-and-saves) still applies.
- **C — Review scope.** Include the candidate’s existing timeline validation, tests, fixtures, contract documentation and handoff in the scope for acceptance review. Event types, save format and quality gates remain unchanged. This decision does not sign off F0-min, approve a merge or authorize F1 implementation.

## Pending owner confirmation

- **Governance.** The owner requested three handoff levels on 2026-12-17. The [protocol](HANDOFF_PROTOCOL.md) and [agent rules](../AGENTS.md) were incorporated into main through #65 and later revised in [#75](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/75) and [#76](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/76). Formal adoption and any continuing grants require verifiable owner confirmation.
- **E0 acceptance.** The [engineering handoff](handoffs/e0-save-integrity.md) records no Android retest. No subsequent owner-submitted device result or E0 sign-off was verified. Status remains `evidence-missing`. The owner must confirm the required checks and personally submit the results.
- **CI evidence, 2026-12-17.** [Main CI and Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50149301405) succeeded for `766bf3b`. No scheduled E2E run was found for that SHA. [#65 Quality Gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50177030489) first failed on a Windows timeout. The [later #65 check](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50237308663) succeeded. Preserve both observations. CI cannot establish device acceptance or owner approval.
- **v5.1.0.** On 2026-12-17 the owner instructed the team to defer release pending Android testing and a new scheduled E2E run. This task grants no release permission. No separate owner-confirmed project-wide freeze or release approval was verified. The owner decides whether and when to release.

[c0-log]: https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a181b2a41d7663817810a4e9f1d1a9cfc3050a96/docs/OWNER_DECISIONS.md#L5

## Superseded or completed decisions

- **2026-12-17 — #66 integration completed.** The owner explicitly authorized moving #66 out of draft and merging it into `docs/c0-min`. The [original log revision][c0-log] is the merge commit that completed that one-time authorization. It does not cover #65 or future PRs.
