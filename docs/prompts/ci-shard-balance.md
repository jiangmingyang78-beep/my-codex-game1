# Check browser sharding before a paired trial

Follow [AGENTS](../../AGENTS.md) and the [protocol](../HANDOFF_PROTOCOL.md).

- Objective and acceptance evidence: Compare native and balanced shards under the [experiment protocol](../ci-balancing.md#manual-comparison-and-rollback). Require equal test identities and measured job times for both arms. Keep native without demonstrated improvement.
- Allowed files and required inputs at baseSha: read the sources cited in the [report](../ci-shard-balance.md). Record the current evidence in that report, this prompt and the [pack](../handoffs/pack-ci-shard-balance.md).
- Role and grants: lead, local planning, task branch and draft. Manual dispatch and rollout require separate grants. No merge or deployment.
- Checks: verify source paths, links, evidence boundaries and diff whitespace.
- Deliverables and blockers: record unknowns and decisions in the report. Separate historical estimates from paired timings.
