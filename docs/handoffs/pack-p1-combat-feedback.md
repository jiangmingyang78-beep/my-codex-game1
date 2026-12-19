# P1 · Combat feedback and timing

[Task](../prompts/p1-combat-feedback.md) · Codex local work/p1-combat-feedback · baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced`
Tested checkout is baseSha plus uncommitted changes. No commit, push, merge or deployment. Independent review and owner acceptance pending.
The cloud workspace was empty. The historical refactor/architecture-v1 at 27ea936 lacks rngStreams, combatEventFeedback and the gate config. Preserved it and started from main. No RTK.md found. Unpublished work elsewhere was unavailable.

## Paths and locks

- Under src/frontend/src/game/feedback/ · CombatTempo.ts (25), CombatFeelController.ts (177), combatFeedback.ts (98), juiceBus.ts (172).
- src/frontend/src/game/session/eventFeedback.ts (119), tests/combatFeedbackOrder.test.ts (67), tests/combatTempo.test.ts (88), tests/e2e/adventure-regression.spec.ts (188).
- docs/AI_HANDOFF.md (6834, ⚠ index only), docs/prompts/p1-combat-feedback.md (9), this pack. Milestone HANDOFF.md remains unchanged per protocol.
- Simulation, seeded streams, saves, data, GameplayCues and feature manifests untouched. No new bus. Keep the order in presentSceneOutput.
- Phaser UPDATE advances CombatTempo once per scene tick, including menu pause while the scene runs. SceneRunInput reads through consumeStepDt. Frozen frames buffer input and skip RunSession.advance. On expiry the whole frame passes through before gesture scaling. Preserve dev stepping.
- First pass presentEvents keeps toasts in order, deduplicates hit sound per output and defers bossStaggered to the end of the burst pass. JuiceBus.dispatchEvent routes by event type. playEventSound remains a compatibility entry.
- Scenery then emits mapped VFX and deduplicates chemistry voices. Enemy views run before presentCombatFeedback. Strike lookahead suppresses ordinary strike impact, buckler lookahead suppresses duplicate Block. FeatureViews then dispatches the original event and cues.
- Ordinary hit/crit 32 ms, hurt 65, kill 55. First accepted normal stop starts duration + 120 ms cooldown. Forced stops take max remaining but reset cooldown from the latest request.
- Non-adventure strike 65 ms / 0.035, armed with elements array 60 / 0.06 via RIPOSTE_BURST, boss stagger 125 / 0.05. Plain arm 45 ms. Arena blast 75 / 0.035. Keep sound → impact → burst order.
- Baseline reduced motion passed 16 ms immediately after forced impact. It now suppresses camera motion but still freezes simulation. Audio adapter exceptions warn without aborting timing.
- For later work keep JuiceBus sound and particle callbacks, toVfxEvent, CombatFeelController.triggerImpact and the existing ink cue timing. No audio or particle executor owns the clock.

## Local verification

- Pre-split Node tests captured output order, counts and exact impact arguments. A Chromium probe observed 32/65/55/45 ms, forced 125 then 60, and 16 ms under reduced motion. The initial hook-based probe timed out without test hooks. The retained test captures Phaser scene steps directly.
- Direct comparison against baseSha used Vite SSR with stubbed Phaser display objects, real event routing, camera pulse and timing. Ten batches, each followed by 16 updates of 16 ms. Hit, crit, hurt, death, guard, strike, perfect, elemental, guard + hit + crit + strike + perfect + hurt + death, hit + hit + crit + hurt + death.
- All 128 trace entries matched, including 18 stop requests, 14 sound calls, 9 JuiceBus particle emissions and 2016 ms passed to stepping over 160 frames. No rendered-particle count inferred. Reduced motion and throwing audio kept the same timing. Forwarding preserves omitted optional arguments.
- Reproduce with node tests/run-unit-tests.mjs tests/combatFeedbackOrder.test.ts tests/combatTempo.test.ts and E2E_TARGET=development pnpm exec playwright test adventure-regression -g 'combat timing'.
- First Linux pass on Node 24 under competing load had 1319/1320 tests. Spatial flow field max 7.353 ms exceeded 1 ms. All three tape assertions matched but total 1392.65 ms exceeded 1000 ms. First gate 6/6. No baselines or thresholds changed.
- Final serial Linux run, Node 22.24.0 and pnpm 10.26.1. Passed in order: pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1321/1321, flow field max 0.436 ms), build, knip and pnpm exec playwright test -c playwright.gate.config.ts (6/6).
- Knip had six configuration hints. Dependency Cruiser honored 37 known exclusions. pnpm depcruise:budget main and standalone budget passed (0 errors, 0/0 warnings). No changes to rules.
- pnpm check:tapes 3/3 at 642.72 ms. pnpm check:production and pnpm check:bundle passed. Focused unit run 60/60 including combat, boss, riposte, audio, scene input, cues and automatically included content tests.
- Development Chromium 1/1. The scene held input for 124 ms including menu pause and passed 0.016 s on expiry. Rebuilding the controller cleared an active stop. Seeded 60-frame unit replay matched enemy HP, hero state, time and RNG with mute, missing device and absent particle sink.
- Production Chromium 8/8 across adventure-guard-break-feedback, adventure-pause-return-retry, adventure-riposte-aura-clears and adventure-riposte-receipt. Separate production probe in a fresh browser context forced a 60 s stop, paused, returned to title and started a new run. Old controller destroyed, new step 16 ms.
- Remaining gaps include physical devices, perceptual feel, Windows, full browser matrix and remote CI. No subsequent executor split. This pack has 33 lines.
