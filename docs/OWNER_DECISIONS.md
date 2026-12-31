# Owner decisions

Check each entry's source, authority, scope and end condition. Keep dated evidence when a decision expires or is superseded and link the successor. A proposal or pending confirmation carries no approval. Completion of an action creates no continuing grant.

## Design freedom review

**Effective 2026-12-25.** Following #164 the owner explicitly approved the [v1.2 constitution](THEME_CONSTITUTION.md) and [v1.2 spine](NARRATIVE_SPINE.md) together and directed replacement of the former rules. The outcome column of the [73 decisions](proposals/design-freedom/decisions.md) governs within each recorded scope. This supersedes the v1.0 content baseline and the unadopted v1.1 candidate. [Previous rules and sources](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/17db481461a9919bfc9a8f881614146fe61ad7b9/docs/OWNER_DECISIONS.md) remain historical evidence.

- T1: AI may independently research and validate original technology only after searching open-source games and establishing that available implementations do not directly meet the requirement. Preserve the search evidence and compare results. No automatic production adoption.
- D1a: lift the permanent two-seal requirement. Protect existing seal progress and wins. D6 governs the current two-seal design.
- D3b: the proposed relaxation was rejected. The Past is fully combat-based, drawing on dungeon crawlers and roguelikes. Retain combat and drops for all seven encounters. Ecological causes may enrich combat. D3a and C7 still apply.
- C6: allow real ecological risks, death and species extinction. Respawn and regeneration may restore a species. Keep degradation understandable and recoverable without direct punishment.

Tidal 2.4 directly replaces exploration (Forest Edge). The owner subsequently authorized retirement of superseded independent expedition mechanics and their dedicated scenarios in [the replacement inventory](TIDAL.md). Protect saved data, camp round trips and real observations. No other destination or shared protection is retired.

### Resolving partial decisions

Apply each outcome to its stated scope. A retained mechanism keeps its applicable checks. Confirm replacements and retirements against the [inventory](SURVIVAL_MERGE.md). No expired assignments, access grants, implementation or release approvals are implied. F0, D7, save protection and pending owner questions remain in scope.

## Three-era rebuild

**Effective 2026-12-30.** An agent proposed the rebuild and asked three questions, quoted in full.

> 1. **旧模式是否退役？** 建议 M5 时退役 Adventure、Survival 和 Tidal 界面，把 Eternal 并入“过去”。现有裁决写明 Eternal 去留待议，所以需要你明确同意。
> 2. **`next/` 是否使用精简规则？** 建议保留宪章、许可证、测试和独立审查，不沿用旧的交接流程和旧代码门禁，否则便宜模型会把大量精力花在流程上。
> 3. **“现在”用斜俯视体素是否合你意？** 若更想要第一人称，要在 M2 前决定，镜头、建造和美术都会随之改变。

The owner replied “1明确同意，2明确同意，3用斜补充体素”.

Recorded as follows. The owner confirmed this wording is accurate on 2026-12-30.

1. Adventure, Survival and the Tidal interface retire at milestone M5 of the [rebuild roadmap](../next/ROADMAP.md). Eternal folds into the Past.
2. `next/` uses shorter rules. The constitution, licences, tests and independent review still apply. The old handoff process and legacy code gates do not apply there. The owner agreed to this principle before [the rule text](../next/AGENTS.md) was written.
3. The Present uses bright voxels seen from an oblique camera above. “斜补充体素” is read as the proposed oblique voxel view.

The agent added these safeguards, which were not part of the questions. Until M5 current entries, saves and loadouts stay protected, and each removal is a separate PR. Nothing here authorizes merging, releasing, deploying or deleting saves.

**Chronicle retention (owner, 2026-12-30).** “M4 之前不保留，M4 后改保留，现在还是开发阶段” — before M4 the chronicle is not retained and may break between milestones, with no migration or compatibility promise. From M4 onward it is retained: the format is frozen or migrated, and an incompatible save is rejected, never overwritten.

### Tidal animal models

**2026-12-30.** Asked separately “Tidal 里的动物模型是哪里来的？”, the owner answered “Tidal 里的动物模型是自己做的”. The rebuild may reuse them and credits the owner.

## Development-stage policy

