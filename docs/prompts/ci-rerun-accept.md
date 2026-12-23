# CI rerun acceptance

Objective and acceptance evidence:
Reproduce [the failed gate](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/51309125809/job/158528094400). Accept a fully verified main push rerun with retained continue outputs. Withhold all IDs on invalid evidence.

Allowed files and required inputs at baseSha:
Use the [pack](../handoffs/pack-ci-rerun-accept.md) baseline and [Pages checklist](../ci-pages.md). Edit only the acceptance shell in .github/workflows/ci.yml, tests/ciPages.test.js and task records.

Role, explicit task grants, locked interfaces and exclusions:
Implementation contributor under [AGENTS](../../AGENTS.md). Preserve artifact checks, supersession and final tip checks. No dispatch, rerun, merge or deployment.

Specific checks and expected results:
Run node tests/run-unit-tests.mjs tests/ciPages.test.js with Bash and jq. Cover both probes, partial and full reruns, failed checks, missing IDs and foreign states.

Deliverables, external blockers and affected steps:
Return the tested diff and pack to the lead for draft integration. Track live runner validation separately.
