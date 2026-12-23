# Grass Sea prototype

Follow [AGENTS.md](../../AGENTS.md) and the [handoff protocol](../HANDOFF_PROTOCOL.md).

Objective and acceptance evidence:
Demonstrate grass compression, recovery, a moving wake, height variation and two-sided
depth ordering around existing Forest Edge wildlife. Provide screenshots and frame intervals.

Allowed files and required inputs at baseSha:
Use dev-lab only for implementation. Read existing Forest Edge indexed art and reuse
the WebGL 2 feedback field. See the [pack](../handoffs/pack-grass-sea-prototype.md) for the pinned base.

Role, explicit task grants, locked interfaces and exclusions:
Implementation contributor. Keep production routes, saves, CI and rendering unchanged.
No gunboat or game integration. The lead handles shared indexing and publication.

Specific checks and expected results:
Run `node dev-lab/capture-meadow.mjs` for drag and touch, inspect both screenshots,
and run `node dev-lab/capture.mjs` for regressions. Retain normal repository gates.

Deliverables, external blockers and affected steps:
Include the local lab, reproduction instructions and measured evidence.
Distinguish software rendering from physical device testing.