T1–T4 replace the 2026-12-19 innovation ban. Follow [engineering selection](GOVERNANCE.md#工程选型). Search open-source games, examine their code and document why direct capabilities fall short before autonomous original research. Reversible experiments within scope require comparison and failure analysis. A failed search is insufficient. Major implementation and integration require their own authorization.

### Development builds and saves

Effective 2026-12-19 until revised. The owner confirmed that all Emberwood versions to date, including GitHub Pages deployments, are development tests. The game has had no formal release. Tags, GitHub Releases and production-mode builds do not establish a support commitment.

Maintain only the latest effective version. Check current main and applicable changes before implementation and keep explicitly assigned review revisions pinned. Older playtest saves need no backward compatibility, migration or cross-build acceptance testing. Existing readers may still accept older inputs. That behavior alone creates no continuing obligation.

Protect current save/reload, recovery, deterministic replay and original receipt meanings within a world. Preserve prior wins and device unlocks under D1/D4. This decision grants no permission to erase or overwrite existing data. For incompatible changes, plan safe isolation or rejection, including on Pages. Observe [Constitution §§8 and 10](THEME_CONSTITUTION.md) for existing content and refer any conflict to the owner before implementation.

This narrows the [earlier D7 scope](#task-09) only for cross-build saves. See [F0-E](#f0-e-semantic-parents) for parent validation. New observation events, graph inferences, E0 acceptance and release remain separate decisions.

## Confirmed decisions

AI summary of explicit owner instructions dated 2026-12-17. The original GitHub-first preference retains the scope below. The table retains the original durations for traceability.

| Decision | Status | Source | Scope | Expiry |
| --- | --- | --- | --- | --- |
| Use GitHub as Emberwood's sole authoritative source of project facts. | Confirmed working preference | Tasks 02–05 and this revision | Consult source, docs, PRs and Actions first. Share the lead's pinned baseline across agents. Avoid searching old local projects or requesting files already on GitHub. Preserve authorized work in branches, PRs and handoffs. | Until revised |
| Keep C0-min as the sole writer of `AGENTS.md` during this pack. | Expired temporary assignment | C0-min writer instruction and [original log][c0-log] | C0-min only. [#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) integrated the fixes into the candidate. | When [#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) merges into main or the owner revises the assignment |
| Leave [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) untouched during C0-min. | Expired temporary hold | C0-min and this revision | Review #19 separately, read-only, after C0-min merges. | Hold ends at C0-min merge. Any write requires separate permission. |

Both temporary entries expired when [#65 merged into main](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) on 2026-12-18 at the Task 09 baseline below. #66 only integrated into the intermediate branch. #19 is closed without merge. Its status grants no write permission.

GitHub-first grants no permission to write remotely, merge, release or deploy.

### Modes and travel

The 2026-12-23 direction was revised on 2026-12-25 (P1–P6). Survival remains the current main experience. Independent, parallel or merged modes, alternative travel and new gameplay in any suitable runtime are allowed. Preserve the three eras. Eternal follows the [three-era rebuild](#three-era-rebuild) decision. Protect current entries and loadouts pending authorized changes. Validate retained behavior for parity, changed behavior against its new goal and retirement against remaining dependencies. Preserve or safely route links with consumers.

### Task 09

Effective 2026-12-25. These outcomes update the original 2026-12-18 Task 09 decisions. See the linked decision table above for historical sources and subdecisions.

| ID | Decision and scope | Status and duration |
| --- | --- | --- |
| D1 | Preserve the observatory history and understanding or restoration. Seals, alignment, location and sequence may change. Protect earned progress and wins. | D1a–c |
| D2 | Keep the Beacon Core as optional historical evidence. Do not require defeating the Keeper or obtaining the core for victory. | Adopted until revised. |
| D3 | The Past is pure dungeon and roguelike combat. Keep combat and drops for all seven legacy encounters with observable ecological causes. | D3a–b |
| D4 | Gale and Corvus unlock conditions and storage may evolve. Preserve earned unlocks and valid progress. | D4a–c |
| D5 | Legacy wolf pressure is optional. Deer form remains noncombat. Other forms follow C7 by design. | D5a–b |
| D6 | While the two-seal system is used, preserve the Ice Gorge seal as a historical item. It cannot replace either designated seal. | Adopted until revised. |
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
