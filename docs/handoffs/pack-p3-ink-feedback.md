# P3 · Ink feedback

[Task](../prompts/p3-ink-feedback.md) · Codex · work/p1-combat-feedback · 2026-12-19
- main baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced`
- checkoutSha `08a5df5d0b9d3aafdbe79f73ea8baf8312c5fea6` includes [P1](pack-p1-combat-feedback.md) and [P2](pack-p2-combat-executors.md). Tested checkoutSha plus the local P3 changes. No P3 commit, push, PR, merge or deployment.

## Files and ownership

- Under src/frontend/src/features/ink/view/fx/ · inkVfxAudio.ts (178, previously 298), inkVisuals.ts (205), inkDecreeVfx.ts (78), inkDecreeSequence.ts (49), inkCameraMotion.ts (69), inkAudio.ts (174), inkFeedbackTiming.ts (2), inkPhysicalSynth.ts (214).
- tests/inkDecreeTiming.test.ts (126), tests/audio/inkDecreeAudio.test.ts (59), tests/e2e/ink-feature-input.spec.ts (297 ⚠).
- docs/prompts/p3-ink-feedback.md (8), docs/AI_HANDOFF.md (6836 ⚠, one index entry), this pack. Milestone HANDOFF.md unchanged.
- Before P3, InkVfxAudioController coordinated cues, tracked scene effects and updated post-processing directly. InkDecreeVfx scheduled the strike, specified its impact and imported the prelude from the synthesizer.
- Keep the manifest, WeakMap, GameplayCues, terrain hold and flush, afterOutput and disposal hooks. InkVfxAudioController still routes events synchronously, tracks dash edges and coalesces stage-four defeat sound per batch. Preserve its methods and live audio, beats, overlay, fluid and postFx probes.
- InkVisuals owns particles, brush, overlays, resonance, effect lifetimes, fluid and optional post-processing. Destroy effects and cancel delayed work before releasing audio, then destroy particles and overlay.
- InkDecreeVfx keeps start, triggerRevert and destroy. InkDecreeSequence owns one Phaser scene timer, cancels with remove(false) on replacement, revert or disposal and orders impact, flash and miracle. Rift cancels and fires immediately.
- InkAudioEngine.playRewrite selects the stroke and schedules the chime. The audio and scene clocks independently use INK_CHIME_PRELUDE_SEC from inkFeedbackTiming, re-exported by inkPhysicalSynth. Silent playback cannot suppress an impact.
- InkCameraMotion applies ink-specific impact and flash parameters via CombatFeelController.triggerImpact and the Canvas camera. CombatTempo alone owns hitstop. No changes to gameplay, preset data, RNG, simulation, scene stepping or the P1/P2 executors.

## Behavior locks

- Stage and reshape wait 150 ms, rift fires immediately. All request 50 ms hitstop. Default flash durations are 48, 50 and 42 ms respectively. Stage and rift shake 150 ms at 0.006 with 0.04 zoom. Reshape shakes 180 ms at 0.0075 with 0.045 zoom.
- Revert requests 35 ms, shake 140 ms at 0.005, zoom 0.015. Polarity break requests 42 ms, shake 75 ms at 0.003, zero zoom. Perfect invert uses one shader frame or a 16 ms Canvas flash unless reduced motion is enabled.
- A flip carrying both cues runs once. A chain burst during the brush sweep leaves the pending strike intact. The 0.28 s sweep flushes once at 45% progress. Perfect absorb stays silent.

## Local verification

- Linux, Node 22.24.0, pnpm 10.26.1, headless Chromium with SwiftShader or Canvas. Captured timing and browser behavior before extraction and audio before changing its executor. Replayed all five new unit cases and three new browser cases on a clean source export of checkoutSha with the same tests.
- Reproduce with `node tests/run-unit-tests.mjs tests/inkDecreeTiming.test.ts tests/audio/inkDecreeAudio.test.ts` and `VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=ink pnpm exec playwright test ink-feature-input -g 'ink feedback order|silent Canvas'`. Audio stubs check stage-four and reshape chimes at +0.15 s (118 and 92 Hz), immediate invert (112 Hz), mute and cleanup.
- A local Vite SSR comparison loaded both revisions with stubbed adapters. For each renderer path with reduced motion on and off, 242 frames matched exactly including event order, uniforms, dash edges, 7 impact requests, 22 sound calls and 2 terrain flushes. These are adapter calls, not hardware measurements.
- Focused unit run passed 116/116 across ink, audio, combat, counters, cues and scene input. Ordered checks passed through pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1330/1330), build and knip. Kept 37 existing dependency exclusions and six Knip configuration hints.
- `pnpm exec playwright test -c playwright.gate.config.ts` passed 6/6 across three entries on desktop and landscape touch. `pnpm check:tapes` passed 3/3 in 551.02 ms. Production and bundle checks passed. `pnpm depcruise:budget 8a7f0ab` against baseSha passed with zero errors and 0/0 warnings.
- A separate production Canvas probe disabled Web Audio and paused the scene clock during a pending stage strike. Returning to title removed that timer once without dispatch or impact. The old controller was destroyed and a new game accepted a 16 ms step.
- With `VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=ink`, `pnpm exec playwright test ink-feature-input ink-miracles.visual` passed 9/9 including the exact trace, Canvas with both audio APIs absent, reduced motion, and WebGL miracle rendering. The two Canvas tests also checked that a 50 ms stop still blocks at 49 ms and releases at 50 ms.
- Production Chromium passed 6/6 with `pnpm exec playwright test 'adventure-ink-(defeat|stamp|rift-receipt|reshape-cooldown)\.smoke'`. Covered drain and revert causes, shared reshape cooldown, rift receipts and the stage stamp in both motion settings.
- Same ink environment, `pnpm exec playwright test ink-finale.visual ink-render.visual phase3-batching.visual ink-timing` passed 10/10, completing the 19-case ink target. Paper alignment held on 4 and 8 simulated cores. Stage 0 → 4 → 0 had 0 → 72 → 0 draws across three 72-frame samples with 4× CPU throttling.
- Independent read-only subagent review compared eight production and three test files to checkoutSha and found no blocking issues. The Canvas tests subsequently added direct renderer and missing audio API checks, replayed on both versions. No archived review or owner acceptance.
- No Windows, remote CI, full cross-browser matrix, hardware GPU, physical audio latency or hands-on feel verification. The software renderer provided only one stage-four GPU timer sample. No hardware performance conclusion. This pack has 37 lines.
