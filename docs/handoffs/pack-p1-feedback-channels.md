# P1 · Sound, ink and particle execution

[Task](../prompts/p1-feedback-channels.md) · Codex · work/p1-combat-feedback · 2026-12-19
- main baseSha `8a7f0ab771b103a1d9239e131daab23ae5666ced`
- checkoutSha `cc8d893f595d1ed27fe6cf047dc491af1fd455b4` with local uncommitted changes. The new P1 assignment follows [combat coordination](pack-p1-combat-feedback.md), [executors](pack-p2-combat-executors.md) and [ink](pack-p3-ink-feedback.md) already on this branch.
- Local implementation only. No new branch, commit, push, PR, merge, deployment or manual CI. RTK.md was absent from the workspace and available Git history.

## Changed files

- Under src/frontend/src/game/ · feedback/FeedbackAudio.ts (38), feedback/juiceBus.ts (133), feedback/worldFeedback.ts (25), world/Scenery.ts (209), scenes/GameSceneView.ts (247 ⚠).
- Under the same root · audio/atmosphereAudio.ts (33), atmosphere/DirectorAtmosphere.ts (97), atmosphere/StormLightning.ts (135).
- Under src/frontend/src/features/ink/view/fx/ · inkAudio.ts (188), inkBrushSweep.ts (160), inkDecreeSequence.ts (68), inkDecreeVfx.ts (78), inkVfxAudio.ts (203), inkVisuals.ts (188).
- tests/feedbackChannels.test.ts (219), tests/e2e/adventure-regression.spec.ts (282 ⚠), tests/e2e/ink-feature-input.spec.ts (300 ⚠), tests/e2e/ink-feedback-channels.ts (87).
- docs/prompts/p1-feedback-channels.md (7), docs/AI_HANDOFF.md (6837 ⚠, one index entry), this pack. Milestone HANDOFF.md unchanged.

## Boundaries and locks

- Previously Scenery.emit applied terrain, emitted particles and played chemistry voices. DirectorAtmosphere selected sounds and computed panning, gain and pulse timing. InkVisuals started strikes and advanced the terrain brush, so removing drawing would also lose camera impacts and terrain flush.
- Keep presentSceneOutput → presentEvents / JuiceBus → Scenery.emit → processCombatEvents → FeatureViews.present in the same frame. GameplayCues, the manifest WeakMap and the scene clock keep their existing ownership. CombatTempo remains the sole hitstop clock.
- Keep JuiceBus callbacks, playEventSound and dispatchEvent. FeedbackAudio holds burst choices and harvest pitch. Default sound execution still uses audioRuntime, existing voice limits, mute and mix. AtmosphereAudio handles pressure, positional cues and thunder. InkAudioEngine and playInkBrush retain the same synth and filter parameters.
- presentWorldFeedback applies terrain first, then toVfxEvent and the optional emitter, then the first chemistry voice of each kind. Steam after the fourth skips the remaining event feedback. Scenery retains deferred flushing. FeedbackParticles still handles additional bursts, HeroFlash handles tint, and vfx/ owns particle simulation.
- InkVfxAudioController retains existing calls and accepts an optional fifth argument `{ visuals: false }`. No new player setting. This omits the ink drawing layers and fallback smoke, retaining audio, the single InkDecreeSequence, camera impacts and the brush flush at 45% of 280 ms. Keep the legacy InkDecreeVfx.start method, live layer probes and teardown order.
- Preserve CombatFeelController.triggerImpact, ink prelude, guard priority and the separate camera zoom recovery. Survival shares JuiceBus but has its own impact, spark and sound adapters. Its chemistry order and steam limit differ from Adventure. Keep both paths distinct in later work.

## Local evidence

- Linux Node 22.24.0 / pnpm 10.26.1. Seeded replay and the development Chromium scenery trace passed on checkoutSha before edits. The trace advances audio time beyond the 40 ms voice limit between events to isolate batch deduplication.
- A local Node comparison used the original Scenery.emit loop and the new world pass with the same seeded steps and output stubs. The serialized traces matched, including two hits and kills on frame zero, six stop requests, 848 ms stepped in 60 frames, 7 sound requests, 16 visual outputs, hero, enemy HP, loot cursor and all five RNG streams.
- Vite SSR loaded the old and current ink modules against the same display stubs. WebGL and Canvas with reduced motion on and off each matched for 242 frames, 7 impacts, 22 sound calls and 2 terrain flushes. Counts describe calls to adapters.
- Focused Node tests passed 156/156. New tests cover sound on, muted, missing and failing, optional particle and flash outputs, chemical voice suppression, directional pan and pulse cooldown.
- Ordered checks through pnpm typecheck, check, depcruise, validate:data, check:hygiene, test (1333/1333), build and knip passed. Kept 37 existing dependency exclusions and six Knip configuration hints. No baselines or expectations changed.
- `pnpm exec playwright test -c playwright.gate.config.ts` passed 6/6 for the three entry points on desktop and landscape touch. `pnpm check:tapes` passed 3/3 in 624.83 ms. `pnpm check:production` and `pnpm check:bundle` passed. `pnpm depcruise:budget 8a7f0ab` against baseSha passed with zero errors and 0/0 warnings.
- A production Canvas probe removed both Web Audio constructors, paused the scene clock during a pending ink strike and returned to title. The timer was removed exactly once with dispatch disabled, there were zero late impacts, the old controller was destroyed and a fresh run accepted a 16 ms step.
- `VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=development pnpm exec playwright test adventure-regression -g 'combat timing|combat camera|scenery orders'` passed 3/3. `pnpm exec playwright test adventure-muted-volume` passed 1/1 with mute and saved volume independent after reload.
- `VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=ink pnpm exec playwright test` passed 20/20 including early and replaced strikes, one terrain flush, teardown, WebGL, silent Canvas, reduced motion, 4/8 core paper alignment and particle batching. Post-processing draws for stages 0 → 4 → 0 were 0 → 72 → 0 over 72 frames each. No GPU timing samples.
- The first isolated ink channel test attempted to inspect a suspended audio context. The fixture now uses the existing unlock path and waits for resume. Both the focused rerun and full ink target passed without changing runtime initialization. Each of sound on, mute and simulated source failure ran with and without ink drawing.
- `pnpm exec playwright test 'adventure-(lightning-geometry|guard-break-feedback|riposte-receipt)|feedback-comfort|survival-particle-glows'` passed 14/14. Includes damage with shake and hero flash enabled and disabled, Web Audio volume, lightning geometry, riposte, guard break and survival ember glow.
- Git diff and handoff checks passed. No physical audio or GPU measurements, Windows, full browser matrix, remote CI or hands-on feel testing. Independent review of this delta and owner acceptance pending. This pack has 38 lines.
