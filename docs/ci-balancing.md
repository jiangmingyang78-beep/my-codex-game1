# Browser shard experiment

## Run locally

With Node 22.12+ (22.x), pnpm 10.26.1 and the frozen install, run from the repository root.
Discovery needs neither a browser nor an Actions token.

```sh
node scripts/plan-browser-matrix.mjs 6
node scripts/plan-browser-matrix.mjs 12
node scripts/ci/balancing/run-plan.mjs 6 paired
node scripts/ci/balancing/run-plan.mjs 12 balanced
node scripts/ci/balancing/run-replay.mjs 6 --demo
node scripts/ci/balancing/run-replay.mjs 12 --demo
node tests/run-unit-tests.mjs tests/browserMatrix.test.js tests/ciBalancing.test.js
```

The demo uses synthetic file timings and start offsets, checks both real selections with
Playwright and cannot export weights. The planner uses only the checked-in weights for that
shard count. It explains any whole-run native fallback before tests start. Only six-shard
weights are available initially. Run one local planner at a time in a checkout.

## Replay v1 timing artifacts

Collect only successful, verified runs from this repository with the same Playwright version,
browser, runner class and image. Check each run's source workflow and locked version before
placing its unmodified #38 JSON reports in a cohort. V1 records OS, architecture and cores,
but omits the browser and image version. Hosted CPU models vary even within one matrix.
Keep six- and twelve-shard corpora separate. Use one subdirectory per run and attempt to
avoid overwrites. Include only timing JSON, never reports with traces or browser state.

For example, with local copies of the six-shard timing files under `.cache/history-6/<run>/`
and the twelve-shard files under `.cache/history-12/<run>/`, run offline as follows.

```sh
for n in 6 12; do
  printf '{"profile":"linux-x64-4/noble/chromium/1.58.2","parts":%s}\n' "$n" > ".cache/history-$n/cohort.json"
  node scripts/ci/balancing/run-replay.mjs "$n" ".cache/history-$n"
done
node scripts/ci/balancing/run-replay.mjs 6 .cache/history-6 .cache/weights-6.json
```

The last command also exports a proposed file. Review its provenance, source timestamps and
per-file medians before updating `scripts/ci/balancing/weights-6.json` by PR. Use the same
process with 12 and `weights-12.json` when sufficient history exists. Workflow jobs never
download external timing inputs. The six-shard static proposal uses PR timing measurements
from runs 49471868308, 49473803250, 49479233894, 49485136029, 49485822227 and
49486120876. Each SHA in the proposal is the reporter's tested merge SHA. The single
eligible twelve-shard main run 49493357217 cannot support a holdout or export.

Group by run ID, SHA and attempt. Identical copies count once. Reject conflicting shards,
mixed profiles, missing shards, retries, duplicate timing IDs, split files or unsuccessful
tests. Require the complete visual shard and production test counts per repository-relative
file from this checkout. Replay on the corresponding checkout if the inventory has changed.
Timing IDs never join to discovery IDs. Sum each file's test durations in a run, then take the
median over the latest 20 eligible runs at most. Require two complete samples in the prior
30 days. A missing, unreadable, incompatible, expired or insufficient weight set restores
the entire native plan. New files receive the median of known current files. Sort by
descending weight then ascending path. Choose the lightest shard, then fewest files, then
lowest index. Playwright retains in-file order and setup.

## Historical estimates

Each holdout trains only on runs that had finished before its first production shard started.
The first two six-shard runs overlap, so both use native fallback. Score both assignments
with the held-out file durations. The second scenario adds the observed start offset for each
shard number relative to the earliest production start. These are estimates in seconds.
They exclude runner setup and cannot predict changes in resource contention or file setup.
Gap is the slowest estimate minus the mean. Both plans have the same mean in each scenario.
All four holdouts have 0% missing file weights.

| Six-shard holdout | Prior | Starts | Native max | Balanced max | Mean | Native gap | Balanced gap |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 49479233894 | 2 | Together | 1787.35 | 1425.54 | 1402.54 | 384.81 | 22.99 |
| 49479233894 | 2 | Recorded offsets | 1796.74 | 1435.99 | 1408.77 | 387.97 | 27.23 |
| 49485136029 | 3 | Together | 1990.11 | 1597.55 | 1544.46 | 445.65 | 53.10 |
| 49485136029 | 3 | Recorded offsets | 1999.52 | 1597.55 | 1549.93 | 449.60 | 47.63 |
| 49485822227 | 3 | Together | 2000.79 | 1464.08 | 1403.93 | 596.87 | 60.15 |
| 49485822227 | 3 | Recorded offsets | 2060.92 | 1515.61 | 1431.24 | 629.69 | 84.37 |
| 49486120876 | 3 | Together | 1967.90 | 1444.44 | 1400.56 | 567.34 | 43.89 |
| 49486120876 | 3 | Recorded offsets | 2211.01 | 1924.91 | 1651.91 | 559.11 | 273.00 |

## Manual comparison and rollback

Only with separate authorization for a manual trial, select **Full browser E2E → Run workflow** on main. Choose **paired**
and **6** for a same-SHA, same-build, same-count trial. Choose **balanced** for a single
candidate or **native** for a native run. Defaults are native and 12. Non-main dispatches,
schedules and reusable calls stay native. A fallback produces one native matrix and no pair.

Both arms download the same build artifact ID. A single verified list artifact supplies all
candidate shards by ID. Discovery validates nonempty, disjoint, exact ID coverage for each
arm and the independent visual selection. Candidate jobs run whole-file lists without
`--shard`. The execution JSON must match the planned spec/project digest and contain one
passed, zero-retry result per selected test. Coverage errors fail the run. Control artifacts
use `control-playwright-*` and `control-timing-*` so the existing summary sees only the primary
arm. Save control timings separately for comparison. Both arms must pass final acceptance.
Visual snapshots and development Adventure run once.

For each complete pair compare the maximum and sum of production job elapsed seconds per
arm from Actions job start and finish timestamps. Keep delayed starts visible separately.
Do not mix attempts or discard unexplained failures. Require at least 10 comparable pairs
per count, a reduction of at least 10% in median maximum, at most 5% growth in median sum,
no coverage loss and no unexplained new failures. Twelve-shard evidence cannot authorize a
six-shard PR change. Any rollout requires a separate decision. Select **native** to roll back
for subsequent manual trials. Automatic PR and Pages plans stay native. The separate [#60 experiment](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/60) does not define main policy.
