# Pin the camp trace graph title

Follow [AGENTS](../../AGENTS.md) and the [handoff protocol](../HANDOFF_PROTOCOL.md).
See the [pack](../handoffs/pack-world-v6-trace-heading.md) for baseSha and results.

- Objective and acceptance evidence: reproduce the ambiguous inside click and verify that the exact title keeps the panel open before a backdrop click closes it.
- Allowed files and required inputs at baseSha: inspect traceGraphPanel.ts, traceDetails.ts and playwright.config.ts. Edit only tests/e2e/world-v6.dev.spec.ts, its campTraceGraph.ts helper, these task records and the shared index by the lead.
- Role and grants: lead may commit, push and open a draft. Preserve test identities, strictness, saves, feature flags, runtime and workflows. No merge or deployment.
- Checks: run the development world-v6 file in Chromium with one worker and zero retries. Inspect the related timeline suite separately for issues.
- Deliverables and gaps: record the exact browser selection, coverage and any further failures in the pack.
