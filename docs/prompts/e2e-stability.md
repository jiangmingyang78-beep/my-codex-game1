# Forest Edge smoke stability

Objective and acceptance evidence:
Investigate the Windows startup failure in forest-edge.smoke and replace Forest Edge fixed waits with observable checks. Distinguish transport failures, first paint and animation sampling.

Allowed files and required inputs at baseSha:
Use the [pack](../handoffs/pack-e2e-stability.md) baseline, jobs, ForestMap, browser fixture and Playwright selection. Change only the listed Forest Edge tests, helper and task records.

Role, explicit task grants, locked interfaces and exclusions:
Test contributor under [AGENTS](../../AGENTS.md). No retries, threshold or timeout increases, weaker assertions, workflow or runtime changes.

Specific checks and expected results:
Check every affected spec with one Chromium worker and no retries. Preserve the original observation intervals and final state assertions. Confirm a failed script remains a hard failure.

Deliverables, external blockers and affected steps:
Return the patch, evidence and inventory of other suites to the lead. Keep hosted runner reliability distinct from local browser results.
