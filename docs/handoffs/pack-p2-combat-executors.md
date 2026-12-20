# P2 · Combat feedback executors

[Task](../prompts/p2-combat-executors.md) · Codex · work/p1-combat-feedback · baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced`
Local checkout tested with the uncommitted [P1 changes](pack-p1-combat-feedback.md) plus P2. No candidate commit, push, merge or deployment. Independent review and owner acceptance pending.

## P2 files and boundaries

- Under src/frontend/src/game/feedback/ · FeedbackAudio.ts (23), FeedbackParticles.ts (87), HeroFlash.ts (27), CombatCamera.ts (67), juiceBus.ts (134), CombatFeelController.ts (133).
- tests/feedbackExecutors.test.ts (106) and tests/e2e/adventure-regression.spec.ts (230). P1 assertions retained, scene setup shared.
- docs/prompts/p2-combat-executors.md (8), docs/AI_HANDOFF.md (6835 ⚠, one index entry), this pack. Leave the milestone HANDOFF.md unchanged on task branches.
- JuiceBus retains the existing constructor callbacks, event recognition and sequence. playEventSound remains callable. FeedbackAudio owns per-stream harvest pitch and adapter error handling. Device and mix state remain in audioRuntime.
- FeedbackParticles builds extra burst payloads and rejects invalid coordinates. Scenery still maps ordinary events, limits steam and deduplicates chemistry sounds. Existing ink audio, VFX and feature registrations remain in place.
- HeroFlash tracks the tint target and remaining display time. CombatCamera owns shake, pulse, director breath, composition and fitted zoom recovery. Disabling shake still permits zoom. Reduced motion suppresses impact zoom. Hero flash preferences remain independent.
- CombatFeelController preserves the public methods and single UPDATE listener. Forced stop precedes camera impact. CombatTempo alone advances hitstop. No changes to P1 batch coordination, simulation, seeded streams, data, collision or balance.

## Verification

- Before extraction, 21 focused unit cases and two development Chromium cases passed. Tests lock the inclusive 700 ms pitch boundary, cap 10, pickup independence, sound/particle order, invalid coordinates, flash expiry at 110 ms, pulse recovery at 160 ms and reset during zoom.
- A local Vite SSR probe loaded the saved P1 worktree files and P2 side by side with display stubs. Same ten batches as P1. Trace equality checked separately for default, reduced motion and a throwing audio adapter.
- Default trace matched all 128 entries over 160 frames, 18 stop requests, 2016 ms passed to stepping, 14 sound calls and 9 extra particle emissions. These counts describe adapter calls, not physical output.
- Reproduce with node tests/run-unit-tests.mjs tests/feedbackExecutors.test.ts tests/combatFeedbackOrder.test.ts tests/combatTempo.test.ts and E2E_TARGET=development pnpm exec playwright test adventure-regression -g 'combat timing|combat camera'.
- Linux Node 22.24.0 / pnpm 10.26.1. Ordered checks passed: pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1325/1325), build, knip and pnpm exec playwright test -c playwright.gate.config.ts (6/6 desktop and landscape touch).
- Focused unit run passed 66/66 including audio runtime and mix routing, camera follow, fishing, posture, counters, guard, scene input, timing and feedback. pnpm check:tapes passed 3/3 in 487.37 ms. Production and bundle checks passed.
- pnpm depcruise:budget against baseSha passed with 0 errors and 0/0 warnings. Existing 37 dependency exclusions and six Knip configuration hints retained. No rules, budgets or test expectations relaxed.
- Development Chromium 2/2 after extraction. Production Chromium 16/16 across camera rotation culling, follow offset, breath, guard break, riposte aura and receipt, comfort settings and Web Audio volume.
- A separate production probe paused during a forced 60 s stop, returned to title and started a fresh run. Old controller destroyed and new input step 16 ms. P1 clock, batch coordination, RNG and original focused unit files matched their pre-P2 checksums.
- Not verified on physical audio devices, hardware GPUs, Windows or remote CI. Full browser matrix and independent review pending. This pack has 27 lines.
