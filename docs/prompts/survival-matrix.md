# ci: select the browser matrix automatically for Survival migration paths

Follow [the repository rules](../../AGENTS.md) at baseSha in the [handoff](../handoffs/pack-survival-matrix.md).

Run the full PR browser matrix on Survival, adapters, timeline and HTML changes without a label. Default to running when the file list may be incomplete.

Limit the lead’s edits to `.github/workflows/ci.yml`, `docs/ci-matrix.md`, `docs/ci-pages.md`, this task and its handoff.
The owner authorized an isolated branch, commit, push and draft PR only. Leave integration and approval to the owner.
Preserve the existing full-e2e opt-in for other browser paths, non-PR jobs, Windows, smoke, performance, size budgets and final acceptance.

Parsed both YAML layers, checked Bash syntax and modeled 11 path/label cases with Node path.matchesGlob. This does not execute paths-filter. Inspect changes and acceptance on Actions.

This workflow-only candidate should skip the unlabeled PR matrix. Verify a positive match on the first affected PR. CI configuration and reference docs only, no game edits.
