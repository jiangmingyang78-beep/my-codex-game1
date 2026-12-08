# Tool & Changed Files

Codex merged `Emberwood-Ink-Render.zip` into local `main` at `2245a98`, with the prior ink changes as prerequisites. The knowledge-system work is separate.

- `src/frontend/src/render/lighting/` — `InkWorldPostFX.ts` (291 ⚠), `inkPaperLut.ts` (92), `inkPostFxInputs.ts` (73).
- `src/frontend/src/game/atmosphere/` — `inkOverlay.ts` (187), `inkVfxAudio.ts` (188), `inkParticles.ts` (120), `inkBrushSweep.ts` (25), `inkRiftHints.ts` (91).
- `src/frontend/src/game/` — `feedback/CombatFeelController.ts` (227), `feedback/enemyImpactPool.ts` (107), `scenes/GameSceneView.ts` (226), `world/EnemyViews.ts` (199), `world/EntityViews.ts` (271 ⚠), `world/cameraComposition.ts` (55), `world/cameraRig.ts` (129).
- `src/frontend/src/` — `core/advanceCycleWeather.ts` (34), `data/inkAbility.json` (118), `entities/EnemyEntity.ts` (139), `systems/combat/ecology.ts` (222), `systems/combat/riposteStrike.ts` (163), `systems/ink/inkAbilityConfig.ts` (40), `systems/ink/inkGridBake.ts` (237), `systems/ink/inkPolarity.ts` (293 ⚠), `systems/survival/weatherSystem.ts` (264 ⚠), `systems/world/runLight.ts` (204).
- `scripts/data-validation/ink-ability.ts` (29), `tools/ink-balance-sim.mjs` (164), `playwright.config.ts` (87).
- `tests/inkAbilitySystem.test.ts` (257), `tests/inkPresentation.test.ts` (183), `tests/e2e/game-bridge.lifecycle.spec.ts` (123), `ink-render-fixture.ts` (28), `ink-render.visual.spec.ts` (247 ⚠), `ink-timing.spec.ts` (131).
- `docs/INK_BALANCE_PRESSURE.json` (252 ⚠), `docs/INK_RENDER_METRICS.json` (344 ⚠), `docs/AI_HANDOFF.md` (1278 committed, 1351 in the worktree ⚠), `docs/HANDOFF.md` (31).

# Verified Items

- Ordered `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (582/582), and `pnpm build` passed. `pnpm fix` and `pnpm knip` also passed.
- General and ink-focused Playwright suites each passed 3/3. The lifecycle smoke now destroys the game with ink PostFX active. Pixel probes cover 4-core and 8-core modes and integer zoom from 1× to 4×.
- Production mobile smoke passed 1/1 at 4× CPU. Short local Adventure and Survival samples measured 45.45 FPS and 30.02 FPS.

# Unverified & Known Risks

- Physical-phone performance, thermal steady state and the full headed visual and audio pass remain pending. The attachment reports a lower production Adventure FPS and a higher stage-four GPU query interval in its paired test. The local smoke is a single run.

# Locked Interfaces & Constraints

- Keep `setInkPostFxActive` and partial `sync` inputs compatible. The camera owner used for listener and pipeline cleanup must survive manager shutdown.
- Stage-zero transition frames can finish their current wave or flash. Settled stage zero has zero ink draws. The simulation is Phaser-free and restores legacy weather snapshots with the default clear-hold state.

# Next Turn Tasks

1. Run the five-step visual and audio acceptance checklist on the merged renderer.
2. Repeat the ink benchmark on a physical phone and capture sustained frame times.
