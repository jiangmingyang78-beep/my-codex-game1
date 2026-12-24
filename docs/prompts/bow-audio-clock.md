# Bow audio clock

Follow the [task protocol](README.md) and [project rules](../../AGENTS.md).

- Objective: isolate Survival bow mute and cache checks from same-voice throttling.
- Inputs: use the [pack](../handoffs/pack-bow-audio-clock.md) base, the Survival surface fixture and the existing audio budget.
- Scope: edit only tests/e2e/snow-bow.visual.spec.ts and the task, pack and handoff index. Keep runtime, timing limits, assertions and snapshots intact.
- Lead authorization: preserve the local fix, branch, commit, push and open a draft. No merge, deployment or manual CI.
- Acceptance: repeat the Chromium snow-night bow test with retries disabled. Verify initial playback, silence while muted and cached playback after unmute.
- Deliver the draft with local evidence and outstanding checks. Independent review remains pending.
