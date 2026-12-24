# Plan the remaining camp routes

Follow [AGENTS](../../AGENTS.md) and the [protocol](../HANDOFF_PROTOCOL.md). See the [pack](../handoffs/pack-region-rollout-plan.md) for baseSha and exact files.

- Objective and acceptance evidence: Map every migration row to an isolated work package or explicit hold. Include dependencies, sole writers, validation and rollback.
- Allowed files and required inputs at baseSha: Only the three documents in the pack. Read the [inventory](../SURVIVAL_MERGE.md), [decisions](../OWNER_DECISIONS.md), region data, adapters and existing tests. Verify J first.
- Role and grants: Lead on work/region-rollout-plan. Documentation, commit, push and draft only. No runtime, inventory, CI or save changes. No merge or deployment.
- Specific checks and expected results: Compare row sets, paths, links, gate metadata and dependencies. Require a clean scoped diff and an acyclic schedule.
- Deliverables and blockers: Deliver the [plan](../region-rollout-plan.md) and pack. Keep unapproved effects, flagged systems, Eternal and retirement decisions on hold.
