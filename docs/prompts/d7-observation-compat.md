# D7 · Review v6 observation compatibility before F1

Use the [pack](../handoffs/pack-d7-observation-compat.md) base and [D7](../OWNER_DECISIONS.md#task-09).
Review how canal observation, world state and trip receipts differ across repair and reload.
Test dry, repaired, unobserved and repeated visits, conflicting records and legacy evidence.
Trace four existing repair/felling controls. Document limits of syntactically valid records,
alternatives and the decision that remains with the owner. Preserve v6 and old receipts.
Limit changes to the focused unit test, this task, its pack and the one-line web index.
No event, field, migration, flag, projection, runtime, UI, asset, workflow or budget changes.
Run targeted regressions and inspect automatic checks. Separate journal tests from full save tests.
Lead may submit this task branch and its draft only. No merge, manual CI, deployment or release.
