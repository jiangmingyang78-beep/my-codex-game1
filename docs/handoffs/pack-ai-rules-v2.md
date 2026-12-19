# ai-rules-v2 · [Task](../prompts/ai-rules-v2.md)

2026-12-19 · work/ai-rules-v2 → main · documentation lead · independent reviewer pending.
Original reference = verified baseSha `e5db02744f5a5fecda8b96819fa7b9f56dd28533` (#77).
Inputs were the owner's task through the supplied §7 fragment and accompanying rules (共识2.txt). No additional permission inferred.

## Findings at baseline

- [#66](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/66) addressed authority and work ownership inside #65. [#65](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/65) merged on Dec 18, ending both temporary constraints. [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) closed unmerged. Its proposed import also exists on main.
- [#75](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/75) aligned dispatch and CI documentation. Its reported re-review concerned 875fbbc8. [#76](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/76) consolidated the entry points. Keep the PR template, README and CI checklist unchanged.
- #76 [Linux](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50455864344/job/155684161926) and [Windows](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50455864344/job/155684161826) used check.yml at merge 690fdf8a, not head 9ec36cd7. Budget against c70e2720 and plain dependency checks passed respectively. Attempt 1 per PR record. Browser matrix and PR health skipped. This is historical evidence only.
- [#77](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/77) extended content validation. Its [archived findings](https://github.com/jiangmingyang78-beep/my-codex-game1/blob/702b4cffa31f492f70c4c363233b5f0e9780f0a6/docs/reviews/f0-c-codex.md) and PR body concern a706bf94. The [follow-up](pack-f0-c.md) changed the candidate to d878889b. No review conclusion transferred.

## Application of external evidence

- [Codex discovery tests](https://github.com/openai/codex/blob/main/codex-rs/core/src/agents_md_tests.rs) vary root discovery. [Claude imports](https://code.claude.com/docs/en/memory) support the existing bridge. Confirm loading across tools.
- [Context-file evaluation](https://arxiv.org/abs/2602.11988) found added cost without consistent success gains in its sample. Link specialized procedures. No project speedup inferred.
- [ADR links](https://github.com/npryce/adr-tools) preserve supersession. [Incremental migration](https://martinfowler.com/bliki/StranglerFigApplication.html) offers a comparator, not a mandate to migrate.
- [PR events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) explain merge checkout. [Review invalidation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) illustrates changed diffs without assuming branch protection settings.
- [Indirect injection](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) informs the separation of requirements and authority.

## Changed files and lines

- `AGENTS.md` 62
- `docs/OWNER_DECISIONS.md` 50
- `docs/HANDOFF_PROTOCOL.md` 41
- `docs/prompts/README.md` 48
- `docs/prompts/ai-rules-v2.md` 11
- `docs/handoffs/pack-ai-rules-v2.md` 35

## Verification

- Linux, isolated documentation subset at baseSha plus these six files. Static path, link, command, diff, template and machine field checks and `node tools/check-constitution.mjs` passed. Unchanged v1.0 pin and CLAUDE.md import.
- Game, architecture, assets, saves, CI, thresholds, protected decisions, historical reports and both indexes untouched. No local game runs, device acceptance, owner approval, merge or deployment.
- See the draft for remote identity, checkout and automatic results. No manual CI. Cross-tool loading checked against sources only.
