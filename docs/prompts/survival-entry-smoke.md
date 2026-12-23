# test: exercise Survival movement and save continuity on desktop and touch

Follow [the repository rules](../../AGENTS.md) at baseSha in the [handoff](../handoffs/pack-survival-entry-smoke.md).

Expand the existing production entry smoke for both Chromium projects. Start seed 52, move west by keyboard or held D-pad touch, place a Mine marker, save, reload and remove the restored marker.

Limit the lead’s edits to `tests/e2e/quality-gate.spec.ts`, `docs/AI_HANDOFF.md`, this task and its handoff.
The owner authorized an isolated branch, commit, push and draft PR only. Leave integration and approval to the owner.
Keep all three entries, local request and browser error checks, timeouts, retries, baselines and runtime unchanged.

Traced inputKeyboard.js, inputWorldDialogs.js, save.js and survivalEntryModeChange.js against survival-map-receipts.smoke.spec.ts and mobile-runtime.smoke.spec.ts. Run pnpm test:gate on the shared build and inspect both Survival attempts.

Require the same world, moved coordinates, marker target and bearing after reload. Exercise the standalone save path only. Keep flaky-test policy unchanged until stability is demonstrated.
