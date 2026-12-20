# Windows headless smoke
Owner task on `fix/windows-headless-smoke` · [Failures](#failures)
baseSha `a563bf201360eb9f5a5af7fa20a9fe634428ea63` (main). Independent review pending.

## Scope
Diagnose both Windows smoke failures, preserve coverage and submit a draft PR.
Only the keyboard smoke fixture sleeps Phaser during React import on the active title screen.
Wake in finally so the scene consumes Continue. Keep real saves, UI interactions, 60 s and all assertions.
No game, workflow, dependency, production hook or handoff index changes. Vite stays at 8.3.8.

## Failures
- [381ce1a](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50665990372/job/156342663198) timed out at the restored ink HUD.
- [a563bf2](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50667617832/job/156344508735) timed out at the restored canvas.
Both attempt 1 traces show the import and Continue path exhausting the test budget before KeyC.

## Changed paths
- `tests/e2e/adventure-save-fixture.ts` (121 lines)
- `docs/handoffs/pack-windows-headless-smoke.md` (25 lines)

## Local evidence
Windows, Node 22.23.5, pnpm 10.26.1, frozen install, baseSha plus fixture edit before commit.
Passed pnpm typecheck, check, validate:data, check:hygiene, depcruise, build and test:smoke (8/8, ink 10.4 s).
Passed pnpm test (1383/1383), check:production, check:bundle and the production ink spec without retries.
Baseline smoke also passed locally. Hosted Windows variance remains to be checked in automatic CI.
Linux, dependency budget and other automatic gates pending at handoff. No merge or deployment.
