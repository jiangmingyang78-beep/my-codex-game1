# C0-min · Theme Constitution checks and handoff rules

2026-12-17 · One-time branch exception `docs/c0-min` · Reviewer pending (repository owner).
baseSha `766bf3b0d20d5dda64c1d89491a80d082e86e5f1` from `git fetch origin main`. The owner designated C0-min as the sole writer of `AGENTS.md`.
The constitution remains at v1.0. Its UTF-8 SHA-256 after CRLF normalization matches the owner-supplied digest and the new entry in `AGENTS.md`.
Locked interfaces include save keys, receipt semantics, existing assertions and thresholds. No gameplay, tests, workflows, approval fields, milestone brief or AI handoff changed.

## Files, final line counts and diff statistics

- `AGENTS.md` (61), `docs/HANDOFF_PROTOCOL.md` (22), `.github/PULL_REQUEST_TEMPLATE.md` (61), `DESIGN.md` (76).
- `tools/check-constitution.mjs` (46), `scripts/check-hygiene.mjs` (164, one import), `docs/handoffs/pack-c0-min.md` (59).
- Added `docs/OWNER_DECISIONS.md` (8, pending personal confirmation) and `docs/prompts/README.md` (9). Added repository-first rules and standing permissions to `AGENTS.md`.

## Local verification · Node 24.24.0 and pnpm 10.26.1

- `node tools/check-constitution.mjs` exited 0 on rerun. In a temporary copy, changing one title character returned 1 and restoring it returned 0. CRLF returned 0. Changing only the recorded version returned 1.
- `pnpm check:hygiene` exited 0 on rerun (995 files, 0 oversized, 0 escape hatches, 8 empty catches within the existing limit). The single-character change also failed hygiene with exit 1 in isolation.
- Both commands printed `[constitution] OK v1.0 SHA-256 77e9f1730ed87c1b69d5fb635384523e4ccad922f48c7cbd7aa9a56412d27ac3`.
- `[check:hygiene] OK: 995 files scanned | 0 oversized (>300L) | 0 escape hatches | 8 empty catches (within ratchet)`
- `pnpm validate:data` exited 0 (29 game tables, survival balance, 27 semantic and 138 other auxiliary JSON files). `pnpm check` exited 0 (1,193 files, no fixes).
- `pnpm typecheck` and `pnpm depcruise` exited 0 (37 known violations ignored by existing configuration). `pnpm test` passed 1,268/1,268 and `pnpm build` exited 0.
- `git diff --check` passed. `git diff --stat HEAD` covered nine files. Changed lines by path: AGENTS.md 32, DESIGN.md 2, .github/PULL_REQUEST_TEMPLATE.md 35, docs/HANDOFF_PROTOCOL.md 18, docs/OWNER_DECISIONS.md 8, docs/prompts/README.md 9, docs/handoffs/pack-c0-min.md 59, scripts/check-hygiene.mjs 1, tools/check-constitution.mjs 46.
- Hosted CI, manual play, and semantic C1–C9 compliance remain unverified. The script only checks version and digest consistency.

## Open PRs at review time

Y indicates a changed file. A = `AGENTS.md`, D = `DESIGN.md`, T = `.github/PULL_REQUEST_TEMPLATE.md`, H = `docs/HANDOFF_PROTOCOL.md`. The title of #55 is translated from Chinese. Each link opens the original PR.

| PR | Title | Branch | A | D | T | H |
| --- | --- | --- | --- | --- | --- | --- |
| [#63](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/63) | ci: evaluate paired Windows simulation timings without changing the release gate | `ci/windows-perf-gate-stability` | N | N | N | N |
| [#60](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/60) | ci: evaluate six-way balanced Playwright sharding on an opt-in branch | `ci/balanced-sharding-speedup` | N | N | N | N |
| [#57](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/57) | Stabilize Forest Edge frame sampling and two-tab preference tests | `ci/fix-main-red` | N | N | N | N |
| [#56](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/56) | test: Restore E0 C1/C2 and stabilize Pages shards 2 and 8 | `test/e0-assertions-pages` | N | N | N | N |
| [#55](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/55) | docs: E0 main deployment and fc435eab content verification (do not merge before owner sign-off) | `docs/e0-evidence` | N | N | N | N |
| [#30](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/30) | Bump the development-dependencies group across 1 directory with 11 updates | `dependabot/npm_and_yarn/development-dependencies-fee00f8854` | N | N | N | N |
| [#19](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/19) | docs: update AGENTS.md and add Claude guidance | `docs/add-agents-md` | Y | N | N | N |
| [#14](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/14) | chore(deps-dev): bump tailwindcss from 3.4.19 to 4.3.5 | `dependabot/npm_and_yarn/tailwindcss-4.3.5` | N | N | N | N |
| [#13](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/13) | chore(deps): bump lucide-react from 0.511.0 to 1.88.0 | `dependabot/npm_and_yarn/lucide-react-1.86.0` | N | N | N | N |
| [#11](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/11) | build(deps): bump the production-dependencies group across 1 directory with 2 updates | `dependabot/npm_and_yarn/production-dependencies-54c26d8e69` | N | N | N | N |
| [#4](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/4) | test: stabilize Adventure boss and hotbar checks | `opt/fix-adventure-timeouts` | N | N | N | N |
| [#3](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/3) | test: stabilize browser smoke checks | `opt/fix-smoke-regressions` | N | N | N | N |
| [#2](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/2) | ci: add optimization branch checks | `opt/setup-ci` | N | N | N | N |

PR #19 head `5bceb64842f614704b2989629af49cad97c8c59a` is 1 commit ahead and 69 behind main at baseSha. Its complete three-dot diff modifies `AGENTS.md` and adds `CLAUDE.md`. Reviewed without changes. Leave the PR unchanged.

## Possible dictation fragments retained in DESIGN.md

- L58, Buttons, between `.pixel-btn` and `.pixel-btn-ghost` — “And I'm not sure if you're gonna be able to do that, remember?”
- L60, Badges, after the satisfied state `text-success` — “- Three-five. — —”
- L66, Decorative, between `animate-pixel-blink` and `animate-ember-rise` — `On "Push Any Key".16` (especially the trailing `.16`).

## Owner actions

- Add CODEOWNERS coverage for the constitution and its verification files. Configure main branch protection to require owner review and the existing checks that run hygiene. Decide separately whether to enable a merge queue.
- Personally confirm the approval record in a separate repository change. Suggested wording for the owner only follows.
> I confirm the approval of Theme Constitution v1.0, including C1–C9, N-1 through N-4, and the legacy exception process.

If editing the constitution itself, follow section 10, update the version and section 12, refresh the recorded digest, and keep game changes separate.
