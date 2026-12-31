# Actions evidence and Pages candidates

## Reading a candidate run

When an approved design changes an implementation, trace the contracts below. These are current gates and examples of affected consumers. None independently determines the future mode count, framework, URL layout or art direction.

| When changing | Check both the retained risk and the current implementation |
| --- | --- |
| Entry count or URL | [Vite inputs](../src/frontend/vite.config.js), [launch routing](../src/frontend/src/adapters/launchIntent.ts), [font collection](../scripts/subset-font.mjs) and [production validation](../scripts/check-production-build.mjs) reference particular files. The production check requires three nonempty HTML outputs even before Playwright runs. Keep the test-hook and disabled-feature checks separate from entry names. |
| UI or player path | [Entry smoke](../playwright.gate.config.ts) selects [one spec](../tests/e2e/quality-gate.spec.ts) that checks a specific title and canvas. [Target lists](../playwright.config.ts), [unit discovery](../tests/run-unit-tests.mjs) and production shard discovery differ. Verify actual input, failure, saves and travel as applicable. |
| Engine, storage, package or path | Check [dependency rules](../.dependency-cruiser.cjs), [module checks](../scripts/production-modules.mjs), [workflow filters](../.github/workflows/ci.yml), [CI diagnostics](../tools/ci-check.sh) and the [timing classifier](../scripts/ci/timeline/workflow.mjs). A new directory or step name can silently drop coverage or measurements. |
| Flags and assets | Check both enabled and disabled paths, lazy chunks, data and resource discovery, and evidence for the production build. Old names and source markers describe the current implementation. A changed marker cannot be used to hide a shipping feature. |

Use the [inventory](SURVIVAL_MERGE.md) to identify authorized differences. If a gate encodes a superseded mechanism, propose its replacement with old and new evidence under the existing approval process. Until effective, report a failing check as a failure. No threshold, job, assertion or fixture is changed by this guidance.

Match the event, attempt, checkout log and command to [AGENTS.md](../AGENTS.md).
Check the candidate's [scripts](../package.json) and [workflow definitions](../.github/workflows).
`pnpm check:all` runs only typecheck, check, test and build.

