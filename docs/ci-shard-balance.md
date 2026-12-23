# Browser shard trial status

Stacked on [B #138](https://github.com/jiangmingyang78-beep/my-codex-game1/pull/138) at 3e8934f17a9ffe531ee4c1151ad1ffef1541fc6e. Keep automatic PR and Pages plans native. No workflow, weights or selection change.

## Discovery

Windows, Node 22.23.5, pnpm 10.26.1, Playwright 1.58.2. After a Windows allocation failure installing the H checkout, used the frozen install in the audit checkout at d6a86eb0cf87fbf5b462e55630ffcf408790b7fd. Compared scripts, tests/e2e, playwright.config.ts, pnpm-lock.yaml and the [browser workflow](../.github/workflows/ci-e2e.yml) against B. No differences. B changes verification of reruns and its own unit tests, outside browser discovery.

- `node tests/run-unit-tests.mjs tests/browserMatrix.test.js tests/ciBalancing.test.js` passed 15/15.
- `node scripts/ci/balancing/run-plan.mjs 6 paired` built candidate and control. The six candidate lists contained 99, 99, 98, 99, 98 and 99 files. All 592 paths were distinct. The planner imputed 24.32% of file weights. [Candidate verification](../scripts/ci/balancing/run-plan.mjs) checks per-file selections by spec/project fingerprint. [Matrix verification](../scripts/plan-browser-matrix.mjs) exhausts production IDs without overlap and checks visual separation for each plan.
- The command `node scripts/ci/balancing/run-plan.mjs 12 balanced` reported native fallback because no reviewed twelve-shard weights are available.

## Timing evidence and decision

The [experiment protocol](ci-balancing.md#manual-comparison-and-rollback) requires a separately authorized main dispatch. No workflow dispatched. The GitHub workflow_dispatch query at baseSha returned no runs. Repository-wide historical dispatch coverage remains unverified. The published holdouts estimate times from other revisions. They cannot provide paired measurements for this inventory.

| Count | Native elapsed | Candidate elapsed | Comparable pairs established here |
| --- | --- | --- | --- |
| 6 | unavailable | unavailable | 0 |
| 12 | unavailable | unavailable | 0 |

With owner authorization, run Full browser E2E on main with paired and 6. Verify both arms used one build, zero retries and the exact selected IDs before comparing maximum and sum of job elapsed times. Record start offsets separately. Follow the linked protocol for sample size, reductions, growth, failure review and rollout approval. Recheck current discovery and weight freshness before dispatch. A fallback is a native run only. Twelve needs its own eligible history and reviewed weights first.
