# Branch push health checks

**Leave deduplication off.** In 16 historical branch pushes, no corresponding PR quality gate had succeeded in time. The current builds also embed different commit IDs. The detector observes only by default. Its extra Ubuntu job adds queue, checkout and API time.

## Event behavior

| Event | Before | Observe (default) | `CI_PUSH_DEDUP=enabled` |
| --- | --- | --- | --- |
| Non-main branch push with complete equivalent evidence | Health | Detect, health | Detect, skip health |
| Other non-main branch push, including no PR, fork mismatch, draft, conflict, missing data or Dependabot | Health | Detect, health | Detect, health |
| Detection failed, skipped, timed out or missing output on branch push | Health | Health | Health |
| Manual dispatch | Health | Health | Health |
| Same-repo PR from a non-Dependabot actor | Dependency job | Same | Same |
| Fork or Dependabot PR | No dependency job | Same | Same |
| Tag or main push | No trigger | Same | Same |
| Workflow cancelled | Stop | Stop | Stop |

Health calls `check.yml` on Linux and Windows. The dependency job checks for frontend changes before commenting. PR validation belongs to `ci.yml`. Its triggers, merge queue, required checks, Pages and the cancellation groups are unchanged. A skipped detector on dispatch and a failed detector on push both bypass the implicit Actions `success()` guard through `!cancelled()`. No new write access is granted.

## What counts as equivalent

1. Read one open, non-draft, mergeable PR to main. Both repositories, the full head ref and the push SHA must match. The two budget ratchets compare against `before` on push and the PR base SHA on PR. Require equality. For an all-zero creation baseline, accept the existing default-branch fallback only when that branch is main and its tip still matches.
2. Require a single successful `pull_request` run of `.github/workflows/ci.yml` for the same repository, branch, head, PR number and base. The Actions head SHA identifies the branch. The reusable `check.yml` reference must point at the current simulated merge SHA and `refs/pull/<number>/merge`. Confirm both ordered merge parents and equal Git tree IDs. Never infer a merge SHA from the head SHA.
3. Read jobs for that run and attempt. Check unique Linux, Windows and **Accept verified build** jobs, runner labels, successful critical steps and matching head. Re-read the candidate lists, PR and both refs once. A ref can still move after that final read. The existing branch cancellation group limits that race.
4. Both platforms currently set `VITE_COMMIT_SHA` to `github.sha`. The diagnostics report embeds it in production JavaScript. Even equal source trees can yield different compressed bytes, so the push gzip check may catch a regression the PR cannot. **The current repository therefore keeps health even with the switch enabled.** The positive fixture models both platforms using the same head stamp. The guard accepts only that substitution in the reviewed `check.yml`, verified against the SHA-256 pinned in `scripts/ci/push-dedup/decide.mjs` after normalizing line endings and restoring the two original stamps. Workflow drift requires a new review. This change does not modify either build.

The detector makes read-only GET requests with one 10-second API deadline and no polling. Any pagination, inconsistent totals, missing association, ambiguous candidates, partial rerun, authorization failure or uncertainty retains health. The step summary reports the decision as `would_skip`, its reason, SHA evidence and a per-push hit fraction. Sum the numerators over observed branch pushes for the aggregate rate. Treat missing summaries as unknown and count them separately. A hit estimates gross runner minutes from the sum of the PR Linux and Windows verification durations. This excludes detector cost, platform billing multipliers and rounding.

## Historical estimate

GitHub Actions REST snapshot, 2026-12-14 17:26:08 through 2026-12-15 07:13:53 UTC. Filter the repository runs by `ci-pr.yml` and `push`, then join to `ci.yml` and `pull_request` on exact head SHA and branch. All rows are attempt 1. Delay is PR creation time minus push creation time **for the workflow runs**. Finish gap uses the runs' final `updated_at` timestamps in the same order. Positive numbers mean the PR run was later.

| Head | Push run | PR gate | Delay (s) | Finish gap (s) or result |
| --- | --- | --- | ---: | ---: |
| 4fa3746f | [49486112240](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49486112240) | [49486120876](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49486120876) | 4 | 2425 |
| 554be651 | [49485815788](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485815788) | [49485822227](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485822227) | 3 | 2206 |
| e361e921 | [49485127040](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485127040) | [49485136029](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49485136029) | 4 | 2051 |
| 7b9f077c | [49483873076](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49483873076) | [49483878880](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49483878880) | 2 | 1966 |
| cfd1911f | [49481356976](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49481356976) | [49481389793](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49481389793) | 14 | cancelled |
| 532eb6b6 | [49479226817](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49479226817) | [49479233894](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49479233894) | 3 | 2010 |
| 618810ab | [49477030394](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49477030394) | [49477061035](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49477061035) | 13 | cancelled |
| fa8d62f8 | [49473780468](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49473780468) | [49473803250](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49473803250) | 10 | 2284 |
| 0d673dd4 | [49473513948](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49473513948) | [49475646393](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49475646393) | 941 | 3110 |
| e06df654 | [49471838826](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49471838826) | [49471868308](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49471868308) | 14 | 2223 |
| ae192818 | [49394747309](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49394747309) | [49395028284](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49395028284) | 82 | 2177 |
| a97072a7 | [49381156531](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49381156531) | [49381807877](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49381807877) | 191 | 2302 |
| 28063c66 | [49380145734](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49380145734) | [49381776116](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49381776116) | 477 | 3011 |
| e2581926 | [49378847268](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49378847268) | — | — | unmatched |
| b186cd6f | [49362336142](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49362336142) | [49364829863](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49364829863) | 732 | 3870 |
| 49eef277 | [49347618365](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49347618365) | — | — | unmatched |

Estimated hits **0/16**, including **0/9** with both runs created within 15 seconds. Twelve gates succeeded 1,966–3,870 seconds after the corresponding health run finished, two were cancelled and two had no matching gate. The timing test alone rules out a hit at normal push startup. This is a retrospective estimate. The detector did not run then, and historical PR openness, push payloads and merge refs at decision time cannot be fully reconstructed.

**Unimplemented alternative.** Using the two unmatched heads as a proxy for branches without PR validation, switching those checks to manual and assuming no dispatch would save four jobs. The jobs API reports 216 Linux + 134 Windows seconds for `e2581926` and 205 + 318 for `49eef277`, or **14.55 gross runner minutes** in this sample. This proxy misses branches where a PR opened later and can include branches with a PR but no recorded gate. One matched push (`b186cd6f`) failed before its [PR](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/34) opened. On-demand verification would risk losing that early signal and leave some exact commits without automatic type, budget, production and platform smoke coverage. No trigger change is proposed for activation here.

## Verification and rollback

Run `pnpm test tests/ciPushDedup*.test.js` and `actionlint .github/workflows/ci-pr.yml`. The fixed positive case uses separate merge and head commits with identical trees, baselines and build inputs. It estimates six runner minutes. The workflow tests exercise actual job conditions with synthetic events, including failed detection and explicit cancellation. They do not execute GitHub's scheduler.

No variable is needed. Only a reviewed opt-in via the Actions variable `CI_PUSH_DEDUP=enabled` permits a verified skip. Remove it or set it to `disabled` to return to observation. Revert this PR to remove the detector and its overhead.