| Entry | Coverage and limits |
| --- | --- |
| Quality Gate (`ci.yml`) | PR including drafts, merge group checks requested or reusable call. Verify runs even on a documentation PR. After a successful shared build, check optimization and SwiftShader entry/touch smoke (`pnpm test:gate`) independently of browser selection. See Pages freshness conditions below. |
| Shared verification (`check.yml`) | Linux checks SWC, types, check, data, hygiene, dependency budget against the selected base, Knip (Bash pipefail), golden tapes, units, build, production, bundle and desktop/mobile smoke. Windows checks SWC, types, plain `pnpm depcruise`, simulation, build, production and desktop smoke. Both jobs matter. Linux `pnpm depcruise:budget` checks errors and the warning ratchet via [its own script](../scripts/check-depcruise-budget.mjs). Track both commands separately. |
| Browser (`ci-e2e.yml`) | Run automatically for old-game source (`src/frontend/src/**`), frontend HTML (`src/frontend/**/*.html`) or e2e test (`tests/e2e/**`) changes. At 3,000+ files or with a missing migration output, require the matrix. Other PRs need both `full-e2e` and a non-negative browser filter. See the [selection table](ci-matrix.md#pr-浏览器选择). Native production uses six PR shards or twelve otherwise, plus separate visuals. Verify discovery, one worker, zero retries, every job and `visual-and-e2e`. PRs skip the development Adventure job. Other events require it, including LDtk and balance checks. Standalone schedules run separately. Manual balancing trials do not set the default. |
| Accept verified build | Check required job outcomes, artifact IDs, plan and browser verification or the expected PR skips. Failure or unexpected skips block acceptance. Check `verified` and `superseded` before claiming a usable build. |
| Game Health Check (`ci-pr.yml`) | On PRs health skips. Same-repo non-Dependabot PRs can run a dependency job with source-dependent steps. Non-main pushes use [deduplication rules](ci-push-dedup.md) and shared verification, manual dispatch calls verification. A green PR health badge alone proves no build. |
| Diagnostics | Manual `health-diagnostics.yml` calls [ci-check.sh](../tools/ci-check.sh) with `--fast` for production build, entry validation and startup. Full mode adds static, unit, LDtk, balance and development/production browser checks but omits dependency and hygiene gates. Neither covers the complete gate. |

For example, [PR #73 verification](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50298912053/job/155147642921) checked out a merge candidate distinct from the branch head. [Health](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50298912074) skipped the health job. Neither result transfers automatically to a later candidate.

## Adventure simulation evidence

Windows runs `node --expose-gc scripts/bench-sim.mjs --check --no-profile`.
The [runner](../scripts/bench-sim.mjs) calls [checkSimulationBudget](../scripts/lib/simulation-budget.mjs).
Read the temporary limit there. Tick P95 must be finite, positive and at or below the limit.
The [historical reference](../scripts/perf-baseline.json) supplies a valid reference value and matching
scenario, seed, warmup, tick count and coverage including digest. See [boundary tests](../tests/simulation-budget.test.js).

[An earlier Windows run](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/50127680257/job/154566516211)
measured 0.5186 ms against the former 0.4112 × 1.15 limit.
[#64](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/64) removed that machine-relative calculation.
Separately, [#68](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/68) disabled percentage alerts and blocking in
[optimization](../.github/workflows/opt-stack-gate.yml). Paired measurements, metric validity checks, artifacts and bundle checks remain.
Compare compatible runner, runtime and workload data for trends. Passing this simulation says nothing conclusive about full frame time or device acceptance.
Use existing measurements before considering more runs. The Windows pairing experiment in #63 is outside this gate.

## Original dependency graph and locks

```mermaid
flowchart TD
  C[configure] --> T
  C --> V
  subgraph quality
    T[changes] --> P[browser-plan]
    T --> B
    P --> B[browser]
    V[verify] --> B
    V --> O[optimization]
    V --> S[smoke]
    B --> A[Accept verified build]
    O --> A
    S --> A
    T --> A
    V --> A
    P --> A
  end
  A --> R[release]
  R --> D[deploy]
  A --> D
```

The whole main workflow holds the `pages` group with `cancel-in-progress: false`, including validation and approval.
The quality group uses the PR number or run ID. Only PR runs cancel in progress.
A later push can change the ref while an older run holds the lock. The inner group cannot interrupt that run.
Pending runs can be replaced and scheduling order is not a freshness signal.

## Decisions

Only the first attempt of a Pages main push enables `check-pages-tip` (boolean, default false).
The first read runs alongside `changes`, before verification and shard discovery.
The second waits for both platforms and the browser plan, before optimization, smoke and browser jobs.
Both read the live main ref. A failed request, timeout, malformed SHA or zero SHA continues validation.
Only a successful read of a different valid commit can stop work.

| Input or timing | Required outcome |
| --- | --- |
| Single current push | Both probes continue. All checks must pass. Package and deploy only on two further matching reads. |
| A starts, B and C arrive | A stops at its next checkpoint. A pending B might never start. C must pass every gate. |
| Old candidate runs after a newer push | The first different tip skips verify, discovery and downstream checks. |
| Main changes while verify runs | Wait for verify and discovery to pass. Skip the remaining jobs. |
| Main changes during the matrix | Finish the matrix. The release check withholds packaging and benchmark history. |
| Main changes while waiting for approval | The site may already be packaged and passing push benchmarks recorded. The deploy check refuses publication. |
| Failed check before a different tip, missing output or unexpected skip | Fail acceptance. Never convert failures to supersession. |
| Tip unavailable at release or after approval | Fail closed. No deployment. |
| Invalid artifact | Reject invalid IDs. Require the packaged ID, name, run ownership and unexpired status after approval. |
| Input omitted, dispatch, rerun, PR, merge group or schedule | No shortcut. A partial rerun can reuse successful continue results. Only a PR with an explicit negative browser selection skips both browser jobs. Standalone browser schedules stay separate. |

`Accept verified build` emits only `superseded=true` for the two explicit stop states.
A build already uploaded by verify stays internal. No dist or benchmark IDs leave quality on this path.
Release and deploy require successful dependencies, `verified=true` and `superseded=false`.
The release job downloads the tested build by ID. The final ref read follows environment approval.
The ref reads are point-in-time checks. A push after the final read can still race the deployment.

The comparison remains the push's `github.event.before`, with `HEAD^1` if absent or zero, including manual dispatch.
If A deployed and B did not, a push from B to C compares C with B on the same runner.
The last deployed version A may differ from that baseline. Historical benchmark publication remains in release for eligible pushes.

## Offline replay

Run `node tests/run-unit-tests.mjs tests/ciPages.test.js` with Bash and jq.
The tests run the workflow shell bodies against stubbed API responses and check the YAML wiring.
No live push, approval, or deployment is involved.

The [fixture](../tests/fixtures/ci-pages/history.json) uses Actions job and step timestamps in UTC.
The first-parent successor's commit time approximates when main changed. Later successors also count as different.
Use configure completion and the slower verify completion as probe times. The earlier workflows did discovery later.
The original outcomes are observed. The new checkpoint outcomes and gross savings are estimates.

| Pages run | Configure / verify complete | First successor | Historical result | Replay and avoidable runner time |
| --- | --- | --- | --- | --- |
| [#39](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49391005124) · Dec 14 | 20:57:40 / 21:00:36 | 20:57:45 | Packaging and deploy skipped | Stop before matrix, up to 10,453 s in the counted jobs |
| [#43](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49489374854) · Dec 15 | 07:35:50 / 07:40:08 | 08:00:32 | Packaging and deploy skipped | Matrix started at 07:41:15. Stop at release, 0 s |
| [#46](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/49493357217) · Dec 15 | 08:03:33 / 08:06:52 | None during run | Deployed | All gates and both release checks pass, 0 s |

For #39 sum 10,155 s across twelve production shards and the visual shard plus 298 s across Adventure,
browser aggregation, optimization and smoke. This excludes discovery, verify, packaging, queue time and new probe costs.
Parallel job seconds differ from elapsed time. Verify completion to the end of #39 spanned 20 min 23 s.
An early probe delayed by five seconds could catch it even sooner. Unavailable probes could save zero.
There is no preemption between reads, including after the second probe while jobs queue or execute.

## Rollback and future work

Remove the caller's `check-pages-tip` line to restore full validation. Revert both workflows together for a full rollback.
Keep the caller and output contract in sync.

A future design could isolate cancellable validation from a serial publisher. It would need to handle out-of-order
completion, retries of old runs and manual reruns, bind artifacts to a trusted source workflow, run, attempt and SHA,
reject expired or replaced artifacts, prevent duplicate publication and retain both live ref checks and approval.
Cancellation must leave the publisher and benchmark history consistent. This split is outside the current change.
