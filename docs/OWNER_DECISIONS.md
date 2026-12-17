# Owner decisions

## Confirmed decisions

AI summary of explicit owner instructions dated 2026-12-17. Formal adoption of project rules remains pending.

| Decision | Status | Source | Scope | Expiry |
| --- | --- | --- | --- | --- |
| Use GitHub as Emberwood's sole authoritative source of project facts. | Confirmed working preference | Tasks 02–05 and this revision | Consult source, docs, PRs and Actions first. Share the lead's pinned baseline across agents. Avoid searching old local projects or requesting files already on GitHub. Preserve authorized work in branches, PRs and handoffs. | Until revised |
| Keep C0-min as the sole writer of `AGENTS.md` during this pack. | Temporary assignment | C0-min writer instruction and [original log](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/a181b2a41d7663817810a4e9f1d1a9cfc3050a96/docs/OWNER_DECISIONS.md#L5) | C0-min only. [#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) integrated the fixes into the candidate. | When [#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) merges into main or the owner revises the assignment |
| Leave [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) untouched during C0-min. | Temporary hold | C0-min and this revision | Review #19 separately, read-only, after C0-min merges. | Hold ends at C0-min merge. Any write requires separate permission. |

GitHub-first grants no permission to write remotely, merge, release or deploy.

## Pending owner confirmation

- **Governance.** The owner requested three handoff levels on 2026-12-17. The [protocol](HANDOFF_PROTOCOL.md) and [agent rules](../AGENTS.md) implement them on the candidate. Formal adoption and any continuing grants require verifiable owner confirmation.
- **E0 acceptance.** The [engineering handoff](handoffs/e0-save-integrity.md) records no Android retest. No subsequent owner-submitted device result or E0 sign-off was verified. Status remains `evidence-missing`. The owner must confirm the required checks and personally submit the results.
- **CI evidence, 2026-12-17.** [Main CI and Pages](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50149301405) succeeded for `766bf3b`. No scheduled E2E run was found for that SHA. [#65 Quality Gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50177030489) first failed on a Windows timeout. See the linked run for the latest result. CI cannot establish device acceptance or owner approval.
- **v5.1.0.** On 2026-12-17 the owner instructed the team to defer release pending Android testing and a new scheduled E2E run. This task grants no release permission. No separate owner-confirmed project-wide freeze or release approval was verified. The owner decides whether and when to release.

## Superseded or completed decisions

- **2026-12-17 — #66 integration completed.** The owner explicitly authorized moving #66 out of draft and merging it into `docs/c0-min`. The [merge commit](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a181b2a41d7663817810a4e9f1d1a9cfc3050a96) completed that one-time authorization. It does not cover #65 or future PRs.
