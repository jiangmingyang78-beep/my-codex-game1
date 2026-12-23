# CI rerun acceptance

[Task](../prompts/ci-rerun-accept.md) · baseSha 516a37d10a7b34f03fe3f8ea846ca90ce6f13ca0
Incident SHA fe2cef0374533607a4a96e044ef020f957946846. The browser selection subsequently changed for PRs. The acceptance shell, Pages caller and original test were unchanged.

[Attempt 2](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51309125809/attempts/2) combined verified-game-1 (17653730022) and bench-results-2 (17652563363). This shows reuse across attempts. The UI action used is unknown.
[Acceptance job](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51309125809/job/158528094400) received skipped:continue / skipped: with complete successful checks. Its first rerun probe assertion rejected the retained output. Release and deploy skipped.
[GitHub reruns](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs) preserve the SHA and ref. The observed output combination is incident evidence, not a documented guarantee.

- .github/workflows/ci.yml (269) accepts only skipped with empty or continue, or successful continue on disabled-probe main push reruns. Keep all verification, artifact, packaging and final tip requirements.
- tests/ciPages.test.js (233) exercises the real shell with stubbed APIs. All nine probe combinations and invalid evidence covered.
- docs/prompts/ci-rerun-accept.md (16), docs/handoffs/pack-ci-rerun-accept.md (16).

Windows Node 22.23.5, Git Bash and jq, uncommitted changes over baseSha. The new test failed before the fix. Afterward node tests/run-unit-tests.mjs tests/ciPages.test.js passed 14/14 including five nested-content cases. git diff --check passed.
Independent reviewer pending. Full integration checks and live rerun validation outstanding. No deployment.
- docs/AI_HANDOFF.md (28), appended task link.
