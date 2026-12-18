# Owner decisions

## Confirmed decisions

AI summary of explicit owner instructions dated 2026-12-17. Formal adoption of project rules remains pending.

| Decision | Status | Source | Scope | Expiry |
| --- | --- | --- | --- | --- |
| Use GitHub as Emberwood's sole authoritative source of project facts. | Confirmed working preference | Tasks 02–05 and this revision | Consult source, docs, PRs and Actions first. Share the lead's pinned baseline across agents. Avoid searching old local projects or requesting files already on GitHub. Preserve authorized work in branches, PRs and handoffs. | Until revised |
| Keep C0-min as the sole writer of `AGENTS.md` during this pack. | Temporary assignment | C0-min writer instruction and [original log](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a181b2a41d7663817810a4e9f1d1a9cfc3050a96/docs/OWNER_DECISIONS.md#L5) | C0-min only. [#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) integrated the fixes into the candidate. | When [#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) merges into main or the owner revises the assignment |
| Leave [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) untouched during C0-min. | Temporary hold | C0-min and this revision | Review #19 separately, read-only, after C0-min merges. | Hold ends at C0-min merge. Any write requires separate permission. |

GitHub-first grants no permission to write remotely, merge, release or deploy.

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
| D7 | Review compatibility first. No new observation event type is approved. Preserve historical evidence and v6 receipts. | Hold until compatibility review and a further owner decision. |

## Pending owner confirmation

- **Governance.** The owner requested three handoff levels on 2026-12-17. The [protocol](HANDOFF_PROTOCOL.md) and [agent rules](../AGENTS.md) implement them on the candidate. Formal adoption and any continuing grants require verifiable owner confirmation.
- **E0 acceptance.** The [engineering handoff](handoffs/e0-save-integrity.md) records no Android retest. No subsequent owner-submitted device result or E0 sign-off was verified. Status remains `evidence-missing`. The owner must confirm the required checks and personally submit the results.
- **CI evidence, 2026-12-17.** [Main CI and Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50149301405) succeeded for `766bf3b`. No scheduled E2E run was found for that SHA. [#65 Quality Gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50177030489) first failed on a Windows timeout. See the linked run for the latest result. CI cannot establish device acceptance or owner approval.
- **v5.1.0.** On 2026-12-17 the owner instructed the team to defer release pending Android testing and a new scheduled E2E run. This task grants no release permission. No separate owner-confirmed project-wide freeze or release approval was verified. The owner decides whether and when to release.

## Superseded or completed decisions

- **2026-12-17 — #66 integration completed.** The owner explicitly authorized moving #66 out of draft and merging it into `docs/c0-min`. The [merge commit](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a181b2a41d7663817810a4e9f1d1a9cfc3050a96) completed that one-time authorization. It does not cover #65 or future PRs.
