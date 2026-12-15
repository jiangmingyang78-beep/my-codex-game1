# Pages candidates on main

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
