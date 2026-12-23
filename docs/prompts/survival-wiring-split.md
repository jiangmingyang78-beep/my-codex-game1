# Split Survival entry wiring

Follow the [project rules](../../AGENTS.md) at baseSha in the [handoff](../handoffs/pack-survival-wiring-split.md).
Separate combat wiring and map controls from entry wiring and world dialogs. Keep named exports, registration order, player behavior, save/replay and build configuration unchanged.
Limit edits to the four Survival modules in the pack, this prompt and the pack. The integration lead owns the shared handoff index.
Check main.js, inputBindings.js, survivalDialogResume.test.ts, data, dependencies, build budgets, unit tests and entry smoke on desktop and touch. Exercise checkpoint protection, map receipts, world switching and replay.
Compare production Survival entry bytes before and after. Record failures and stop downstream travel work until resolved. No workflow edits, merge or deployment.
