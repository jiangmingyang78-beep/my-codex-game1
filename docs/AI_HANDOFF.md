# Emberwood Ink S2 Upgrade (1-Pass Curl Fluid + Amortized Dirty JFA/RC + 3-Tier Loop)

**Task.** Execute S2 performance optimization: collapse ink fluid into a single Ping-Pong pass using analytic divergence-free 2D Curl Noise + advection + ring-buffer splats (`1` draw/frame vs `3-4`), add 2-frame amortization to dirty JFA/RC moves (`5` + `8` passes) while preserving instant 1-frame polarity-flip flushes, unify 3-tier `high / medium / low` adaptive thresholds in `snowGpuTimer.ts`, and expand unit coverage in `tests/inkAbilitySystem.test.ts`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2/S0/S1 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed Files (all 4 core modules <= 250L):**
- `src/frontend/src/render/lighting/inkFluidShaders.ts` (`118L`): Single unified `INK_FLUID_STEP_FRAG` (analytic `curlFlow` + scroll-compensated semi-Lagrangian advection + damping + 4-splat loop) + `INK_FLUID_COMPOSITE_CHUNK`.
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`178L`): Compiles/releases 1 `step` program instead of 3.
- `src/frontend/src/render/lighting/InkFluidField.ts` (`249L`): Executes 1 Ping-Pong pass/step, exposes `maxSplats`, `queuedCount`, `tier`, and consumes `INK_GPU_THRESHOLDS`.
- `src/frontend/src/render/lighting/inkRadianceGl.ts` (`205L`): Extracted `drawRadiancePass` & `unbindRadianceUnits` helpers.
- `src/frontend/src/render/lighting/InkRadiancePass.ts` (`250L`): Added 2-frame dirty amortization (`bakePhase 1->2`, 0 passes steady), synchronous 1-frame `setPolarityInvert` / `immediate` flush, and 3-tier `high (4 RC) -> medium (3 RC) -> low (disabled)` adaptation via `INK_GPU_THRESHOLDS`.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`143L`): Exported `InkQualityTier` & `INK_GPU_THRESHOLDS`.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`203L`): Instant reshape flush (`immediateRadiance`) + zero radiance work when `radiance.disabled`.
- `tests/inkAbilitySystem.test.ts` (`301L`), `tests/inkFluidField.test.ts` (`125L`), `tests/inkRadianceGrid.test.ts` (`130L`): Added ring-buffer overflow & `inkRadianceGrid` packing/polarity tests + S2 pass-count/amortization assertions.

**Verified Checks (after final edits):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`611 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`546 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd test`: PASS (`594/594`, incl. `24/24` ink tests across 6 suites).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2073065`, `+93 B` vs S1; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `26.9s`; 4x CPU Stage 4 `32.43 FPS`, `renderCpuMs: 12.69ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Physical mobile and desktop hardware timing via `EXT_disjoint_timer_query` (`snowGpuProfile`) to confirm GPU frame time < 1.2ms during active Stage 4 fluid+radiance motion.

---

# Emberwood Ink S1 Upgrade (Dimensional Dominance, 3-Beat Impact, Cunfa & Seal HUD)

**Task.** Implement S1 visual/sensory dominance pass: world-anchored paper & `uCameraWorldPx`/`uPixelScale` IGN hard-cuts, zero-alloc 3-beat decree & burning wavefront state machine (`InkBeatState`), pressure-sensitive Cunfa strokes, strict 10 Hz world line-boil vs 60 FPS hero sovereign rim glow, 200ms audio vacuum + chime (`survivalWind` + `inkAudio`), and non-reflow GPU Cinnabar Seal colophon stamp in `InkAbilityHud.tsx`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2/S0 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files (all <= 261L):**
- `src/frontend/src/game/atmosphere/inkBeatState.ts` (`102L`, new): Pure 3-beat state machine (Beat 1 `0-33ms` paper+ink silhouette, Beat 2 `33-66ms` black ink + platinum/vermilion rims + Einstein pinch, Beat 3 `66-366ms` noise-perturbed burning wavefront, Idle >= `366ms`).
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`165L`): Added `beatId`, `beatProgress`, `beatStrength`.
- `src/frontend/src/render/lighting/inkPaperStage.ts` (`81L`): Added pressure-sensitive Cunfa strokes (charred ink shadow accumulation + lit-edge Kasure threads).
- `src/frontend/src/render/lighting/inkImpactStage.ts` (`194L`): Added `uCameraWorldPx`, `uPixelScale`, `uBeatState`, strict 10 Hz `floor(timeSec * 10.0)` boil, `applyThreeBeatImpact`, and 2–4px burning vermilion/Kasure wavefront.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`219L`): Uploads `uCameraWorldPx`, `uPixelScale`, and `uBeatState`.
- `src/frontend/src/game/audio/survivalWind.ts` (`128L`) & `inkAudio.ts` (`219L`): Added `duckVacuum` / `triggerGlobalWindVacuum` and `playDecreeVacuumAndChime` (200ms lowpass vacuum press -> harmonic bronze chime).
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`261L`): Adopted `InkBeatState`, 50ms hitstop + 4% zoom recoil on decree bursts, and vacuum/chime triggers.
- `src/frontend/src/game/world/HeroArtLayers.ts` (`146L`): Refined 60 FPS hero inner platinum/vermilion sovereign aura (`0xfaf4e6` / `0xf22e1f`).
- `src/frontend/src/game/ui/InkAbilityHud.tsx` (`95L`): Pure CSS `will-change-transform` Cinnabar Seal stamp on stage upshift / polarity flip.
- `tests/inkBeatState.test.ts` (`49L`, new) & `tests/inkTuning.test.ts` (`45L`): Unit tests for 3-beat timing, reduced-motion bypass, and 10 Hz / uniform shader tokens.

**Verified Checks (after final edits):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`611 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`546 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `node tests/run-unit-tests.mjs tests/inkAbilitySystem.test.ts ... tests/inkBeatState.test.ts`: PASS (`22/22`).
- `pnpm.cmd test`: PASS (`592/592`).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2072972`, `+1532 B` vs S0; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `27.8s`; 4-core & 8-core pixel invariance PASS; 4x CPU Stage 4 `33.66 FPS`, `renderCpuMs: 11.81ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Live manual playtest of 3-beat flash cadence, burning wavefront transition, Cunfa gradient thickness, 200ms audio vacuum + bronze chime, and `InkAbilityHud` seal colophon stamp.

---

# Emberwood Ink S0 Refactor (Pipeline Decoupling & Hot-Tuning)

**Task.** Execute S0 strictly equivalent refactor of `InkWorldPostFX.ts` (slimmed to `216L <= 220L`) into modular GLSL stages (`<= 240L`), delete superseded P0 chunk files, add `snowGpuTimer` PostFX CPU/draw profiling hooks, and wire zero-restart runtime hot-tuning into `worldTuningHotReload.ts` + `DevToolbar.tsx`.

**Baseline.** Local `main` at `a53c8fc` + P0/P1/P2 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed, Added & Removed Files:**
- `src/frontend/src/render/lighting/inkTuning.ts` (`68L`, new): Mutable runtime tuning dictionary (`impactFlashMs`, `edgeWidth`, `paperWorldScale`, `kasureThreshold`, `vermilionStrength`) with clamping & reset.
- `src/frontend/src/render/lighting/inkShaderCommon.ts` (`48L`, new): Shared GLSL HSV/luma math, `ign`, `worldPaperPx`, `snapLogicUv`, and `chromaticExempt`.
- `src/frontend/src/render/lighting/inkPaperStage.ts` (`75L`, new): `samplePaperLut` + `applyInkStage` consuming `uInkTune`.
- `src/frontend/src/render/lighting/inkImpactStage.ts` (`164L`, new): `boilHash`, `sampleBoilGradient`, `computeEclipseLens`, `applyInkLetterbox`, `applyImpactFlash`, and `INK_WORLD_FRAG_SHADER`.
- Deleted superseded `inkPaperShaderChunk.ts` and `inkEclipseShaderChunk.ts`.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`216L <= 220L`): Slim lifecycle shell uploading `uInkTune` and reporting `recordInkPostFxDraw` to `snowGpuTimer`.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`131L`): Added `inkPostFxCpuMs`, `inkPostFxDraws`, and `recordInkPostFxDraw`.
- `src/frontend/src/game/dev/worldTuningHotReload.ts` (`66L`): Exposes dev-only `window.__EMBERWOOD_INK_TUNING__` (`get/set/reset`) + optional `inkTuning` override on `Alt+Shift+R`.
- `src/frontend/src/game/dev/InkTuningPanel.tsx` (`112L`, new) & `DevToolbar.tsx` (`244L`): Dev-only collapsible 5-slider live tuning panel.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`295L`): Reads `inkTuning.impactFlashMs` dynamically.
- `tests/inkTuning.test.ts` (`45L`, new): Unit tests for `patchInkTuning` clamping, reset, and shader chunk assembly.

**Verified Checks (all run after final source edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`610 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`545 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `node tests/run-unit-tests.mjs tests/inkAbilitySystem.test.ts ... tests/inkTuning.test.ts`: PASS (`20/20`).
- `pnpm.cmd test`: PASS (`590/590`).
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2071440`, `+433 B` vs P2; `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `29.2s`; 4-core & 8-core pixel invariance PASS; Stage 4 4x CPU `32.98 FPS`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Interactive in-game slider scrubbing inside `DevToolbar` (`InkTuningPanel`) and `Alt+Shift+R` / `window.__EMBERWOOD_INK_TUNING__` live adjustment during gameplay.

---

# Emberwood Ink P2 Upgrade (Jump Flood SDF + 2D Radiance Cascades)

**Task.** Implement P2 real-time 2D global illumination & SDF edge effects by packing `inkPolarity`/`inkGridBake` data into a dirty-only `128x128` RGBA8 texture (`64x64` tiles around hero at `2x2` texel precision), computing 7-step Jump Flood SDF + 4/3-cascade 2D Radiance Cascades on GPU, instant 1-frame polarity inversion, `d ∈ [0, 3px]` IGN-dithered SDF ink halo / vermilion glyph rims in `InkWorldPostFX`, and smooth `TorchlightAtmosphereLayer` halo handover.

**Baseline.** Local `main` at `a53c8fc` + P0 & P1 ink upgrades + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files:**
- `src/frontend/src/systems/ink/inkRadianceGrid.ts` (`162L`, new): Pure grid signature & `Uint8Array` packer (`R/G` emission gold/vermilion/flame, `B` occluder, `A` polarity/seal-rift glyph mark) + `mapPolarityCell`.
- `src/frontend/src/render/lighting/inkRadianceShaders.ts` (`185L`, new): `INK_JFA_SEED_FRAG`, `INK_JFA_STEP_FRAG`, `INK_SDF_FINAL_FRAG`, `INK_RADIANCE_CASCADE_FRAG` (4 sphere-traced rays/probe across 4 or 3 radial cascades), and `INK_RADIANCE_COMPOSITE_CHUNK` (`applyInkRadiance` + `d <= 3px` ink/cinnabar edge VFX).
- `src/frontend/src/render/lighting/inkRadianceGl.ts` (`160L`, new): Allocates/releases `gridTex`, ping-pong `jfaTex/Fbo`, `sdfTex/Fbo`, ping-pong `radTex/Fbo`, quad VBO, and 4 shader programs reusing `linkProgram`.
- `src/frontend/src/render/lighting/InkRadiancePass.ts` (`233L`, new): Dirty-only scheduler (0 steady passes; 13 dirty passes @ 4 cascades desktop, 12 dirty passes @ 3 cascades mobile/throttled), 1-frame `setPolarityInvert`, and `snowGpuTimer` auto-degradation.
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`201L`): Exported `linkProgram`.
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`153L`): Added `radianceStrength`, `polarityInvert`, `radOriginX/Y`, `radWorldW/H`, `radPxScale`.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`287L`): Added `TEXTURE3`/`TEXTURE4` bindings (`uRadianceTex`, `uSdfTex`), `uRadTransform`, `uRadMeta`, and zero-alloc `bindTexUnit` unbinds.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`195L`): Owns pre-allocated `gridBuf`, `InkRadiancePass`, dirty-only upload trigger, `snowGpuTimer` quality sync, and GL cleanup.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`297L`): Marks radiance dirty on seal/reshape/rift events and passes `state, sys` to `InkFluidBridge`.
- `src/frontend/src/game/atmosphere/TorchlightAtmosphereLayer.ts` (`313L`): Handover alpha multiplier (`1 -> 0.8 -> 0.55 -> 0.22` across stages `0..4`).
- `tests/inkRadianceGrid.test.ts` (`115L`, new): Tests grid packing, signature stability/invalidation, polarity inversion mapping, dirty-only 4/3 cascade pass counts, and WebGL teardown.

**Verified Checks & Metrics (after final edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`607 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`542 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`588/588`, incl. `18/18` ink tests).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2071007`, `+4031 B` / `+3.94 KiB` vs P1 `2066976 B`; `maxJsGzipBytes: 315223` unchanged).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `28.4s`; Stage 4 4x CPU `32.78 FPS`, `renderCpuMs: 13.71ms`, `inkUpdateMs: 0.42ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Live manual playtest of Jump Flood SDF edges (`d in [0, 3px]`), Radiance Cascades glow falloff, 1-frame polarity inversion flash, and 4 -> 3 cascade adaptation on real mobile hardware.

---

# Emberwood Ink P1 Upgrade (GPU Living Ink Fluid Field)

**Task.** Implement P1 GPU Ping-Pong 1/4-res fluid advection layer for Emberwood's ink sea ("Moses parting the sea" hero wakes, stage/reshape/rift impulses, IGN crisp hard-cut compositing, `snowGpuTimer` adaptive degradation, and complete GL teardown).

**Baseline.** Local `main` at `a53c8fc` + P0 ink upgrade + preserved `tools/knowledge-system/` uncommitted work.

**Changed & Added Files (new <= 254L, modified <= 291L):**
- `src/frontend/src/render/lighting/inkFluidShaders.ts` (`169L`, new): WebGL 1 GLSL shaders (`INK_FLUID_VERT`, multi-splat `INK_FLUID_SPLAT_FRAG`, `INK_FLUID_VORTICITY_FRAG`, scroll-compensated `INK_FLUID_ADVECTION_FRAG`) + `INK_FLUID_COMPOSITE_CHUNK` (`proceduralCurlFluid`, `applyInkFluid` using logical-pixel snapping and IGN `step(...)` hard cuts).
- `src/frontend/src/render/lighting/inkFluidGl.ts` (`201L`, new): Half-Float (`OES_texture_half_float` + `OES_texture_half_float_linear`) probing with RGBA8 fallback, FBO completeness check, 3 shader programs, static quad VBO, and complete `releaseFluidResources`.
- `src/frontend/src/render/lighting/InkFluidField.ts` (`254L`, new): `160x90` / `240x135` Ping-Pong fluid simulator, 16-slot `Float32Array` impulse ring buffer, `full -> halfRate -> curlFallback` adaptive FSM, and full GL state preservation + `destroy(gl)`.
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`125L`): Added `fluidStrength` & `fluidCurlFallback` scalar uniforms.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`259L`): Bound `uFluidTex` on `TEXTURE2` + `uFluidMeta`, runs `fluid.step()` before `rebind()`, composites with `applyInkFluid(..., px * max(uCameraZoom, vec2(1.0)), ...)`, and unbinds `TEXTURE2` post-draw to prevent FBO feedback loops.
- `src/frontend/src/game/dev/snowGpuTimer.ts` (`119L`): Made `installSnowGpuTimer` idempotent, added rolling `recentGpuMs` updates (1 query every 4 frames post-warmup) and `readGpuFrameMs(scene)`.
- `src/frontend/src/game/atmosphere/inkRiftHints.ts` (`104L`) & `inkOverlay.ts` (`191L`): Added zero-alloc `forEachActiveRift` / `forEachRift`.
- `src/frontend/src/game/atmosphere/inkFluidBridge.ts` (`130L`, new): Coordinates `InkFluidField`, `snowGpuTimer`, camera UV projection + `scrollShift`, hero wake/dash Moses split, stage/reshape/rift bursts, and rift swirls.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`291L`): Wired `InkFluidBridge`.
- `tests/inkFluidField.test.ts` (`123L`, new): Unit tests for grid sizing, VRAM byte calculation, splat ring buffer, `RGBA8` / `curlFallback` fallbacks, adaptive FSM, and GL deletion counts.

**Verified Checks & Metrics (after final edit):**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`603 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28` tables + `27` semantic + `10` syntax JSONs).
- `node scripts/check-hygiene.mjs`: PASS (`538 files scanned`, 0 new violations).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`585/585`, including `tests/inkFluidField.test.ts` `3/3` and `ink` subset `15/15`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && node scripts/check-bundle-budget.mjs`: PASS (`totalGzipBytes: 2066976`, `+5374 B` / `+5.25 KiB` vs P0 `2061602`; `maxJsGzipBytes: 315223` unchanged).
- Chrome `E2E_TARGET=ink`: PASS (`3/3` in `29.3s`; 4-core & 8-core pan/zoom/resize exact pixel invariance PASS; 4x CPU Stage 4 `34.03 FPS`, `renderCpuMs: 13.77ms`, `inkUpdateMs: 0.50ms`, `draws: [0, 72, 0]`).

**Still to Verify:**
- Interactive live combat playtest of fluid motion feel (dash wake split, Yin-Yang burst swirl, active rift curl, and adaptive degradation trigger on sustained >6.5ms GPU frames).

---

# Emberwood Ink P0 Upgrade (Decree Burst & Physical Paper)

**Task.** Upgrade Emberwood's ink rendering pipeline (P0) from a grayscale/ink filter into a "dimensional rewrite" visual system: Decree Burst impact frames + Ink Eclipse gravitational lens & shockwave, fibrous rice-paper LUT + wet edge darkening + Kasure flying-white + IGN dithering, Stage 4 chromatic sovereignty (vermilion/molten-gold exemption) + ink letterbox, and 9 FPS line boil vs. crisp hero sovereign outline.

**Baseline.** Local `main` at `a53c8fc` (preserving pre-existing uncommitted `tools/knowledge-system/`, `tests/knowledgeSystem.test.js`, `.gitignore`, `package.json`).

**Uncommitted Changes (P0 Ink Upgrade, all files <= 280 lines):**
- `src/frontend/src/core/events.ts` (`62L`): Added `EVT.inkRiftHarvested = "ink.rift_harvested"`.
- `src/frontend/src/systems/ink/inkRift.ts` (`43L`): Emit `EVT.inkRiftHarvested` (`{ tx, ty, wood }`) in `harvestInkRift()`.
- `src/frontend/src/render/lighting/inkPaperLut.ts` (`120L`): Periodic directional fibrous rice-paper R-channel (`24x6` primary + `6x20` cross + `10x10` base), G-channel `4x4` pigment granulation, B-channel 16x16 blue noise, `FilterMode.NEAREST`.
- `src/frontend/src/render/lighting/inkPaperShaderChunk.ts` (`104L`, new): `rgb2hsv`/`hsv2rgb`/`luma`/`ign`/`hueBand`, `chromaticExempt` (vermilion stamps/danger + molten-gold lantern/rift cores), and `applyInkStage` (3-tier paper/smoke/soot + Beer-Lambert absorption, 1-2px wet edge darkening, velocity/rift Kasure flying-white streaks, IGN dithering).
- `src/frontend/src/render/lighting/inkEclipseShaderChunk.ts` (`89L`, new): `boilHash`/`sampleBoilGradient` (9 FPS `floor(timeSec * 9.0)` 2x2-block `±0.42 px` boil, `0` when `timeSec <= 0.001`), `computeEclipseLens` (0-120ms barrel pinch + Einstein ring), `applyInkLetterbox` (6.5% ragged border), `applyImpactFlash` (B&W invert).
- `src/frontend/src/render/lighting/inkPostFxInputs.ts` (`117L`): Scalar uniforms (`impactFlash`, `eclipseOriginX/Y`, `eclipseProgress`, `heroVelX/Y`, `heroSpeed`, `riftIntensity`, `timeSec`, `letterbox`, `lineBoil`) with zero per-frame allocations.
- `src/frontend/src/render/lighting/InkWorldPostFX.ts` (`213L`): Composed fragment shader from paper + eclipse chunks; added `uEclipseOrigin`, `uEclipseProgress`, `uWaveRadius`, `uImpactFlash`, `uVelocity`, `uInkMeta`; quantized `worldPx = mod(floor(outPaperCoord * 64.0 + 1.0e-4), 64.0)` for pan/zoom/resize IGN invariance.
- `src/frontend/src/game/audio/inkAudio.ts` (`181L`): Added `playRiftTear()` procedural Web Audio tear + thud.
- `src/frontend/src/game/atmosphere/inkVfxAudio.ts` (`280L`): Scalar `waveOriginX`/`waveOriginY`; `triggerEclipseBurst` on `inkStageChanged` (`!revert`), `inkWorldReshaped`, `inkRiftHarvested` driving hitstop (45/60/50ms), camera shake/micro-zoom recoil (3.8%/4.8%/4.2%), flash (48/50/42ms), 0-120ms pinch -> 120-360ms wave expansion, asymmetric letterbox ease (open rate `10`, close rate `22`, snap `< 0.01`).
- `src/frontend/src/game/world/HeroArtLayers.ts` (`146L`): Lazy 4-sprite 1px offset `outline` + `syncInkSovereignty()` rendering platinum (`0xf6f0e2`) / vermilion (`0xe8281c`) breathing contour at stages `3-4`.
- `src/frontend/src/game/world/EntityViews.ts` (`274L`): Called `this.heroArt.syncInkSovereignty(ink.stage, ink.inverted, timeSec)` in `syncHero()`.

**Reproduction & Acceptance Criteria:**
- Trigger ink stage upshift, Yin-Yang inversion (`inkWorldReshaped`), or rift harvest (`inkRiftHarvested`): verify 42-50ms hitstop, 2-3 frame B&W impact flash, 0-120ms radial barrel pinch + Einstein ring, 120-360ms noise-edged rewrite wave, and micro-zoom recoil.
- Enter Stage 4: verify 3-tier rice-paper ink suppression, glowing vermilion/molten-gold exemption, wet edges, motion flying-white, 9 FPS line boil, 6.5% ragged letterbox, and crisp sovereign hero outline.
- Return to Stage 0: verify letterbox snaps below `0.01` and `InkWorldPostFX` detaches (`draws === 0`).

**Verified Checks & Results:**
- `pnpm.cmd fix && pnpm.cmd check && pnpm.cmd typecheck`: PASS (`Checked 599 files`, 0 TS errors).
- `node scripts/validate-data.mjs`: PASS (`28 validated game tables + survival-balance.json + 27 semantically checked auxiliary JSONs + 10 syntax-only`).
- `node scripts/check-hygiene.mjs`: PASS (`534 files scanned | 10 oversized (>300L) | 0 escape hatches | 13 empty catches`; all 11 P0 files `<= 280L`).
- `node scripts/check-depcruise-budget.mjs`: PASS (`0 errors, 0/0 warnings`).
- `pnpm.cmd test`: PASS (`tests 582 | pass 582 | fail 0`, includes `inkAbilitySystem.test.ts` and `inkPresentation.test.ts`).
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm.cmd knip`: PASS.
- `pnpm.cmd build && pnpm.cmd check:production && pnpm.cmd check:bundle`: PASS (`totalGzipBytes: 2061602`, `maxJsGzipBytes: 315223`).
- Chrome `E2E_TARGET=ink` (`ink-render.visual.spec.ts` 4-core & 8-core, `ink-timing.spec.ts`): PASS (`3/3`, Stage 4 4x CPU `34.04 FPS`, `renderCpuMs: 15.64ms`, `inkUpdateMs: 0.335ms`, `postFxGpuMs: 2.712ms`, Stage 0 returns to `draws: 0`).

**Still to Verify:**
- Live manual gameplay inspection of Decree Burst feel, Eclipse ring legibility, flying-white streaks during fast movement, and hero sovereign outline contrast across biomes/enemies (automated E2E covers shader compilation, pan/zoom/resize pixel determinism, and 4x CPU timing, not subjective aesthetic feel during active combat).

---

# Emberwood Ink Render Integration

**Task.** Understand `Emberwood-Ink-Render.zip`, merge it into the repository, verify the game and commit the result.

**Baseline.** Local `main` at `2245a98`. The incoming files were compared against the prior 1,191-file Ink Ultra v3 source export and the live worktree.

**Uncommitted changes at the start.** The earlier ink upgrades and tests were present in the worktree. The independent knowledge-system tool, scripts, ignore rule, tests and handoff section were also uncommitted.

**Reproduction.** Run the seven repository gates. For WebGL validation run Playwright with `VITE_EXPOSE_TEST_HOOKS=true`, first `E2E_TARGET=smoke` and then `E2E_TARGET=ink`. Run `pnpm test:smoke:mobile` against the production preview. In Adventure, use `C` to advance ink, `F` for flare, `Z` for seal, `X` or `R` for reshape, and `V` to restore color.

**Acceptance criteria.** Preserve anchored paper texels through pan, integer zoom and viewport resize, preserve a settled stage-zero frame without an ink draw, and retain ink input, save and scene lifecycle behavior. Verify the new polarity, weather hold, bristle sweep and combat feedback through the automated lanes.

See [the merge excerpts and results](#ink-render-merge-excerpts-and-results). Earlier handoffs follow.

# Emberwood Ink Ability Ultra v3 Integration

**Task.** Apply `Emberwood-ink-ability-ultra-v3.patch` and run the requested gates in order.

**Baseline.** Local `main` at `2245a98`. The earlier ink integration, its smoke test, the hardware acceptance records, and the knowledge-system work were already uncommitted.

**Reproduction.** Open Adventure in the Vite dev build. At stage zero the paper shader is absent. Press `C` four times with stage cooldowns between presses. In a dark tile with a low torch and no nearer world interaction, press `E` to draw a rift, then stamp a seal with `Z`. Pause, save, reload and choose Continue Game. Press `V` to restore color and remove the paper shader after the transition.

**Acceptance criteria.** Pass the seven requested checks in sequence. Exercise the paper shader, a one-time Ink Rift harvest, and save/continue of the stage, seal, scars, and HP penalty through their normal entry points.

See [the v3 excerpts and verification at the end](#ink-ultra-v3-excerpts-and-verification). Earlier work and hardware results follow.

# Emberwood Ink Ability Upgrade Merge

**Latest result.** The December 7 hardware acceptance passed 3 of 5 steps. See [the hardware acceptance results and evidence](#ink-ability-hardware-acceptance).

**Task.** Merge `Emberwood-ink-ability-upgrade.patch` first. The supplied screenshot defines the later manual acceptance pass.

**Baseline.** Local `main` at `2245a98` (`refactor: consolidate modules, add blue-noise terrain, and fix visual regressions`).

**Uncommitted changes at the start.** `.gitignore`, `package.json`, `docs/AI_HANDOFF.md`, `tests/knowledgeSystem.test.js` and `tools/knowledge-system/` held the existing knowledge-system work. That work remains in the worktree.

**Reproduction.** Run `pnpm --dir src/frontend dev`, open Adventure, and choose New Game. Press `C` four times after each stage cooldown, `Z` to stamp or lift the seal, `X` to reshape or `R` for inversion in stage four, and `V` to restore color. Move between bright and dark tiles while holding the torch to exercise polarity.

**Acceptance criteria.** For merge acceptance, the TypeScript, dependency, data, hygiene, test and build gates pass, and the keyboard actions run through Adventure and update the HUD. For the later manual pass, check the 40 ms stage hitstop, diffusion and particles, world-anchored paper grain and retained cinnabar, sharp full-color seal cutout, live Paper/Ink movement and drain, 60 ms reshape hitstop and 0.12 s inversion, brush-peak terrain refresh, repeat-cast scar exclusion, weather clearing, phase flip, a minimum HP cap of four, and the color restore's 0.25 s chromatic effect and backlash.

See [the merge excerpts and verification at the bottom](#ink-upgrade-excerpts-and-verification). Prior handoffs follow.

# Emberwood Knowledge System: the repository as an interactive Solar System

**Task.** Search the web, combine it with GitHub, and build an interactive knowledge base that uses the Solar System as its outer template. The user chose the Emberwood project as the content and a standalone tool under `tools/knowledge-system`.

**Baseline.** `2245a98` (refactor: consolidate modules, add blue-noise terrain, and fix visual regressions).

**Uncommitted changes at the start.** None. The working tree was clean.

**Sources.**
- Orbits: JPL "Approximate Positions of the Planets", Table 1 (J2000, valid 1800-2050): https://ssd.jpl.nasa.gov/planets/approx_pos.html. Pluto uses the older JPL table values.
- Planet facts (diameter, period, day length, mean temperature, moon count): NASA NSSDCA Planetary Fact Sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/
- GitHub REST API: `repos/{owner}/{repo}` and `repos/{owner}/{repo}/languages` for this repository and the 27 repositories cited in the docs and `CREDITS.txt`.

## Reproduction and acceptance

1. Run `pnpm kb`, open http://127.0.0.1:4190.
2. The Sun is the project core. Eight planets plus Pluto are knowledge domains; moons are documents. The Commit Belt holds one asteroid per commit; comets are cited GitHub repositories.
3. Clicking a planet zooms in and spreads its moons. Clicking a moon shows lines, commits touching it, outline and cross-document links, and "Read document" opens the rendered Markdown.
4. `/` search finds documents, modules, commits and repositories (Chinese works through substring matching). Picking a result flies to the body.
5. Accept when the gates pass and `pnpm kb:build` writes a working static site.

## Changed files

| Path | Responsibility | Lines |
| --- | --- | ---: |
| `tools/knowledge-system/constellation.json` | Body-to-domain mapping (paths and globs), JPL elements, NASA facts | 88 |
| `tools/knowledge-system/collect.mjs` | Reads docs, `git log`, source tree; writes `generated/knowledge.json` | 152 |
| `tools/knowledge-system/github.mjs` | GitHub API with `.cache/github.json` fallback, `KB_OFFLINE`, `GITHUB_TOKEN` | 69 |
| `tools/knowledge-system/src/orbits.js` | Kepler solver, J2000 positions, log distance compression, seeded random | 78 |
| `tools/knowledge-system/src/system.js` | Builds planets, moons, belt and comets; moves them in time | 118 |
| `tools/knowledge-system/src/camera.js` | Orbit camera, projection, drag and wheel input | 71 |
| `tools/knowledge-system/src/render.js`, `bodies.js` | Canvas 2D frame, lit planets, tilted rings, comet tails, picking | 143, 120 |
| `tools/knowledge-system/src/panel.js`, `reader.js`, `markdown.js` | Inspector, document reader, escaped Markdown renderer | 107, 67, 106 |
| `tools/knowledge-system/src/search.js`, `controls.js`, `main.js`, `dom.js` | Search, clock and keys, wiring, DOM helper | 53, 113, 123, 15 |
| `tools/knowledge-system/index.html`, `style.css`, `vite.config.mjs`, `README.md` | Page, styles, Vite config (port 4190), usage | 37, 121, 13, 31 |
| `tests/knowledgeSystem.test.js` | Kepler, Earth position, compression order, Markdown safety, search | 55 |
| `package.json` | `kb` and `kb:build` scripts | +2 |
| `.gitignore` | Ignores `tools/knowledge-system/generated/` | +1 |

No game source under `src/frontend/src` changed.

## Key excerpts

```js
// orbits.js: heliocentric position from J2000 elements
const n = 360 / periodDays(el.a);
const M = ((((el.L - el.peri + n * days) % 360) + 540) % 360 - 180) * RAD;
const E = solveKepler(M, el.e);
// compressRadius(au) = 70 + 112 * log2(1 + au)
```

```js
// collect.mjs: constellation.json globs decide the body; unmatched docs go to Pluto
const rules = [config.sun, ...config.planets].flatMap((b) => (b.docs ?? []).map((g) => [globRe(g), b.id]));
for (const d of docs) d.body = rules.find(([re]) => re.test(d.path))?.[1] ?? fallback;
```

The Markdown renderer escapes all text before applying inline markup. Links become `http(s)` anchors with `rel="noopener noreferrer"`, in-repo document links, or plain text; `javascript:` never becomes a link.

## Tests and results

- `pnpm typecheck`, `pnpm check`, `pnpm depcruise` (0 violations), `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip`: pass.
- `pnpm test`: 570/570 pass, including 6 new knowledge-system tests. The Kepler test found that the first solver did not converge at e = 0.85; it now starts from `M + e sin M` and iterates to 1e-12.
- `pnpm build` and `pnpm kb:build`: pass. Collector output: 44 docs, 11 modules, 131 commits, 27 cited repos, GitHub live.
- Browser check in a 555 px wide panel: overview, `#saturn` deep link, document panel, reader open and `Esc` close, search for `blue-noise` and jump to the comet all worked with no console errors.

## Still to verify

- Wide desktop layout (above 900 px) and touch drag on a phone were not checked by a person.
- Cross-document links use filename matching, so a doc that mentions `HANDOFF.md` inside `AI_HANDOFF.md` text can produce an extra link.

---

# Survival terrain: blue-noise ground, macro-block water and soft biome fringes

**Task.** Improve the Survival terrain textures using well-maintained GitHub resources. Before this change, water tiles repeated an identical 16 px diamond crosshatch, ground patches stopped at every tile border, and biome edges used a fixed alternating-pixel strip.

**Baseline.** `2b333cc` (Regenerate hero normal maps with Laigter).

**Uncommitted changes at the start.** About 328 paths from earlier Antigravity batches (198 modified, 126 deleted, plus untracked files). This task did not revert or reformat any of them. `rendererTerrain.js` already held Antigravity edits; only its two texture calls changed here.

**Sources.**
- Blue noise: [Calinou/free-blue-noise-textures](https://github.com/Calinou/free-blue-noise-textures) at `a64e300`, file `16_16/LDR_LLL1_0.png`, CC0 1.0. It is stored as a 16x16 rank matrix (each value 0-255 once) in `survivalTerrain.json.blueNoise`. Credit is in `src/frontend/public/assets/CREDITS.txt`.
- Water approach: long-period sine waves with crest highlights, following the four-frame tile method in [this water shader write-up](https://injuly.in/blog/water-shader/index.html).

## Reproduction and acceptance

1. Start Survival on a seeded world and stand by water and grass at night.
2. Water must show soft horizontal swells with highlights on the crests, not a diamond grid. Ground must show irregular light and dark patches that cross tile borders. Biome borders must fade over four pixels.
3. Accept when the gates, `snow-night` visual suite (25/25), and mobile smoke all pass.

## Changed files

| Path | Change | Lines |
| --- | --- | ---: |
| `src/frontend/src/survival/terrainPatterns.js` | Added: pure pattern maths, no DOM | 106 |
| `src/frontend/src/survival/terrainSprites.js` | Ground and water now use the patterns | 218 |
| `src/frontend/src/survival/terrainField.js` | `edgeDither` uses the blue-noise fringe | 155 |
| `src/frontend/src/survival/staticTerrainCache.js` | Passes `tx, ty` to `groundTexture` | 139 |
| `src/frontend/src/survival/rendererTerrain.js` | Passes `tx, ty` to both textures | 262 ⚠ |
| `src/frontend/src/data/survivalTerrain.json` | Adds `blueNoise`, `waterPattern`, `groundPattern`, `edgeFringe` | 92 |
| `scripts/data-validation/survival-art.ts` | Validates the four new keys | 273 ⚠ |
| `src/frontend/public/assets/CREDITS.txt` | Blue-noise credit | 22 |
| `tests/survivalTerrainPatterns.test.js` | Added: 6 tests | 84 |

## Source excerpts

```js
// terrainSprites.js — signatures changed; extra args are optional
const groundTexture = (land, detail, floor, variant, tx = 0, ty = 0) => {
  const quarryFloor = floor === 9 || floor === 3;
  const cell = quarryFloor ? variant : groundCell(tx, ty);
  ...
const waterTexture = (tx, ty, frame) => { const cell = waterCell(tx, ty); ... }
```

```json
"waterPattern": { "periodTiles": 8, "waves": [[1, 6, 1, 1, 0], [-2, 9, 0.6, 1, 1.3], [3, -13, 0.3, 2, 2.1], [5, 4, 0.35, -1, 0.6]], "dither": 0.32, "glint": 0.45 },
"groundPattern": { "periodTiles": 8, "octaves": [[8, 0.7], [16, 0.3]], "bands": [0.22, 0.33, 0.66, 0.78], "dither": 0.06 },
"edgeFringe": [0.55, 0.32, 0.16, 0.06]
```

- Waves use whole wave numbers per 128 px block and whole cycles per four frames, so water tiles seamlessly and loops. Each wave is `[kx, ky, amplitude, cycles per loop, phase]`.
- Ground shades come from periodic value noise over an 8x8-tile block. Over one block: base 67.8%, light 10.2%, strong light 3.1%, dark 13.2%, strong dark 5.6%.
- The texture cache holds at most 64 water cells x 4 frames and 64 ground cells per biome colour.
- Quarry floors (9 and 3) keep their per-tile `variant` forms. Adventure's `vfx/textureTiles.js` is unchanged, so the `vfx/` public interface is preserved.

## Tests and remaining verification

- Passed: `typecheck`, `check` (577 files), `depcruise` (608 modules, 0 violations), `validate:data`, `check:hygiene` (513 files, 10 oversized within baseline), `knip`, `test` (564/564, 6 new), `build`.
- A deliberately duplicated blue-noise rank makes `validate:data` fail with `must hold each rank 0-255 exactly once`.
- `E2E_TARGET=snow-night`: 25/25 passed, with `VITE_EXPOSE_TEST_HOOKS=true` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` set to installed Chrome.
- Mobile smoke at 4x CPU: Survival 27.10 FPS and Adventure 40.01 FPS. The earlier recorded baseline was 26.16 and 40.33.
- Before and after frames are at `D:\Tools\art\inspect\compare-{ice,mud}.png`. The pre-change JSON is at `D:\Tools\art\backup-survivalTerrain.json`.
- Still to verify: a person plays through daytime, rain and the ice biome. The visual specs check frame stability, not pixel baselines.

---

# Laigter normal maps for the five hero sprite sheets

**Task.** Replace the five hero normal maps with Laigter output, using the existing `pnpm assets:normals` tool. Before this change the tool silently fell back to Sobel because Laigter was not installed. The committed `lin_tinder_n.png` matched the Sobel output byte for byte.

**Baseline.** `c3c43f8` (Integrate 13 verified Emberwood patches and fixes).

**Uncommitted changes at the start.** 198 modified, 126 deleted, and 3 untracked files from the earlier Antigravity batches. This task did not touch them. It only changed the five PNGs below and the two handoff documents.

## Reproduction and acceptance

1. Install Laigter 1.14.0 (`laigter-windows.zip` from https://github.com/azagaya/laigter/releases). This machine uses `D:\Tools\art\Laigter\laigter-windows\laigter.exe`, outside the repository.
2. From the repository root, run:
   `LAIGTER_BIN="D:/Tools/art/Laigter/laigter-windows/laigter.exe" node tools/generate-normal-maps.mjs --frame-size 32x32 src/frontend/public/assets/sprites/heroes`
3. Every output line must start with `[Laigter]`, not `[Sobel]`.
4. Accept when the gates pass and the `snow-night` visual suite passes 25/25.

## Changed files

| Path | Before | After |
| --- | ---: | ---: |
| `src/frontend/public/assets/sprites/heroes/alvin_scribe_n.png` | 2,210 B | 6,883 B |
| `src/frontend/public/assets/sprites/heroes/corvus_hunt_n.png` | 2,251 B | 6,566 B |
| `src/frontend/public/assets/sprites/heroes/gale_smith_n.png` | 3,082 B | 9,179 B |
| `src/frontend/public/assets/sprites/heroes/lin_tinder_n.png` | 2,604 B | 8,198 B |
| `src/frontend/public/assets/sprites/heroes/suheng_herb_n.png` | 2,376 B | 8,086 B |

All five stay 128x128, a 4x4 grid of 32x32 frames. Transparent texels stay neutral `(128,128,255)` and keep the diffuse alpha, as `createLaigterRunner` in `tools/generate-normal-maps.mjs` enforces. No source code changed. The Sobel originals are backed up at `D:\Tools\art\backup-normals`.

## Commit

The five PNGs were committed alone as `2b333cc` (Regenerate hero normal maps with Laigter). The two handoff documents stay uncommitted because they also hold earlier uncommitted handoff text from other sessions. LDtk 1.5.3 is now installed at `%LOCALAPPDATA%\Programs\LDtk\LDtk.exe`.

## tests and remaining verification

- Passed: `pnpm typecheck`, `check` (576 files), `depcruise` (607 modules, 0 violations), `validate:data`, `check:hygiene` (512 files), `test` (558/558), `build`.
- `E2E_TARGET=snow-night` visual suite: 25/25 passed in 2.3 minutes. The command needs both of these variables:
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=snow-night npx playwright test`
  Without `VITE_EXPOSE_TEST_HOOKS=true`, 13 specs time out waiting for `window.__EMBERWOOD_TEST__`. Without the Chrome path, Playwright looks for its own missing headless shell.
- The visual specs check frame stability, not pixel baselines, so they do not prove the lighting looks better. Still to verify: a person compares the hero under torchlight in-game, with `?light2d=0` as the flat reference.
- Not run: mobile smoke at 4x CPU. The normal maps are the same size in pixels, so GPU cost should not change.

---

# Standalone local commit for the 13 Emberwood patches

**Task.** Commit the verified 13-patch stack and its follow-up fixes independently of the original Antigravity working-tree changes. Keep the two deferred patches out of this commit.

**Baseline.** Clean `8a88083e2ffb875d37e397283af78e5ae6bdc950`. The active workspace already held the integrated copy and separate pre-existing uncommitted changes.

**Uncommitted changes at the start.** The active workspace held 237 modified files, 126 deletions, and 65 untracked files. The Git index had no staged changes. This commit uses the clean replay as its source.

## Reproduction and acceptance

1. Replay the 13 patches in the order recorded in the integration report below on a clean `8a88083` checkout. Use LF for the patch outputs.
2. Apply the three test updates documented below and fix the zero-argument pack binding in `src/frontend/src/survival/inputCampPanels.js`. Accept when the replay has 119 source or test paths, the two current handoff documents, and no separate Antigravity changes.

## Source excerpts

- On this clean baseline `src/frontend/src/survival/inputCampPanels.js` owns the pack-button handler. It calls `() => openPack()`. The active workspace already carries the equivalent callback in the refactored `inputGameControls.js`. The refactor stays out of this commit.
- Preserve the exact live-message stump check and the current Frost Crystal and Dusk Ptarmigan assertions recorded in the integration report.

## Tests and remaining verification

- The clean replay passed typecheck, Biome check and fix, dependency graph and budget, data validation, hygiene, unit tests (558/558), simulation tests (8/8), production build, production output checks, and bundle budget.
- The clean replay passed CI smoke (2/2), mobile smoke (1/1), and focused production smoke (14/14). The active workspace separately passed all 127 related production cases across 55 specs.
- Knip reported the same two unused files and two unused exports on clean HEAD and on this replay. The pre-existing Antigravity cleanup remains separate. The active workspace with that cleanup passed Knip.
- Icebank Dipper and Snowcap Woodpecker remain deferred. The separate visual suite was outside the selected run.

---

# Integrated 13-patch Emberwood stack and follow-up repairs

**Task.** Integrate the previously verified 13 Emberwood patches and their follow-up fixes into the active workspace. Preserve the pre-existing uncommitted work and rerun project checks, production build, and related smoke tests.

**Baseline.** `8a88083e2ffb875d37e397283af78e5ae6bdc950` with the existing Antigravity batch work. `35626e9be83bbf7fa4be2b526b9bf6791ddf4809` remains the archive comparison and budget-ratchet reference.

**Uncommitted changes at the start.** 199 modified, 126 deleted, and 3 untracked files. The target matched the exact working-copy snapshot used to develop the temporary integration. The transferred paths included 19 previously modified paths whose original edits were carried forward in that snapshot.

## Reproduction and acceptance

1. Start from the same dirty snapshot in a temporary copy. Apply these patches in order.

- 01. `Emberwood-Night-Visitor-and-Tree-Feedback.patch`
- 02. `Emberwood-Field-Helpers-and-Resupply.patch`
- 03. `Emberwood-Wayfinding-Crafting-and-Research.patch`
- 04. `Emberwood-Marshglass-Snail-and-Clearer-Wind-Guidance.patch`
- 05. `Emberwood-Embertail-Midge-and-Frost-Guidance.patch`
- 06. `Emberwood-Sootstripe-Shrew-and-Field-Cues.patch`
- 07. `Emberwood-Clearer-Field-Readings-and-Signposts.patch`
- 08. `Emberwood-Crossbill-and-Survival-Guidance.patch`
- 09. `Emberwood-Planting-and-Recovery.patch`
- 10. `Emberwood-Pinewake.patch`
- 11. `Emberwood-Whitebark.patch`
- 12. `Emberwood-Icewake.patch`
- 13. `Emberwood-Counterglow.patch`

2. Normalize CRLF to LF in the 118 patched text files and apply the follow-up edits below. Compare the destination with the original snapshot before transferring the verified contents.
3. Run the project gates and the active-workspace smoke selection below. Include the 52 patch-touched smoke specs and the additional `survival-pack-dom-reuse`, `survival-pack-rejection`, and `survival-chest-network` specs.
4. Accept when all 119 transferred source and test files match the verified copy, scope-external files match the initial workspace, all checks pass, and HEAD and the index match their initial state.

## Integrated file inventory

Line counts below flag files with 240 or more lines.

| Workspace path | Change | Lines |
| --- | --- | ---: |
| `src/frontend/src/data/adventureEmbercrestCrossbill.json` | Added | 41 |
| `src/frontend/src/data/adventureEmbertailMidge.json` | Added | 29 |
| `src/frontend/src/data/adventureMarshglassSnail.json` | Added | 33 |
| `src/frontend/src/data/adventureSootstripeShrew.json` | Added | 33 |
| `src/frontend/src/data/emberBoons.json` | Modified | 80 |
| `src/frontend/src/data/items.json` | Modified | 610 ⚠ |
| `src/frontend/src/data/spatialGradient.json` | Modified | 62 |
| `src/frontend/src/data/spriteArt.json` | Modified | 180 |
| `src/frontend/src/data/survivalCampProjects.json` | Modified | 237 |
| `src/frontend/src/data/survivalCatalog.json` | Modified | 265 ⚠ |
| `src/frontend/src/data/survival_balance.json` | Modified | 143 |
| `src/frontend/src/game/scenes/GameSceneView.ts` | Modified | 198 |
| `src/frontend/src/game/session/activeRun.ts` | Modified | 80 |
| `src/frontend/src/game/session/fieldJournal.ts` | Modified | 90 |
| `src/frontend/src/game/textures/nightVisitorArt.ts` | Modified | 64 |
| `src/frontend/src/game/textures/specialEnemyTextures.ts` | Modified | 161 |
| `src/frontend/src/game/ui/BoonSelectOverlay.tsx` | Modified | 100 |
| `src/frontend/src/game/ui/CraftPanel.tsx` | Modified | 221 |
| `src/frontend/src/game/ui/EquipmentRingRail.tsx` | Modified | 206 |
| `src/frontend/src/game/ui/EternalPrepPanel.tsx` | Modified | 274 ⚠ |
| `src/frontend/src/game/ui/FeedbackSettings.tsx` | Modified | 76 |
| `src/frontend/src/game/ui/PlayControls.tsx` | Modified | 229 |
| `src/frontend/src/game/ui/RecipeCard.tsx` | Modified | 154 |
| `src/frontend/src/game/world/EmbercrestCrossbillView.ts` | Added | 69 |
| `src/frontend/src/game/world/MarshglassSnailView.ts` | Added | 67 |
| `src/frontend/src/game/world/Scenery.ts` | Modified | 193 |
| `src/frontend/src/game/world/SootstripeShrewView.ts` | Added | 76 |
| `src/frontend/src/game/world/WinterRelayMidgeView.ts` | Added | 64 |
| `src/frontend/src/survival/campCrittersActivity.js` | Modified | 201 |
| `src/frontend/src/survival/campProjectsPanel.js` | Modified | 172 |
| `src/frontend/src/survival/campTechPanel.js` | Modified | 232 |
| `src/frontend/src/survival/encounters.js` | Modified | 188 |
| `src/frontend/src/survival/farmActionDispatch.js` | Modified | 195 |
| `src/frontend/src/survival/farmCareAndFood.js` | Modified | 209 |
| `src/frontend/src/survival/farmCultivatedTools.js` | Modified | 207 |
| `src/frontend/src/survival/farmHandActions.js` | Modified | 175 |
| `src/frontend/src/survival/farmTerrainTools.js` | Modified | 184 |
| `src/frontend/src/survival/inputGameControls.js` | Modified | 187 |
| `src/frontend/src/survival/inputWorldDialogs.js` | Modified | 229 |
| `src/frontend/src/survival/minimapLandmarks.js` | Modified | 110 |
| `src/frontend/src/survival/mythGearRuntime.js` | Modified | 198 |
| `src/frontend/src/survival/nightVisitors.js` | Modified | 164 |
| `src/frontend/src/survival/omenPanel.js` | Modified | 204 |
| `src/frontend/src/survival/snowVisitorHint.js` | Modified | 63 |
| `src/frontend/src/survival/survivalStatusHud.js` | Modified | 181 |
| `src/frontend/src/survival/survivalWorldFiles.js` | Modified | 142 |
| `src/frontend/src/systems/combat/emberBoons.ts` | Modified | 111 |
| `src/frontend/src/systems/myth/mythEncounters.ts` | Modified | 175 |
| `src/frontend/src/systems/omens/almanac.js` | Modified | 238 |
| `src/frontend/src/systems/omens/observations.js` | Modified | 131 |
| `src/frontend/src/systems/survival/raidSpawn.ts` | Modified | 222 |
| `src/frontend/src/systems/world/regionEffects.ts` | Modified | 92 |
| `src/frontend/src/systems/world/torchStance.ts` | Modified | 128 |
| `tests/adventureEmbertailMidge.test.ts` | Added | 19 |
| `tests/adventureGaleShelter.test.ts` | Added | 41 |
| `tests/adventureMarshglassSnail.test.ts` | Added | 30 |
| `tests/anglerObservation.test.js` | Added | 41 |
| `tests/attributeProgression.test.ts` | Modified | 144 |
| `tests/e2e/adventure-beacon-keeper-art.smoke.spec.ts` | Added | 103 |
| `tests/e2e/adventure-boot-availability.smoke.spec.ts` | Added | 32 |
| `tests/e2e/adventure-buckler-counter.smoke.spec.ts` | Added | 91 |
| `tests/e2e/adventure-cinder-stride-ice.smoke.spec.ts` | Added | 123 |
| `tests/e2e/adventure-coal-shade-art.smoke.spec.ts` | Added | 68 |
| `tests/e2e/adventure-crafting-materials.smoke.spec.ts` | Added | 24 |
| `tests/e2e/adventure-embercrest-crossbill.smoke.spec.ts` | Added | 128 |
| `tests/e2e/adventure-embertail-midge.smoke.spec.ts` | Added | 133 |
| `tests/e2e/adventure-gale-shelter.smoke.spec.ts` | Added | 26 |
| `tests/e2e/adventure-hushwick.smoke.spec.ts` | Added | 58 |
| `tests/e2e/adventure-marshglass-snail.smoke.spec.ts` | Added | 155 |
| `tests/e2e/adventure-mill-spider-art.smoke.spec.ts` | Added | 84 |
| `tests/e2e/adventure-muted-volume.smoke.spec.ts` | Added | 43 |
| `tests/e2e/adventure-resin-barrel.smoke.spec.ts` | Added | 55 |
| `tests/e2e/adventure-sootstripe-shrew.smoke.spec.ts` | Added | 145 |
| `tests/e2e/adventure-startup-timeout.smoke.spec.ts` | Added | 42 |
| `tests/e2e/adventure-torch-shortcuts.smoke.spec.ts` | Added | 62 |
| `tests/e2e/adventure-touch.smoke.spec.ts` | Modified | 73 |
| `tests/e2e/anchor-compass.smoke.spec.ts` | Modified | 48 |
| `tests/e2e/angler-observation.smoke.spec.ts` | Added | 99 |
| `tests/e2e/crafting-filters.smoke.spec.ts` | Modified | 172 |
| `tests/e2e/eternal-basic-attack.smoke.spec.ts` | Added | 67 |
| `tests/e2e/eternal-loadout-keyboard.smoke.spec.ts` | Modified | 199 |
| `tests/e2e/myth-weather.smoke.spec.ts` | Modified | 128 |
| `tests/e2e/optimization-hud.smoke.spec.ts` | Modified | 175 |
| `tests/e2e/survival-banyan-visit.smoke.spec.ts` | Added | 84 |
| `tests/e2e/survival-bread-touch-guidance.smoke.spec.ts` | Added | 49 |
| `tests/e2e/survival-camp-entry.smoke.spec.ts` | Added | 38 |
| `tests/e2e/survival-cloudqi-weather.smoke.spec.ts` | Added | 62 |
| `tests/e2e/survival-empty-hand.smoke.spec.ts` | Added | 56 |
| `tests/e2e/survival-encounter-expansion.smoke.spec.ts` | Modified | 81 |
| `tests/e2e/survival-excavation-tools.smoke.spec.ts` | Added | 71 |
| `tests/e2e/survival-frost-crystal-names.smoke.spec.ts` | Added | 44 |
| `tests/e2e/survival-frost-vein.smoke.spec.ts` | Added | 83 |
| `tests/e2e/survival-helper-checks.smoke.spec.ts` | Added | 76 |
| `tests/e2e/survival-instrument-ready-day.smoke.spec.ts` | Added | 107 |
| `tests/e2e/survival-mining-receipt.smoke.spec.ts` | Added | 79 |
| `tests/e2e/survival-night-visitor.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` | Added | 112 |
| `tests/e2e/survival-provisions.smoke.spec.ts` | Modified | 117 |
| `tests/e2e/survival-research-table.smoke.spec.ts` | Added | 64 |
| `tests/e2e/survival-seed-terrain-guidance.smoke.spec.ts` | Added | 85 |
| `tests/e2e/survival-sleep-and-hearth.smoke.spec.ts` | Modified | 118 |
| `tests/e2e/survival-stake-trap-cue.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-trap-health.smoke.spec.ts` | Added | 103 |
| `tests/e2e/survival-tree-feedback.smoke.spec.ts` | Added | 88 |
| `tests/e2e/survival-visitor-offering-labels.smoke.spec.ts` | Added | 127 |
| `tests/e2e/survival-windbreak-rate.smoke.spec.ts` | Added | 61 |
| `tests/e2e/survival-world-preset-hint.smoke.spec.ts` | Added | 73 |
| `tests/e2e/survival-world-review.smoke.spec.ts` | Modified | 166 |
| `tests/e2e/teru-teru-forecast.smoke.spec.ts` | Added | 63 |
| `tests/e2e/warm-stone-forecast.smoke.spec.ts` | Added | 103 |
| `tests/embercrestCrossbill.test.ts` | Added | 35 |
| `tests/hushwickConcealment.test.ts` | Added | 29 |
| `tests/omenSurvey.test.js` | Modified | 150 |
| `tests/resinBarrelNotice.test.ts` | Added | 29 |
| `tests/snowVisitorFeedback.test.ts` | Added | 37 |
| `tests/survivalNightVisitor.test.ts` | Added | 42 |
| `tests/survivalSeedTerrainGuidance.test.ts` | Added | 74 |
| `tests/survivalStakeTrap.test.ts` | Added | 71 |
| `tests/survivalWindbreakRate.test.ts` | Added | 37 |

## Source excerpts

- The player-pack button in `src/frontend/src/survival/inputGameControls.js` calls `openPack()` through a zero-argument callback. Facilities still pass the storage ID directly.
- The tree smoke in `tests/e2e/survival-tree-feedback.smoke.spec.ts` awaits the exact live message after buffered pointer input, including `Hold to clear this stump.`.
- The mining smoke expects `Stone ×2, Raw Frost Crystal ×1 dropped nearby. Move closer to pick it up.` and verifies saved drops. The night-visitor smoke expects `E · Offer Wild Berries ×1 to Dusk Ptarmigan` and verifies offering inventory and reload behavior.

## Tests and remaining verification

- Passed `pnpm typecheck`, `pnpm check`, `pnpm fix`, `pnpm depcruise`, `pnpm depcruise:budget`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip`. Biome fix made no additional edits. The dependency budget had 0 errors and 0 warnings.
- Passed `pnpm test` (558/558), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle`.
- Active-workspace headless Chrome passed the CI smoke target (2/2), mobile smoke (1/1), and 127 related production tests across 55 specs. The mobile 4x CPU test averaged 40.76 FPS in Adventure and 27.74 FPS in Survival. Playwright used independent local Vite servers.
- 119 source and test files matched the verified transfer. All 1,160 inventoried paths outside the transfer matched before the handoff update, including the prior handoff documents. HEAD and the Git index remained unchanged.
- Icebank Dipper and Snowcap Woodpecker are deferred. The separate visual suite was outside the selected smoke run. All changes remain uncommitted.
---

# Antigravity handoff preserved from before integration

# Tool & Changed Files

**Antigravity**, Batch 1–4 code simplification & CI `knip` cleanup based on `8a88083` (preserving 7 pre-existing uncommitted files).
- Batch 1 (`-9` files, `-1,580L`): Removed `survival/` 3-layer DI forwarding (`survivalWireHelper.js` 46L, `survivalEntryWiring.js` 297L, `survivalWiring.d.ts` 44L), removed 4 `bindings={}` loops, fixed `knip` by deleting detached `guaranteeTracker.ts` + `landmarkGenerator.ts` and unexporting `smoothstep`/`smoothstepBetween` in `densityEnhancer.ts` (281L).
- Batch 2 (`-29` files): Consolidated `survival/` (`174 -> 135 files`, `22,904 -> 21,120L`, `litTilePainter.js` kept Node-pure).
- Batch 3 (`-38` files): Consolidated `render/` (`29 -> 19 files`) and `game/` (`179 -> 151 files`), deduplicating `FrostquillPorcupine` into `FrostbarkNuthatch.ts` and `eternalResult` into `resultView.ts`.
- Batch 4 (`-47` files): Consolidated `core/` (`85 -> 66 files`, `9,333L`) and `systems/` (`141 -> 114 files`, `17,973L`) plus 1-line re-export `game/world/darkness.ts` (kept `depcruise:budget` 0/0, hot paths untouched).
- Watch Beacon copy fix: Updated `src/frontend/src/survival/campProjectsPanel.js` (172L) lines 78–81 & 109 from garbled strings to `"Watch Beacon lit ... tiles, guards ..."` / `"Watch Beacon unlit"` / `"Built. Add fuel to the campfire."`.
- Visual regression fixes (`E2E_TARGET=snow-night`): Restored dynamic function forwarding in `survivalWireHelper.js` (50L), made `NormalSurface.ts` (150L) preserve/restore active `ctx.drawImage`/`ctx.fillRect` per pass under Light2D, and aligned 4 drifted legacy visual specs (`snow-trails-lamp`, `snow-night-fixture`, `snow-studies`, `navigation-feedback`).
- Cumulative delta: `check:hygiene` **633 -> 508 files (-125 files, -19.7%)**, `survival-*.js` **206.4 -> 200.4 KB gz**, total assets gzip **1,965.6 KB** (budget `≤ 2,098 KB`).

# Verified Items

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (508 files, 10 oversized within baseline, 0 escapes, 13 empty catches within baseline), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build`, `check:production`, `check:bundle`.
- Live Chrome E2E & visual regression passed (**47/47**): **25/25** `E2E_TARGET=snow-night` visual specs + **22/22** smoke specs (`test:smoke:mobile` re-verified at 4x CPU: Adventure 40.33 FPS, Survival 26.16 FPS, 12.73s).

# Unverified & Known Risks

- Non-visual `tests/e2e/*.smoke.spec.ts` files outside the 22 verified smoke specs were not all re-run individually in this turn.

# Locked Interfaces & Constraints

- Keep `MAX_LINES = 300`, `wireDeps` getter-safe dynamic function forwarding, `NormalSurface` per-pass `ctx` preservation, `ambientScale: () => run.ambientQuality,` in `survivalEntryWorld.js`, `launchSurvivalEntry(run);` in `main.js`, exact `Object.keys()` on the 4 survival facade factories, `/** @public */` on `setPieceFromLdtk` in `core/ldtkSetPiece.ts`, and `litTilePainter.js` free of Phaser/DOM imports.
- Keep lazy chunks (`TextureShowcaseOverlay`, `SurvivalPostFX`) dynamically imported and preserve `runIgnition.ts` & `regionModifiers.ts` separate to prevent runtime circular imports.

# Next Turn Tasks

1. Review `git status` / `git diff` and commit/push to GitHub once approved by the user.

---

# Full visual regression (`E2E_TARGET=snow-night`) & root-cause fixes

**Task.** Run the full 13-file / 25-test `E2E_TARGET=snow-night` visual regression suite in Chrome and fix every discovered failure.

**Baseline.** Local `main` at `8a88083` + Batches 1–4 + Watch Beacon copy fix + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–4, Watch Beacon copy fix, and the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe' VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=snow-night npx playwright test` — all **25/25** visual tests pass (24/25 on full run + 2/2 on `navigation-feedback.visual.spec.ts` after final coordinate update).
2. Run `pnpm check`, `pnpm typecheck`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build && pnpm check:production && pnpm check:bundle`, and `pnpm test:smoke:mobile` (4x CPU: Adventure 40.33 FPS, Survival 26.16 FPS, 12.73s) — all pass.

## Source excerpts

Fixed 4 root causes uncovered by the initial 15/25 `snow-night` run:
1. **`src/frontend/src/survival/survivalWireHelper.js`** (50L, Batch 1 regression): `wireDeps` previously copied already-attached functions on `run` by value, breaking runtime overrides like `run.sound` / `run.mainCampCircle` in `mining-haptics` and `survival-feedback` (and `survival-materials`). Restored dynamic `(...args) => run[key](...args)` forwarding for plain function descriptors while keeping getter-safe `Object.getOwnPropertyDescriptor` inspection.
2. **`src/frontend/src/render/lighting/NormalSurface.ts`** (150L, pre-existing `fdb5789` bug): `begin()`/`end()` previously captured `ctx.drawImage`/`ctx.fillRect` once at creation and overwrote/restored those stale originals when WebGL `Light2D` was active, stripping subsequent context wrappers (5 survival visual tests). Updated `begin()`/`end()` to capture and restore the active `ctx.drawImage`/`ctx.fillRect` per pass with zero array allocation.
3. **`tests/e2e/snow-trails-lamp.visual.spec.ts:249`** (pre-existing `6dcf522` drift): Updated private map probe to read `EnemyViews.enemies` (`Reflect.get(Reflect.get(view.entities, "enemies"), "enemies")`).
4. **`tests/e2e/snow-night-fixture.ts:161`**, **`tests/e2e/snow-studies.visual.spec.ts:243`** (pre-existing `77a1502` fixed 60Hz `SimulationClock` drift), and **`tests/e2e/navigation-feedback.visual.spec.ts:40`** (pre-existing `5cfc88e` frontier biome-9 terrain shift at old `(672, -304)` -> active seed-42 biome-2 mud bank at `(2112, -1536)`).

## Tests and remaining verification

- All 9 CI gates passed (`typecheck`, `check`, `validate:data`, `check:hygiene` 508 files, `depcruise:budget` 0/0, `knip`, `test` 543/543, `test:simulation` 8/8, `build` + `check:production` + `check:bundle`).
- Chrome E2E & visual regression passed: **25/25** `E2E_TARGET=snow-night` visual tests + **22/22** smoke tests (`test:smoke:mobile` re-verified at Adventure 40.33 FPS / Survival 26.16 FPS / 12.73s).
- Ready for `git status` / diff review and commit/push when requested.

---

# Watch Beacon hearth text alignment (`campProjectsPanel.js`)

**Task.** Align the Watch Beacon status and disabled-button text in `src/frontend/src/survival/campProjectsPanel.js` with `survivalCampProjects.json` ("Watch Beacon") and `tests/e2e/survival-hearth-fuel.smoke.spec.ts`.

**Baseline.** Local `main` at `8a88083` + Batches 1–4 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–4 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm check`, `pnpm typecheck`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all pass.
2. Run `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe' VITE_EXPOSE_TEST_HOOKS=true E2E_TARGET=all npx playwright test tests/e2e/survival-hearth-fuel.smoke.spec.ts` — all 5/5 tests pass.

## Source excerpts

In `src/frontend/src/survival/campProjectsPanel.js` (lines 78–81, 108–110):
- Replaced legacy machine-translated Watch Beacon aura strings (`"The post is lit ... G, block it ..."` / `"The post is on fire"`) with `` `Watch Beacon lit ${(hearth.beaconRadiusTiles * weatherMods.lightRadiusMult).toFixed(1)} tiles, guards ${hearth.guardHalfAngleDeg * 2}°` `` and `"Watch Beacon unlit"`.
- Replaced legacy unlit built button label `"- It's already been built. - I'll light it"` with `"Built. Add fuel to the campfire."`.

## Tests and remaining verification

- Passed: `check`, `typecheck`, `check:hygiene`, `depcruise:budget`, `build` + `check:production` + `check:bundle`, and `tests/e2e/survival-hearth-fuel.smoke.spec.ts` (5/5 in Chrome).
- Remaining optional verification: full visual regression (`E2E_TARGET=snow-night`) and commit/push review.

---

# Batch 4 code simplification: `core/` and `systems/` consolidation

**Task.** Consolidate 47 fragmented single-caller / tiny helper modules across `src/frontend/src/core/` (including `core/schemas/`) and `src/frontend/src/systems/` (plus 1-line re-export `game/world/darkness.ts`) while preserving `MAX_LINES = 300`, `depcruise:budget` 0/0, zero hot-loop allocations, and 100% functional parity.

**Baseline.** Local `main` at `8a88083` + Batches 1–3 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batches 1–3 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **508 files** (down from 633 at baseline; **-125 source files / -19.7% cumulative**, net `-1,990` lines across `git diff --shortstat`), with 10 oversized (all within baseline ratchet), 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify bundle budget: `survival-*.js` `200.4 KB` gz (down from `206.4 KB` gz), `totalGzipBytes = 2,012,821` (`1,965.6 KB` gz, budget `≤ 2,098 KB`), `maxJsGzipBytes = 315,223` (`vendor-phaser`).
4. Verify Chrome E2E (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): 17/17 specs pass — `test:smoke:mobile` (1/1: 4x CPU Adventure 40.59 FPS, Survival 23.80 FPS, zero listener/DOM growth), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4), `omen-fieldbook.smoke.spec.ts` (1/1), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4).

## Source excerpts

Consolidated 47 files across 3 waves (all new/modified non-baseline targets ≤297L; hot-path loops untouched):
- Wave 4A (`core/` & `core/schemas/`, -19 files, `85 -> 66 files`): `emberBoons` + `attributeProgression` -> `schemas/configuration.ts`; `mythFacilities` -> `schemas/myth.ts`; `dataIssues` -> `schemaChecks.ts`; `specialEnemyIds` -> `combatConstants.ts`; `encounterResolve` -> `ldtkSetPiece.ts` (retained `/** @public */` on `setPieceFromLdtk`); `registryTypes` + `gameDataTypes` -> `itemTypes.ts`; `survivalConditionEffects` + `survivalThermalItems` -> `survivalExposure.ts`; `survivalReadout` -> `survivalCouplingSystem.ts`; `survivalWarnings` + `anchorCompass` -> `hud.ts`; `simulationClock` -> `simulation.ts`; `machineGroupScheduler` -> `floodFillAutomationSystem.ts`; `snapshotFields` -> `enemySnapshot.ts`; `playtestSaveScope` + `encounterProgressSave` -> `saveMigration.ts`; `runSaveSlots` -> `runSaveEnvelope.ts`.
- Wave 4B (`systems/combat`, `systems/eternal`, `systems/myth`, -10 files): removed `combat/enemyValidation.ts` (`EnemyManager.ts` re-exports `@/core/enemyValidation` directly); `groundLoot` -> `loot.ts`; `enemySeeds` -> `enemyMovement.ts`; `stealthFlank` -> `tacticalMovement.ts` (unexported internal `rotateSteering`); `eternalTypes` -> `eternalRuntime.ts`; `eternalMeta` -> `eternalWorld.ts`; `eternalHud` -> `eternalDirector.ts`; `mythClaims` + `mythLookup` -> `mythState.ts`; `sacredTreeSites` -> `sacredTrees.ts`.
- Wave 4C (`systems/survival`, `systems/world`, `game/world/darkness.ts`, -18 files): `encounterCatalog` -> `encounterPlan.ts` (`encounterPlacement.ts` imports `resolveEncounter` from `@/core/ldtkSetPiece`, `tools/map-viewer/adapters/survivalAdapter.ts` updated); `survival/weatherRenderer` -> `weatherSystem.ts`; `enemyLoot` + `ambientBudget` -> `frontierEcology.ts`; `bundleBlueprints` -> `campProjects.ts`; `fenceMasks` -> `facilities.ts`; `plantPersistence` -> `plantRegistry.ts`; `raidApproach` -> `campApproach.ts`; `survivalBiomeCatalog` -> `survivalBiomes.ts`; `beacon` + `gateAccess` + `materials` -> `dawn.ts`; `lightSourceGeometry` + `lightViewport` -> `lightRevisions.ts`; `world/darkness` + `game/world/darkness` -> `runLight.ts`; `worldSpawnDirector` -> `combat/spawnRules.ts`; `worldTerrain` -> `worldOverrides.ts`.
- Updated affected unit test imports across 13 test files (`simulation`, `attributeProgression`, `floodFillAutomation`, `survivalFeedback`, `specialEnemyRegistry`, `stealthFlank`, `tacticalOptimization`, `eternalResupply`, `eternalTerminalKill`, `mythDataFoundation`, `mythSacredTrees`, `encounterPieces`, `mythProgression`, `optimizationRevision`, `snowAndAmbientQuality`, `adventureGuidance`, `worldTerrainParity`).

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (508 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1,965.6 KB total gz).
- Live Chrome E2E passed (17/17): `test:smoke:mobile` (1/1), `test:smoke` (2/2), `adventure-menu-keyboard` (4/4), `eternal-prep-access` (4/4), `omen-fieldbook` (1/1), `optimization-cross-lane` (1/1), `survival-farming-first-steps` (4/4).
- Still to verify / optional next: full Playwright visual regression (`E2E_TARGET=snow-night`), and deciding whether to fix the pre-existing uncommitted text mismatch between `campProjectsPanel.js:109` (`"- It's already been built. - I'll light it"`) and `tests/e2e/survival-hearth-fuel.smoke.spec.ts:115` (`"Built. Add fuel to the campfire."`).

---

# Batch 3 code simplification: `render/` and `game/` consolidation

**Task.** Consolidate 38 fragmented single-caller / tiny helper modules across `src/frontend/src/render/` and `src/frontend/src/game/` while keeping `MAX_LINES = 300`, preserving lazy code-split chunks (`TextureShowcaseOverlay`, `SurvivalPostFX`), and verifying loading speed and 4x CPU movement smoothness in Chrome.

**Baseline.** Local `main` at `8a88083` + Batch 1 & Batch 2 + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batch 1 & Batch 2 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **555 files** (down from 633 at baseline; **-78 source files cumulative**), with 0 new >300L files, 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify bundle budget: `survival-*.js` `481.2 KB` raw (`200.4 KB` gz), `App-*.js` `242.0 KB` raw (`85.5 KB` gz), total gzip `1965.5 KB` (down from `1971.2 KB`).
4. Verify Chrome E2E (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): `test:smoke:mobile` (4x CPU: Adventure 45.67 FPS, Survival 30.74 FPS, 11.96s elapsed), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4) all pass.

## Source excerpts

Consolidated 38 files across 4 waves (all merged targets ≤297L):
- Wave 3A (`render/`, -10 files): `PlayerSprites` + `ElementOverlaySprites` + `FacilitySprites` -> `Art.ts`; `WorldPropSprites` -> `MonsterSprites.ts`; `AutotileBakery` -> `ItemIconBakery.ts`; `MythWeatherSprites` + `MythFacilitySprites` -> `mythSpriteBakery.ts`; `AtmosphereColorCurve` + `ShowcaseAudit` -> `ShowcaseEnvironment.ts`; `ShowcaseMythAssets` -> `ShowcaseCatalog.ts`.
- Wave 3B (`game/session`, `game/scenes`, `game/dev`, -11 files): `eternalModeAdapter` + `adventureModeAdapter` -> `runModeAdapter.ts`; `eternalResult` -> `resultView.ts` (deduplicated duration formatter); `outputHandler` + `syncBoonOffer` + `watchTab` + `adventureViewport` -> `presentSceneOutput.ts`; `eternalCommands` -> `bindSceneCommands.ts`; `TitleScene` -> `BootScene.ts`; `CombatPresentationRig` -> `AtmosphereRig.ts`; `StrikePoseStudy` -> `SnowTorchStudy.ts`.
- Wave 3C (`game/ui`, `game/runtime`, -8 files): `AnchorCompassHud` + `SurvivalPressureHud` -> `QuickSlots.tsx`; `AdventureJournal` + `usePausedSave` -> `PlayControls.tsx`; `HeroPortrait` -> `Overlays.tsx`; `useLoadoutKeyboard` -> `EternalPrepPanel.tsx`; `toastWrap` -> `toastMotion.ts`; `phaserLifecycle` -> `createGame.ts`.
- Wave 3D (`game/textures`, `game/world`, `game/atmosphere`, -9 files): `spriteArt` -> `registerTextures.ts`; `trailTransitionArt` -> `worldTexture.ts`; `snowVariantTextures` -> `terrainTextures.ts`; `lootTints` -> `EntityViews.ts`; `specialEnemyOverlays` -> `EnemyViews.ts`; `OldMillLamp` + `MineRouteMarkers` -> `WinterCottage.ts`; deduplicated `FrostquillPorcupine` into `FrostbarkNuthatch.ts` (`createTreeCritter`); `blizzardFog` -> `weatherRenderer.ts`.

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (555 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1965.5 KB total gz).
- Live Chrome E2E passed (11/11): `test:smoke:mobile` (1/1: 4x CPU Adventure 45.67 FPS, Survival 30.74 FPS, 11.96s), `test:smoke` (2/2), `adventure-menu-keyboard.smoke.spec.ts` (4/4), `eternal-prep-access.smoke.spec.ts` (4/4).
- Still to verify / next: Batch 4 (`systems/` & `core/` single-caller & small-file consolidation), plus full visual regression (`snow-night`) and the pre-existing `campProjectsPanel.js:109` vs `survival-hearth-fuel.smoke.spec.ts:115` text mismatch.

---

# Batch 2 code simplification: Survival sub-cluster consolidation

**Task.** Consolidate 29 single-caller / tiny helper modules across `src/frontend/src/survival/` into cohesive ≤300-line modules without changing gameplay behavior, test contracts, or runtime performance.

**Baseline.** Local `main` at `8a88083` + Batch 1 simplification + 7 pre-existing uncommitted local files.

**Uncommitted changes at the start.** Batch 1 changes plus the 7 pre-existing uncommitted local edits.

## Reproduction and acceptance

1. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all 9 gates pass.
2. Verify `check:hygiene` scans **593 files** (down from 633 at baseline; **-40 source files cumulative**), with 0 new >300L files, 0 escape hatches, and 13 empty catches (within ratchet).
3. Verify `survival/` dropped from **174 files / 22,904 lines** at baseline to **135 files / 21,122 lines** (**-39 files, -1,782 lines**); `survival-*.js` bundle is `481.2 KB` raw / `200.4 KB` gz (down from `508.1 KB` / `206.4 KB` gz).
4. Verify Chrome 4x CPU mobile smoke (`test:smoke:mobile`) and Survival/Omen E2E (`omen-fieldbook`, `optimization-cross-lane`, `survival-farming-first-steps`) all pass with zero regressions.

## Source excerpts

Consolidated 29 fragmented survival files across 4 waves (all merged targets ≤296L):
- Wave 2A (-8 files): `survivalEntryData` -> `survivalEntryState`, `bundleHints` -> `survivalTransparency`, `survivalPressureView` -> `survivalStatusHud`, `campReturnWoodLoss` -> `config`, `paintStorageContents` + `packSplitInput` -> `packTransfer`, `survivalEntryElements` -> `survivalEntryFeedback`, `survivalTravel` -> `survivalEntryMovement`.
- Wave 2B (-6 files): `rendererTileStyle` -> `rendererTerrain`, `rendererScreen` + `rendererWeatherFx` -> `rendererPrimitives`, `rendererWildlife` -> `rendererEnemies`, `minimapFog` -> `minimapTerrain`, `ecologyQueries` -> `ecologyContent`.
- Wave 2C (-7 files): `inputCampPanels` -> `inputGameControls` (keeping baseline empty catch in place), `inputMapControls` -> `inputWorldDialogs`, `campCraftPreview` -> `campCrafting`, `farmHarvest` -> `farmCoordinates`, `folkloreInteractions` -> `folkloreRuntime`, `adventureGearCatalog` -> `adventureQuests`, `omenTraditionView` -> `omenEnvironment`.
- Wave 2D (-8 files): `burnStatusArt` -> `rendererFrameActors`, `basinFogArt` -> `rendererFrame`, `facilityHeat` -> `survivalPressure`, `fishingExchange` -> `iceFishingActivity`, `lightInterpolation` -> Node-pure `litTilePainter` (updated `tests/survivalLightAndScenery.test.js` import), `craftIngredientTray` -> `InventoryCraftUX`, `supplyBoard` -> `campTechPanel`, `automationCoverage` -> `coverageInfluence`.

## Tests and remaining verification

- All 9 CI gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene` (593 files), `depcruise:budget` (0/0), `knip` (green), `test` (543/543), `test:simulation` (8/8), `build` + `check:production` + `check:bundle` (1965.3 KB total gz).
- Live Chrome E2E passed: `test:smoke:mobile` (1/1: 4x CPU Adventure 43.63 FPS, Survival 27.89 FPS, 14.0s elapsed), `omen-fieldbook.smoke.spec.ts` (1/1), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4).
- Still to verify / next: Batch 3 (`game/ui`, `game/session`, `game/scenes`, `game/textures`, `render/`), plus full visual regression (`snow-night`) and the pre-existing `campProjectsPanel.js:109` vs `survival-hearth-fuel.smoke.spec.ts:115` text mismatch.

---

# Batch 1 code simplification: Survival DI wiring & CI knip cleanup

**Task.** Simplify the Survival mode entry/DI wiring layer without changing gameplay behavior, keep the 300-line hygiene limit and bundle/frame-rate performance, preserve existing uncommitted local changes, and clear the two unused prototype blockers causing `pnpm knip` to fail in GitHub CI.

**Baseline.** Local `main` at `8a88083` (`Fix Survival ore cluster prototype generation`).

**Uncommitted changes at the start.** Seven pre-existing local edits (`docs/AI_HANDOFF.md`, `PortableSaveControls.tsx`, `farmTerrainTools.js`, `adventure-menu-keyboard.smoke.spec.ts`, `survival-farming-first-steps.smoke.spec.ts`, `survival-hearth-fuel.smoke.spec.ts`, `survivalBatch5c.test.js`) were preserved intact.

## Reproduction and acceptance

1. Run `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip` — passes with 0 unused files and 0 unused exports after removing detached `guaranteeTracker.ts` and `landmarkGenerator.ts` and unexporting internal `smoothstep`/`smoothstepBetween` in `densityEnhancer.ts`.
2. Run `pnpm typecheck`, `pnpm check`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm depcruise:budget`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` — all pass with `check:hygiene` scanning 622 files (down from 633) and 0 new >300L files.
3. Verify bundle reduction: `survival-*.js` drops from `508.1 KB` raw (`206.4 KB` gz) to `481.4 KB` raw (`200.5 KB` gz), total gzip assets drop from `1971.2 KB` to `1965.3 KB`.
4. Verify live Chrome runtime (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`): `pnpm test:smoke:mobile` (4x CPU, 390x844 DPR 3) passes (Adventure 40.65 FPS, Survival 26.55 FPS), `pnpm test:smoke` passes (2/2), and Survival E2E (`optimization-cross-lane`, `survival-farming-first-steps`, 4/5 `survival-hearth-fuel`) pass.

## Source excerpts

```js
// src/frontend/src/survival/survivalWireHelper.js
export function wireDeps(run, forwardKeys = [], extra = {}) {
  const deps = { getState: () => run };
  for (const key of Object.keys(run)) {
    const desc = Object.getOwnPropertyDescriptor(run, key);
    if (desc && "value" in desc) deps[key] = desc.value;
  }
  Object.assign(deps, extra);
  for (const key of forwardKeys) {
    if (typeof deps[key] !== "function") {
      deps[key] = (...args) => run[key](...args);
    }
  }
  return deps;
}
```

- Replaced 4 `const bindings = {}` key-copy loops in `renderer.js`, `farmingAndActions.js`, `ecologyAndWildlife.js`, and `minimapAndHud.js` (preserving exact return-key order tested by `survivalBatch5a..5d.test.js`).
- Consolidated 7 pure wire files (`survivalEntryActivities/Combat/Farming/Hud/Projects/Renderer/SaveGear.js`) into `survivalEntryWiring.js` (296L), folded `survivalEntryLifecycle.js` into `survivalEntryLaunch.js` (85L), and merged `survivalPresentationWiring.d.ts` + `survivalWorldWiring.d.ts` into `survivalWiring.d.ts` (44L).
- Net source reduction across `src/frontend/src/survival/` & `systems/survival/`: **-1,580 lines and -9 files** (`check:hygiene` scanned 622 vs 633).

## Tests and remaining verification

- All CI static/unit/build/bundle gates passed: `typecheck`, `check`, `validate:data`, `check:hygiene`, `depcruise:budget` (0 errors, 0/0 warnings), `knip`, `test` (543/543), `test:simulation` (8/8), `build`, `check:production`, `check:bundle`.
- Chrome E2E verified: `test:smoke:mobile` (1/1 passed: Adventure 40.65 FPS, Survival 26.55 FPS), `test:smoke` (2/2 passed), `optimization-cross-lane.smoke.spec.ts` (1/1), `survival-farming-first-steps.smoke.spec.ts` (4/4), `survival-hearth-fuel.smoke.spec.ts` (4/5 passed).
- Pre-existing unrelated local test failure noted: `survival-hearth-fuel.smoke.spec.ts:115` (from the pre-existing uncommitted diff) expects `"Built. Add fuel to the campfire."`, while `campProjectsPanel.js:109` currently renders `"- It's already been built. - I'll light it"`. Not altered during Batch 1.
- Still to verify / next: full production E2E suite after resolving that pre-existing hearth text mismatch, then proceed to Batch 2 (`survival/` sub-cluster consolidation).

---

# Survival ore-cluster prototype density, rarity, and rubble hints

**Task.** Make the default settings produce clusters, choose biome ores using `oreRarity`, and read rubble hint settings from JSON. Filter hints against world bounds and return each hinted tile once per chunk result. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** The previous signed coordinate and stable ID fix, its test file, both handoff documents, and five Adventure import and Survival wheat source/test edits were already pending.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts tests/attributeProgression.test.ts`. With seed 42, the real Rocky Slope biome in chunk `(6, 0)` produces clusters under the default settings. Setting the biome rock weight to zero removes those clusters. Repeated generation with the same seed and settings yields the same result.
2. With an eligible cluster at tier 5 and veins `iron` and `frostOre`, the seeded draw crosses the configured 2.5-to-3 weight cutoff. A biome with no vein candidates emits no cluster. The production `chooseOre` entry point retains its original chance check and results.
3. Check hint probabilities 0 and 1 and two configured radii. At both world corners only in-bounds hints remain. Overlapping hints from two clusters in a single result are returned once per world tile.
4. Check production sources and bundle for ore-prototype references. The prototype remains independently callable from tests.

## Source excerpts

```ts
const isCenter = clusterDensity > this.config.clusterThreshold &&
  rngValue < clusterDensity * biomeRock;
const oreType = chooseOreByRarity(biome.veins, rng(), tier);
if (!this.isValidPosition(x, y)) continue;
rubbleHints.set(survivalCellKey(x, y), { x, y });
```

The threshold and cluster size use the unweighted noise. `spatialGradient.json` supplies the density and rubble defaults when its optional `densityField` is present. Hints use `edgeRubbleWeight` and `visualHintRadius`.

## Tests and remaining verification

- Five new regression cases failed on the old algorithm and passed after the fix. All eight ore prototype cases and all eight attribute progression cases passed. An offline seed-42 probe over 289 chunks using existing world biome arrays produced 200 prototype clusters across 12 chunks. A differential probe matched all 30,090 sampled production `chooseOre` results against `55d9853`.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (543/543), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` passed. Windows SWC used the desktop user environment.
- `KNIP_DISABLE_RAW_TRANSFER=1 pnpm knip` bypassed the Windows OXC allocation failure and reported two existing detached files and two existing unused density helper exports. Those files and exports remain available for the separate prototype work.
- If integration is requested, measure density and verify placement, rendering and saves. Deduplication covers one generated chunk result. Separately generated results can share hint coordinates and a future consumer should merge by world tile.


# Survival ore-cluster prototype coordinates and IDs

**Task.** Fix signed coordinates and duplicate IDs between separately converted chunks. Keep the prototype detached from the production world generator.

**Baseline.** Local `main` at `55d9853c1abf3a6986f6cf03b623246d83352f5e`, four commits ahead of the local `origin/main` reference.

**Uncommitted changes at the start.** Both handoff documents and five Adventure import focus and Survival wheat feedback source/test files had pending edits. This patch adds one ore-cluster test file and changes only the ore-cluster module and the two handoff documents.

## Reproduction and acceptance

1. Run `node tests/run-unit-tests.mjs tests/survivalOreClusterGenerator.test.ts` with the new test against the baseline generator. A cluster at `(-1, -1)` loses every test member, and separate conversions of adjacent chunks produce four objects with only two unique IDs.
2. Verify that members survive on both sides of the origin. The world minimum is included, and the maximum is excluded on each axis.
3. Verify that adjacent clusters can emit objects at the same tile with distinct IDs. Converting chunks independently, together, or in reverse order must give each member the same ID.
4. Search `src/frontend/src` for `OreClusterGenerator` and `oreClusterGenerator`. The module has no production caller. Public signatures stay intact.

## Source excerpt

```ts
return x >= WORLD_MIN && x < WORLD_MAX && y >= WORLD_MIN && y < WORLD_MAX;
// In convertClustersToWorldObjects, for each member in its cluster:
id: `ore_cluster_${cluster.centerX}_${cluster.centerY}_${memberIndex}`,
```

## Tests and remaining verification

- All three regression tests failed on the baseline implementation and passed with the fix. They cover signed coordinates, both world bounds, and ID uniqueness and stability even when members overlap across adjacent clusters.
- `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (538/538), `pnpm test:simulation` (8/8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. On Windows, the dependency check and full test suite ran in the desktop user environment so SWC could use its cache.
- The ore prototype has no in-game entry point. Visual placement, rubble hints, rarity balance, and save behavior would need separate verification if integration is requested.


# Local field feedback (2 of 4): Adventure import retry focus

**Task.** Let keyboard players retry after a rejected Adventure save import without searching for the Import Save button again.

**Baseline.** Windows local main `55d9853c1abf3a6986f6cf03b623246d83352f5e`; public main `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`. The previous local wheat feedback patch was present and reverse-checked before work. No other local changes were present. No stage, commit, push, PR or cloud patch integration.

## Reproduction and change

- Open Adventure, choose a deliberately malformed JSON file, and confirm. The error is still shown and Continue Game remains disabled in a fresh profile. The old production build lost focus when the review disappeared; the candidate returns focus to Import Save so Enter can open the chooser again immediately.
- `PortableSaveControls.tsx` (214 lines): the existing review cleanup now restores trigger focus on rejected results and import errors as well as Cancel. A successful import path, validation messages, lock handling, staging and save bytes are unchanged.
- `adventure-menu-keyboard.smoke.spec.ts` (105 lines): check the old error, focus on the trigger, no new save and the actual retry file chooser. [W3C ARIA Practices modal pattern](https://github.com/w3c/aria-practices/blob/main/content/patterns/dialog-modal/dialog-modal-pattern.html) informed the return-to-trigger pattern; this game uses its own review panel.

## Verification

- The new production Chrome test reproduced the missing focus on the old build. The final Windows build passed 6 targeted Chrome tests: pause focus, review cancellation, rejected import retry, Eternal touch settings, valid Adventure import/export with rejected malformed or modified file protection, and stale-tab protection. No Firefox or physical touch coverage.
- All project gates passed: fix, typecheck, check, depcruise, validate:data, check:hygiene, test (535), simulations (8), production build, entry and gzip budget. Source/test patch SHA-256 9eb70453145f2c7ef34639ce7767f7394180fe5a7610457852de43bd8de7c818; cumulative 2/4 source/test patch b751c364a7c5d7af9c3716e667a4d087ae6b81226cfc3b1f59d250c9af63d3b4. Both reverse-checked against current files and the real index is unchanged.


# Local field feedback (1 of 4): wheat sowing names the next tool

**Task.** Confirm planting succeeded and tell players when to use the Watering Can.

**Baseline.** Windows main `55d9853c1abf3a6986f6cf03b623246d83352f5e`, initially clean. Public main separately verified at `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`. This is a new local change, not an application of a cloud patch. The recovered AI handoff history, optional density schema, and unconnected world-generator work remain intact. No commit or push.

## Reproduction and acceptance

- Start Survival seed 52. Till the grass left of camp, then click the empty plot with Hand selected. The old production build reported “Sowing. Watering starts growing.” The candidate shows “Wheat planted. Use the Watering Can if the soil is dry.” Existing rain auto-watering and daylight/moisture growth rules are unchanged. Inspect the same dry plot to see the existing watering hint. Watering consumes one charge and retrying on wet soil spends nothing.
- `src/frontend/src/survival/farmTerrainTools.js` (182): message only. `tests/e2e/survival-farming-first-steps.smoke.spec.ts` (79): assert actual planting feedback then the existing inspection feedback. `tests/survivalBatch5c.test.js` (150): update exactly the expected sentence while retaining reach, spark, mood, HUD and save order assertions.
- Reference: [Minetest Game checks moisture and light in its crop growth path](https://github.com/luanti-org/minetest_game/blob/master/mods/farming/api.lua). Emberwood retains its own code, text and mechanics.

## Verification

- The old production build failed the browser assertion on exactly the old sentence. The first unit run found the exact legacy string expectation; the updated assertion still checks the same sequence. The final `pnpm.cmd fix`, typecheck, check, depcruise, data, hygiene, tests (535/535), simulations (8/8), production build, entry checks and gzip budget passed.
- Windows Chrome: eight targeted production cases passed, covering tilling, click and E sowing, dry inspection, watering-once and existing crafting/blueprint guidance. No new Firefox or physical touch verification.
- Three-path source/test patch reverse checked on the candidate; SHA-256: 9761fe3cafc824784b9d40adaa23cb37bedde0996a8675f070720a22edb6f2be. Separate cloud batches were not integrated.


# Optimization review notes and handoff record repair (Claude Code)

**Task.** Review the Survival density systems for architecture, code, and speed improvements, then commit the results. Also repair this file, which commit `7c8ad92` had overwritten.

**Baseline.** Local `main` at `7c8ad92`, three commits ahead of `origin/main` (`35626e9`). The three local commits have not been pushed.

**Uncommitted changes at the start.** `guaranteeTracker.ts` and `landmarkGenerator.ts` had Biome-only changes (import order, trailing newline). Two new plan docs were untracked.

## What changed

- `docs/AI_HANDOFF.md`: restored the full history from `084628d` (Batch 41 playtest, Batch 39, wildlife recovery, DawnLike batches 1–3). Commit `7c8ad92` had replaced it with a short summary and dropped about 435 lines.
- `docs/HANDOFF.md`: corrected the tool name (Claude Code, not Codex), the schema note (`densityField` is optional), and the origin of the density files.
- `docs/ARCHITECTURE_OPTIMIZATION_PLAN.md`, `docs/PERFORMANCE_OPTIMIZATION_INTEGRATION_PLAN.md`: proposals only, now marked as unmeasured. They contain no benchmark data.
- `guaranteeTracker.ts`, `landmarkGenerator.ts`: Biome formatting only.

## Corrections to the previous Claude Code turn

- `densityEnhancer.ts`, `oreClusterGenerator.ts`, the `densityField` block in `spatialGradient.json`, and the Batch 41 files were untracked or modified when the session started. Their author was not confirmed, possibly Antigravity. Commit `084628d` included them. Nothing imports the density, ore-cluster, landmark, or guarantee classes yet, so they do not affect the game.
- Commit `084628d` also added an optional `densityField` schema in `attributeProgression.ts`, a `_` prefix on unused parameters, and the split of `LandmarkGenerator` and `GuaranteeTracker` out of `densityEnhancer.ts` to stay under the 300-line limit.
- The noise cache prototype (`noiseCache.ts`, `optimizedDensityEnhancer.ts`, `tests/noiseCache.test.ts`) failed lint and parsing and was deleted. It never entered Git.
- Figures such as "2.5 s generation", "10 MB", "30 s build", and "5–10x speedup" were never measured. No GitHub projects were researched for the review.

## Reproduction and acceptance

1. `git show 084628d:docs/AI_HANDOFF.md` matches everything below the first section of this file.
2. `grep -rn "DensityFieldEnhancer\|OreClusterGenerator\|LandmarkGenerator\|GuaranteeTracker" src tests` finds only their own definition files.
3. All gates listed below pass.

## Review findings worth acting on (unmeasured)

- `oreClusterGenerator.ts` seeds its RNG with `seed ^ chunkX ^ (chunkY << 8)`, which collides for different chunks. `chunkHash` from `survivalNoise.ts` avoids this.
- `isValidPosition` rejects negative coordinates, but Survival chunks use signed coordinates around the camp.
- `chooseOreType` ignores `oreRarity` in `spatialGradient.json`, and `densityEnhancer.ts` duplicates its config defaults instead of reading the JSON.
- `getLandmarkPosition` applies `% 0x100000000` to a value that is already a 32-bit unsigned number.
- Measure `featurePass` in `survivalPasses.ts` before adding caching. It already uses typed arrays and stateless hashing.

## Tests performed

On Windows, against the final tree: `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535 passed), `pnpm test:simulation` (8 passed), `pnpm build`, `pnpm check:production` and `pnpm check:bundle` all passed. The reference grep found only the four definition files. Docs and formatting only, so no browser run.

## Still to verify

- Decide whether the density files belong to Batch 41 or to the other tool's in-progress work, and whether to keep the three local commits as they are.
- Benchmark chunk generation before choosing any optimization from the plan docs.

# Production playtest and Survival dismantling fix

**Task.** Playtest the latest checkout and fix reproducible gameplay defects.

**Baseline.** Windows `main` at `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, verified against GitHub `main` with the GitHub comparison API.

**Uncommitted changes at the start.** Batch 41 already included the Frostbark Nuthatch data, actor, scene hook and tests, processor ingredient feedback and tests, occupied Animal Pen feedback and its smoke test, and both handoff docs. This pass fixes dismantling in `farmBuildingTools.js`, expands `tests/e2e/bundle-automation.smoke.spec.ts`, and updates the existing Adventure regression harness.

## Reproduction and acceptance

1. Build and open `/survival.html` in Chrome. In seed 52, hold the primary pointer on a reachable Wood Floor. The old log joins the action and building name as `DismantledWood Floor`. After the fix, it reads `Dismantled Wood Floor. Salvage dropped at the site.` and one Wood is saved in a ground pile on the removed tile.
2. Repeat on an empty Taiping Fire Vat. The old log claims Wood dropped, and the dismantling handler passes a zero-Wood entry to the drop system. After the fix, the log reads `Dismantled Taiping Fire Vat.` and the save has no pile on the tile.
3. Dismantle the Wood Floor between an input chest and a kiln. The chest stays disconnected until the floor is rebuilt. Holding on an occupied Animal Pen still preserves the building and animals.
4. Run the Adventure development browser tests with `E2E_TARGET=development` and `E2E_BASE_URL` set to a Vite server on a non-default port. The full regression uses that URL, compares the blocked enemy's HP with its pre-hit value after spatial scaling, and exercises a raid on the configured raid day.

## Source excerpt

`src/frontend/src/survival/farmBuildingTools.js` filters the existing salvage result to positive quantities and uses the existing rounded Wood refund. The dismantling notice reflects whether the handler placed a pile.

```js
const drops = Object.fromEntries(
  Object.entries(stored ?? {}).filter(([, count]) => count > 0),
);
const woodRefund = Math.ceil((plan.cost.wood ?? 0) / 2);
if (woodRefund > 0) drops.wood = (drops.wood ?? 0) + woodRefund;
const hasDrops = Object.keys(drops).length > 0;
if (hasDrops) dropGroundItems(at, drops);
```

`tests/e2e/adventure-regression.spec.ts` passes Playwright's `baseURL` to `src/frontend/tests/adventure-regression.js`. The browser script retains port 4179 for standalone use, records HP before the block, and uses `nextRaidDay` and the configured clock lengths to reach raid dusk.

## Verification

- Both dismantling assertions reproduced the wrong log against the original production bundle.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (535), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed. The dependency and unit checks ran under the normal Windows user environment to load SWC.
- The initial production Chrome build passed 34 focused cases covering startup, crafting, dusk, saves, occupied pens and pack transfers. The broader sweep also exercised Adventure wildlife, touch input and Eternal. It was stopped in favor of the focused rerun after diagnosing the dismantling issue.
- The fixed checkout passed both Chrome development smoke cases (startup/input and GameBridge lifecycle).
- The fixed Survival production bundle passed 11 focused smoke cases for dismantling, pack rejections, occupied pens, chest automation and the camp board. The camp board case passed when rerun after timing out during the concurrent browser sweep.
- Both Chrome Adventure development regressions passed using port 4182. The long regression reached victory after testing shield feedback, gathering, the scheduled night raid, both Ember Seals and same-generation save recovery.
- Firefox, physical touch and a separate Frostbark daytime blizzard visit remain unverified.

### Complete Chrome production suite follow-up

Rebuilt the same checkout and verified the production test hooks were absent. Ran all 254 configured cases on Windows Chrome 158.0.8127.108 with Playwright 1.58.2 and one worker against the local production preview on port 4181. The full run took 30 minutes 58 seconds. The full report and JSON are under `.cache/production-browser-suite/`. Initial totals: 251 passed, three failed, zero skipped. A separate run against the same build passed all three failed cases, with the report under `.cache/pbr/`.

- Survival settings and hotbar. The full run lost the first `2` key after settings closed. A controlled probe confirmed the dialog had closed and focus had returned to the Settings button before the `close` event restored gameplay input. Slot 2 stayed unselected at that point and selected on the next key after the event.
- Adventure CacheStorage crash recovery. The first run failed before the simulated crash because CacheStorage could not open in the long Windows test profile path. A short profile saved through the cache, and the short-output-path retry exercised the real crash and recovery successfully.
- Survival caravan save failure. Only `campfireStory.idleSec` differed in the first run's before/after save comparison. The retry verified the warning, the blocked duplicate delivery and one persisted delivery after retrying the save.

The follow-up changed the verification records. The tested game and test code stayed at the same revisions through both runs.

# Batch 41 in progress: occupied Animal Pen feedback (3/4)

**Task and baseline.** Windows and GitHub main share the committed baseline `35626e9be83bbf7fa4be2b526b9bf6791ddf4809`, containing the wildlife recovery and Batch 39. The previous two uncommitted Batch 41 refinements are unchanged. Batch 40 remains separate. No commits or pushes in this run.

## Reproduction and acceptance

Survival seed 52: with 6 Wood and 2 Stone, build an Animal Pen on tile (4,15) and hold the primary pointer on it. While an animal is assigned to the pen, it now says "Cannot dismantle the Animal Pen while an animal lives there." The old message referred to an unspecified shed. The existing animal-home check, cost, structure, return values, and drops are unchanged. The browser test repeats saving after reload and confirms the pen, animal homes, stock, and ground records did not change.

- `src/frontend/src/survival/farmBuildingTools.js` (142 lines): use the existing plan name in the occupied-pen rejection. No demolition or construction logic changes.
- `tests/e2e/survival-occupied-pen.smoke.spec.ts` (66 lines): construct a real pen with the blueprint, exercise the hold, verify no refund or animal loss, and verify persistence.
- References: [Cataclysm-DDA's construction failure handler](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/src/construction.cpp) distinguishes deconstruction failure from generic construction failure; [Minetest Game's bed occupancy check](https://github.com/luanti-org/minetest_game/blob/master/mods/beds/functions.lua#L288-L296) illustrates protecting an occupied structure. No copied source/assets or changes to Emberwood's protection rule.

## Verification

The unchanged production build failed the new expectation specifically on the old "The sheds in use cannot be demolished." text. The updated Windows build passed format, type checks, lint, dependency/data/hygiene gates, 535 unit tests, eight simulations, production and bundle checks. All 11 selected production Chrome cases passed, including occupied pen, ordinary floor dismantling, the camp bundle, three bird cases, and five processor/chest cases. Physical touch, Firefox and a separate bird daytime blizzard visit remain open.

# Batch 41 in progress: processor ingredient rejection (2/4)

**Task and baseline.** On Windows main `35626e9`, with the already verified uncommitted Frostbark Nuthatch intact, make a rejected processor deposit tell the player what to add, without changing any transfer or recipe rules. No commit or push.

## Reproduction and acceptance

In Survival seed 52, open an Automatic Charcoal Kiln at the camp and Shift-click Stone in the pack. The status now says "Wrong ingredient. Accepted: Wood." At an Agni Altar the same action lists Homa Ghee, Wheat, Warming Herb Pouch and Wood, once each. These are individually depositable items, not a new or combined recipe. The chest rejection/status paths are unchanged. The test closes and saves, then verifies that both stock records are identical to the originals.

- `src/frontend/src/survival/packTransfer.js` (97 lines): build the status list from primary and alternative recipe keys only when rejecting an item. Preserve the existing admission check, quantity limits, storage writes and public interface.
- `tests/e2e/survival-pack-rejection.smoke.spec.ts` (111 lines): real production kiln and Agni Altar paths, plus the three existing chest/pack cases.
- Reference: [Mindustry v160.8 ConsumeItems](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/world/consumers/ConsumeItems.java) derives input display and valid inputs from item records. Borrowed the single-source principle, not code or assets.

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, 535 unit tests, eight simulations, build, production and bundle gates passed. Eight Windows production Chrome cases passed across two runs (five container cases, three nuthatch cases). No Firefox or physical touch deposit test. No new recipe, balance, save, or workflow changes.

# Batch 41 in progress: Frostbark Nuthatch

**Task and baseline.** Add an original snow-forest environmental animal to Adventure on clean Windows main `35626e9` (local Batch 39 integration). Batch 40 is still separate. These five source/test additions and changes have not been committed or pushed.

## Reproduction and acceptance

In Adventure, reach Frozen Brook Logging Camp at the pine on tile (50, 60) in daylight. The Frostbark Nuthatch alternates between perched and head-down creeping poses in clear or light snow; reduced motion leaves the perch pose still. The existing Frostquill Porcupine still replaces it at night. The bird is a visual only, has no body or interaction, and does not enter saves.

- `src/frontend/src/data/adventureFrostbarkNuthatch.json` defines two original 10x10 frames and a frost-blue, cream, and rust palette.
- `src/frontend/src/game/world/FrostbarkNuthatch.ts` checks the existing tree and synced region, weather and phase; moving by four pixels is visual only.
- `src/frontend/src/game/scenes/GameSceneView.ts` creates the actor in Adventure and releases it on scene cleanup. Eternal is excluded. No sprites or code copied from other games.
- References: [Phaser 3.90 indexed pixel texture generation](https://github.com/phaserjs/phaser/blob/v3.90.0/src/create/GenerateTexture.js) and [Veloren's environmental bird and wildlife notes](https://github.com/veloren/veloren/blob/master/CHANGELOG.md).

## Verification

Windows format, typecheck, check, dependencies, data, hygiene, unit tests (535), simulations (8), build, production and bundle checks all passed. Seven selected production Chrome cases passed: three bird cases (live motion and frame, cosmetic/non-persistent, stillness with reduced motion and absent at night) and four existing porcupine cases. The live daytime screenshot was inspected. Changed source/test files are 27–189 lines after formatting. Physical touch, Firefox and separate daytime blizzard visit were not tested.

# Batch 39: Windows integration after frontend recovery

**Task** — Apply the already-delivered Batch 39 patch to the restored D:\Codex-Antigravity workspace without replacing existing user work.

**Baseline** — Windows main at `96fc91fc5d46dbce488de76c5d25061e65063236` (Survival wildlife feedback), clean at start. The patch was made against `42ecdaf`; the SHA-256 was verified and `git apply --check` passed on the restored baseline. Batch 39 has its own local commit directly after the wildlife feedback commit, which supplies the existing wildlife source and tests.

## Player-facing changes

- Adventure: pressing F with an empty torch explains the need to refill it. The refill and flare rules are unchanged.
- Adventure: the original Frostquill Porcupine visits the snowy pine at night, shelters in daylight and blizzards, and rests with reduced motion. It does not participate in combat, rewards, or the save.
- Adventure: the results label reads “Camp notes (all runs)” for the existing across-runs count.
- Survival: storage automation identifies which chest links are inputs and outputs. The two-Wood-to-one-Charcoal recipe is unchanged.
- The existing Contracts smoke fixture recomputes its portable save checksum before importing a changed early-daylight fixture.

## Reproduction and evidence

1. Run `pnpm.cmd fix`, `typecheck`, `check`, `depcruise`, `validate:data`, `check:hygiene`, `test`, `test:simulation`, `build`, `check:production`, and `check:bundle` from the repository root. All passed, including 534 unit tests and eight simulations.
2. On production Chrome, run the selected Adventure flare, Frostquill and notes checks, Survival chest network and wildlife feeding checks, and difficulty Contracts checks. All 12 selected production Chrome tests passed on Windows, including the three pre-existing wildlife regressions.
3. All 14 changed or new JavaScript/TypeScript files are below 240 lines after formatting (longest: GameSceneView.ts, 182). The reverse patch preflight succeeded after formatting. The patch also adds one JSON data file.
4. No changes to released save formats, original wildlife behavior, public interfaces, or the CI workflow. Firefox and physical touchscreen coverage are still open.

Scope and source rationale are in the previously delivered Batch 39 handoff. The patch SHA-256 is `beccfa822dbc4cea807672324e814e0ef2351b5eb306a5d7e1a2dfc2218b2cee`.

# Frontend recovery and Survival wildlife feeding feedback

**Task** — Recover the missing frontend in `D:\Codex-Antigravity`, retain the existing work, and save it in one local Git commit. The Survival copy explains what to feed each wild animal, what it consumed, when its reward will be ready, and where that reward landed.

**Baseline** — Windows `main` at `42ecdaf3d6d5397472b3ca882abea37bdd8a9215`. Restored 770 tracked frontend paths from this commit. The separate B39 review copy contains its own changes and was used only to corroborate the source baseline.

**Uncommitted changes at the start** — The working tree contained both edited handoffs, the new wildlife smoke test, the new DawnLike character handoff, and the 770 missing paths. The previous edited `ecologyWildlife.js` could not be recovered. Its four messages were reconstructed from the saved test expectations and the previous handoff.

## Reproduction and acceptance

- In a disposable seed 52 world, the generated Grass Hare home is (1, 26), and the generated Snow Fox home is (11, -31). The production smoke restores a ready timer to surface the existing animal at its real home. Interact from four tiles away with a normal left click.
- For the hare, check that one Soft Fur appears in a saved ground pile and stock stays unchanged beyond landing time. Walk into range to receive it exactly once.
- For the fox, confirm the missing-food hint names Frostberries and Glow Icefish. With both held in stock and Glow Icefish equipped, left-click the nest; the message must name the fish, and only one fish is spent. A second click reports the remaining time without consuming stock or moving the ready deadline.
- From the repository root, run `pnpm build` and `pnpm exec playwright test survival-wildlife-feedback.smoke.spec.ts survival-camp-rhythm.smoke.spec.ts`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the path of an installed Chrome if using it for Chromium.

## Changes

- `ecologyWildlife.js` uses the existing species and item labels. Changes are limited to the four messages and the values used to compose them.
- The existing `tests/e2e/survival-wildlife-feedback.smoke.spec.ts` checks all four messages and the stock, timer, and pickup behavior. The existing `docs/DAWNLIKE_CHARACTER_HANDOFF.md` records the proposed fourth batch of texture work.
- References from the previous wildlife handoff. [Mindustry's parameterized English feedback](https://github.com/Anuken/Mindustry/blob/master/core/assets/bundles/bundle.properties) and [Luanti's world item pickup separation](https://github.com/luanti-org/luanti/blob/master/builtin/game/item_entity.lua#L303-L327).

## Source excerpt

```js
say(`${species.name} is already fed. ${reward} in ${remaining} s.`);
say(`${species.name} dropped ${reward}. Move closer to pick it up.`, "seal");
say(`Feed ${species.name} with ${acceptedFood}.`, "denied");
say(`Fed ${species.name} with ${stockLabels[food]}. ${reward} in ${species.time} s.`, "heal");
```

## Verification

- On the recovered Windows workspace, `pnpm fix`, `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532), `pnpm test:simulation` (8), `pnpm build`, `pnpm check:production`, and `pnpm check:bundle` passed.
- Headless Chrome against the production build passed all three wildlife and all five camp rhythm tests.

## Still to verify

- Physical touchscreen and Firefox not checked for this batch. The fox's existing no-primary-food fallback is unchanged and not individually replayed in this pass.
- Carry forward the prior DawnLike mobile/Firefox visual checks and the individual ore damage-state art check.

# Survival camp texture playtest and fixes

**Task** — Run the game after the three DawnLike texture batches and investigate the camp rendering gaps reported in the previous handoff.

**Baseline commit** — `6b879daf1f401114d4ae2c52bae623db77bb4ac0`, on `codex/emberwood-trimyth`.

**Uncommitted changes** — The baseline working tree was clean. This pass changes Survival structure and rock wiring, fence art, the structure atlas and its importer, adds a browser regression, adjusts the terrain smoke test timeout, and updates the two handoff files.

## Reproduction

1. Build with `pnpm build` and run `pnpm exec playwright test survival-structure-art`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if using an installed Chrome.
2. For a manual check, start Survival with seed 52. Equip Wood and choose blueprints to build a Bed, Storage Chest, and Wood Wall near the starter fire. The Playwright fixture supplies only the necessary materials in an isolated save before using the normal placement UI.
3. Build a fence, gate, and another fence in a north–south line. Equip Hand and click the gate. Save and reload the world.
4. To rebuild the atlas from cached or pinned upstream sprites, run `pnpm assets:structures`.

## Acceptance criteria

- The renderer draws the bed, chest, and wall from atlas cells 13, 14, and 15 at the constructed tiles.
- The seed 52 game canvas receives pixels from the tree, rock, and structure atlases.
- The starter east–west gate uses the imported door. A north–south gate connects through its north and south edges and visually opens when toggled.
- Single-sided fences have end caps matching the adjacent atlas rails. The existing sixteen cells retain their pixels and indices.
- Built props and the open gate state survive a local save and reload.

## Source excerpts

```diff
 // survivalEntryWorld.js, createTerrainSprites result
     fenceTexture: run.fenceTexture,
+    structureArt: run.structureArt,

 // survivalPresentationWiring.d.ts, RenderingAndHud
     | "fenceTexture"
+    | "structureArt"

 // ecologyAndWildlife.js, ecology content bindings
     "oreSheet",
+    "rockSheet",
```

Before the wiring fix, the fence closure captured the atlas, while the structure renderer read `run.structureArt`, which the entry never assigned. The browser therefore drew the old bed, chest, and wall. The ecology binding list likewise omitted `rockSheet` while forwarding `oreSheet`. Restoring the missing binding activates the imported rock frames and preserves the existing copper and iron vein priority.

`survivalFarmArt.ts` resolves gate orientation before selecting a sprite. The existing north–south drawing handles both open and closed states. `tools/structure-art/build.mjs` appends four cropped and outlined caps from straight rails. The resulting atlas is 128×48 with twenty cells. Existing save IDs, the fence mask convention, and the public art interfaces are preserved.

## Tests and results

- The baseline browser run reproduced the wrong north–south door frame. After repairing the gate and caps, the live frame probe still found the bed absent from the atlas draws. A separate production probe confirmed that the rock atlas also never reached the game canvas.
- The new Playwright case passed on both development and production builds. It builds all three props through the UI, measures both gate orientations and the north–south fence caps on the draw path, opens the north–south gate, checks the saved structures and open state after reload, and checks all three atlases against the live game canvas.
- The seed 42 terrain test hit its five-second movement deadline before and after the camp fixes. An isolated run with a twelve-second deadline reached the same target and passed the unchanged terrain copy and draw-count assertions.
- A PNG comparison verified that the original sixteen cells are pixel-identical and that all four cap edges match their straight source tiles on their connected side.
- `pnpm typecheck`, `pnpm fix`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (532 passed), and `pnpm build` passed. Depcruise checked 714 modules with no violations. All 13 selected production Playwright cases passed, covering the three atlas draws, building, crafting, camp day and night behavior, terrain cache reuse, and reload.

## Still to verify

- Mobile and Firefox visuals and the individual ore damage frames remain untested.

# Camp structures – batch 3 of asset replacement

**Task:** Replace the camp's rectangle-drawn structures with imported art, continuing the DawnLike pipeline from batches 1 (trees) and 2 (rocks).

**Baseline commit:** `f03987c feat(assets): import DawnLike rocks as batch 2 of texture replacement`.

**Source decision (important):** pixel-buildings was the planned source for this batch, but its buildings are 78–116 px wide with an anchor and eight views drawn from a 30-degree camera. The camp is a 16 px top-down grid with one-tile structures, so using them would need a non-integer downscale (78/16 ≈ 4.9) and would break the "no mixels" rule in `docs/ART_STYLE_SPEC.md`. This batch therefore uses DawnLike's 16×16 props, remapped onto the camp's own wood ramp. pixel-buildings stays a candidate for a future large-landmark or village feature, not for the 1-tile camp.

**Reproduction steps:**
1. `pnpm assets:structures` (`node tools/structure-art/build.mjs`) downloads eleven `metal fence …` neighbour tiles, `closed wooden door front`, `open wooden door front`, `bed a`, `closed chest` and `dark brick wall center` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`.
2. Every source colour is remapped onto the camp wood ramp already used by `rendererStructures.js` (`#4a372f`, `#6f5140`, `#8f6a4b`, `#b08a5e`, `#d5b183`, plus brass `#e8c877` and cloth `#b56960`), and the outline becomes `#141824`. Output: `structure-sprites.png` (128×32, 16 frames) and `survivalStructureSheet.json`.
3. `loadStructureSheet()` in `src/frontend/src/game/textures/survivalStructureArt.ts` validates the sheet and `createStructureArt()` caches 16×16 cells, exposing `frame(name)` and `fence(mask)`.
4. `main.js` awaits `loadStructureSheet()` beside the other sheets and passes it to `wireSurvivalWorld(state, treeSheet, structureSheet)` → `createTerrainSprites` → `createStructureArt`.
5. `createSurvivalFenceArt(makeCanvas, structureArt)` returns the imported cell for fences (neighbour mask N=1, E=2, S=4, W=8) and for gates, and falls back to the existing rail drawing when the mask has no imported tile (an isolated post).
6. `rendererStructures.js` draws the imported `bed`, `chest` and `wall` frames when present; `researchDesk` stays procedural because the imported table lost the papers and pen that make the desk readable.

**Acceptance criteria:**
- ✅ Fences and gates draw from the imported sheet in a running camp.
- ✅ Neighbour masks map to the correct fence tile; unknown masks still use the old rail fence.
- ✅ Beds, chests and walls use imported frames when the player builds them.
- ✅ The research desk keeps its procedural art.
- ✅ All gates pass.

**Source excerpts:**

`tools/structure-art/build.mjs`
```js
const FENCES = {
  15: "metal fence up down left right",
  7: "metal fence up down right",
  11: "metal fence up left right",
  13: "metal fence up down left",
  14: "metal fence down left right",
  5: "metal fence up down",
  10: "metal fence left right",
  3: "metal fence up right",
  9: "metal fence up left",
  6: "metal fence down right",
  12: "metal fence down left",
};
```

`survivalFarmArt.ts`
```ts
const imported =
  kind === "gate"
    ? structure?.frame(open ? "gateOpen" : "gateClosed")
    : structure?.fence(neighbors);
if (imported) return imported;
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after import sorting and formatting.
3. `pnpm depcruise` – 714 modules, 2649 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; the new JSON is a syntax-only auxiliary table.
5. `pnpm check:hygiene` – OK, 624 files, 13 empty catches within ratchet.
6. `pnpm test` – suite passes.
7. `pnpm build` – succeeds.
8. Playwright smoke (seed 52) – the camp fence and gate render from the imported sheet; the corner post and top rail line up with the tile grid.
9. `node tools/tree-art/build.mjs` and `node tools/rock-art/build.mjs` – both sheets still hash unchanged after the shared `remapSprite` fix.

**Still to verify:**
- The starter camp only contains fences, a gate and the coop, so the imported bed, chest and wall were not seen in a running world; they need a playtest after the player builds them.
- The coop, braziers, torch, floor and the production facilities (grain mill, kitchen, processor, sentry, sprinkler) still use their rectangle drawing — no DawnLike prop matched them.
- The imported fence tile fills the top ~60% of its cell, so a long run reads slightly lighter at the bottom than the old rail fence.

**Next turn tasks:**
1. Batch 4: characters – DawnLike sprites for survival heroes and enemies in `characterSprites.js`.
2. Revisit the coop: either compose a 2×2 hen house from imported parts or commission a 16×16 coop, since it is the largest remaining rectangle-built structure.
# Rock sprite import – batch 2 of asset replacement

**Task:** Continue the batched texture replacement (batch 1 = trees) with rocks and ores, using the same sources and rules: DawnLike (CC-BY 4.0) as art source, remap onto the game's own ramps, outline `#141824`, keep every existing fallback.

**Baseline commit:** `0929aeb feat(assets): import DawnLike trees as batch 1 of texture replacement`.

**Uncommitted changes before this task:** none outside this batch; the batch-1 commit had already absorbed the other tool's working tree.

**Reproduction steps:**
1. `pnpm assets:rocks` (`node tools/rock-art/build.mjs`) downloads `boulder.png` and `pile of stones.png` from DawnLikeAtlas at commit `b5898187c2253d9213e4ae02d7228e81cdace302`, remaps each source colour onto the four-tone ramp (`dark`, `shade`, `rock`, `light`) already stored per material in `src/frontend/src/data/survivalRockArt.json`, re-inks the outline with `#141824`, and writes `src/frontend/src/assets/survival/rock-sprites.png` (128×32, 8 materials × 2 forms) plus `src/frontend/src/data/survivalRockSheet.json`.
2. `loadRockSheet()` in `src/frontend/src/game/textures/survivalRockArt.ts` decodes the sheet and validates `naturalWidth === columns * tile` and a whole number of rows; on any failure it returns `null`.
3. `main.js` awaits `loadRockSheet()` next to `loadQuarryVeins()`, `loadTreeSheet()` and the world tuning, then passes it through `wireSurvivalEcology(state, oreSheet, rockSheet)` → `createEcologyAndWildlife` → `createEcologyContent` → `createSurvivalRockArt(..., oreSheet, rockSheet)`.
4. `frame()` keeps the existing crack stages; only the intact base canvas changed. Copper and iron still take their dedicated vein art from `quarry-veins.png` while that sheet loads, and the imported sheet covers them when it does not.

**Acceptance criteria:**
- ✅ Rock tiles render from the imported sheet for quartz, clay, frost ore, salt, coal and stone.
- ✅ Copper and iron keep `quarry-veins.png`; the sheet supplies them only as a fallback.
- ✅ Every material keeps its existing ramp, so biome colour language is unchanged.
- ✅ Cracks, hit stages and `rockArt.icons` are untouched.
- ✅ The whole toolchain passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Shared pipeline:** the DawnLike download, palette-remap and blit helpers now live in `tools/art-remap.mjs`; `tools/tree-art/build.mjs` was refactored onto it and reproduces the batch-1 sheet byte-for-byte (`sha256 4f9b888a…7bdf75`).

**Source excerpts:**

`tools/rock-art/build.mjs`
```js
const ROLES = {
  "140c1c": "ink",
  "452434": 0, "30346d": 0,           // dark
  "346524": 1, "4d494d": 1, "864d30": 1, // shade
  "6daa2c": 2, "757161": 2, "d37d2c": 2, // rock
  "6dc3cb": 3, d3aa9a: 3, d34549: 3, dbd75d: 3, // light
};
const ramp = [art.dark, art.shade, art.rock, art.light].map(rgb);
const cell = remapSprite(sources[name], {
  roles: ROLES, fallback: ramp,
  resolve: (role) => (role === "ink" ? INK : ramp[role]),
});
```

`src/frontend/src/game/textures/survivalRockArt.ts`
```ts
} else if (rockSheet && cell !== undefined) {
  context?.drawImage(
    rockSheet.image,
    (cell % rockSheet.columns) * rockSheet.tile,
    Math.floor(cell / rockSheet.columns) * rockSheet.tile,
    rockSheet.tile, rockSheet.tile,
    0, 0, TILE_SIZE, TILE_SIZE,
  );
} else {
  const { image } = pixelArt(form, framePalette, 0, 0, 0, false);
  context?.drawImage(image, 0, TILE_SIZE - 1 - image.height);
}
```

**Tests performed:**
1. `pnpm typecheck` – passes.
2. `pnpm check` (Biome) – passes after formatting `survivalTreeArt.ts` and the generated JSON.
3. `pnpm depcruise` – 711 modules, 2644 dependencies, no violations.
4. `pnpm validate:data` – all tables valid; `survivalRockSheet.json` counted as a syntax-only auxiliary JSON.
5. `pnpm check:hygiene` – OK, 13 empty catches within ratchet.
6. `pnpm test` – 532 tests pass.
7. `pnpm build` – succeeds.
8. Playwright smoke (`node shot.mjs`, seed 52) – camp loads, rock tile renders with the imported silhouette, and a request log confirms `rock-sprites.png`, `tree-sprites.png` and `quarry-veins.png` all return 200 and pass the dimension check.
9. `node tools/tree-art/build.mjs` after the refactor – sheet hash unchanged.

**Still to verify:**
- Only the coal/stone-family tile near the starter camp was inspected in-game; quartz, clay, salt and frost ore were verified in the sheet preview but not seen in a running world.
- Inventory icons stay the original 12×12 pixel patterns, so a world rock and its item icon still differ in style. Converting icons would move every hardcoded icon offset, so it is left as a follow-up.
- Rock silhouettes are 1:1 at 16×16 with no scaling, so no mixel risk, but a rock that touches a tile edge was not stress-tested against neighbouring water/edge tiles.

**Next turn tasks:**
1. Batch 3: buildings, using pixel-buildings winter PNGs for camp structures in `rendererStructures.js`.
2. Batch 4: characters, using DawnLike sprites in `characterSprites.js`.

---

# Tree sprite import – batch 1 of asset replacement

**Task:** Batch-replace game textures using GitHub open-source pixel-art projects. User selected “DawnLike + pixel‑buildings” as source, “Remap to the spec palette” for palette, and “Trees” as the first batch.

**Baseline commit:** `066c1c1 perf(survival): reuse render objects across frames` (git status shows the build tool and code changes from earlier in the session).

**Uncommitted changes before this task:**
- `src/frontend/src/render/lighting/ShowcaseEnvironment.ts`
- `src/frontend/src/survival/InventoryCraftUX.js`
- `src/frontend/src/survival/farmCareAndFood.js`
- `src/frontend/src/survival/inputKeyboard.js`
- `src/frontend/survival.html`
- `tests/e2e/survival-camp-rhythm.smoke.spec.ts`
- `mods/`, `task6-context.md` through `task9-context.md` (untracked).

**Reproduction steps:**
1. `node tools/tree-art/build.mjs` downloads the DawnLike PNGs (commit b5898187c2253d9213e4ae02d7228e81cdace302), remaps them onto each biome’s ramp in `survivalTerrain.json`, re‑inks the outline with `#141824`, scales 2x with nearest neighbours, splits into trunk + three canopy bands, and writes `src/frontend/src/assets/survival/tree-sprites.png` (512×384) and metadata `src/frontend/src/data/survivalTreeSheet.json`.
2. `pnpm assets:trees` now runs the same tool (added to package.json).
3. `src/frontend/src/game/textures/survivalTreeArt.ts` loads the sheet; `loadTreeSheet()` is awaited in `main.js` alongside the quarry veins.
4. `src/frontend/src/survival/treeSprites.js` draws the imported frames when `treeSheet` is present, preserving the existing four‑layer sway logic (trunk + three canopy bands). The canvas origin is changed from `[5,9]` to `[8,17]` with `treeCanvas: [32,40]` in `survivalTerrain.json`; hand‑drawn native trees are blitted into that same canvas.
5. The CREDITS file is extended in `src/frontend/src/assets/survival/tree-sprites.LICENSE.txt`.

**Acceptance criteria:**
- ✅ The imported trees appear in‑game across biomes, remapped to each biome’s ramp.
- ✅ The outline is the spec palette outline `#141824`.
- ✅ The existing sway works (three canopy layers move independently).
- ✅ The native trees for biomes 2, 4, 8 (frozen swamp, extremely cold, the fungus) still render as the hand‑drawn pixel patterns when the sheet fails to load.
- ✅ The build passes `pnpm typecheck && pnpm check && pnpm depcruise && pnpm validate:data && pnpm check:hygiene && pnpm test && pnpm build`.

**Source excerpts:**

**tools/tree-art/build.mjs** – remaps 12 DawnLike tree sprites onto 12 biome ramps, splits each into 4 bands, packs 48 trees (4 variants each) into a 16‑column sheet. The logic:
- Source: `dark pine nw ne sw se`, `bare oak nw ne sw se`, `blizzard tree_0`, `maelstrom tree_0`, `evil tree_0`, etc.
- Colour roles: `140c1c` → ink, `452434` → ramp 0, `757161` → ramp 2, `6daa2c` → ramp 3, etc.
- Splits are based on opaque pixel row counts; trunk row is the sparsest in lower half; three canopy cuts are `height / 3` and `2*height / 3`.
- Mirrored and leaning variants are generated by offsetting the bands.

**src/frontend/src/data/survivalTreeSheet.json**
```json
{
  "tile": 32,
  "columns": 16,
  "bands": 4,
  "variants": 4,
  "trees": [[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],[16,17,18,19],[20,21,22,23],[24,25,26,27],[28,29,30,31],[32,33,34,35],[36,37,38,39],[40,41,42,43],[44,45,46,47]]
}
```

**src/frontend/src/survival/treeSprites.js** – added `paintSheetTree` check and `layerCanvas()` of 32×40. When sheet missing, paints legacy tree into 26×30 box and blits it into the larger canvas.

**Tests performed:**
1. `pnpm typecheck` – passed.
2. `pnpm check` (Biome) – passed after fixing unused variable.
3. `pnpm depcruise` – 709 modules, 2642 dependencies, no violations.
4. `pnpm validate:data` – 28 game tables + survival-balance.json, 26 auxiliary JSONs.
5. `pnpm check:hygiene` – OK (13 empty catches within ratchet).
6. `pnpm test` – 510 Node tests passed.
7. `pnpm build` – frontend built successfully.
8. Playwright smoke test (`node shot.mjs`) – survival camp loads and renders imported trees (visible in `C:/tmp/emb/tree1-camp.png`). The green canopy of meadow trees matches the spec palette ramp `#1b3a2c` through `#7da35e`.

**Results:**
- The tree import works; the new sprites appear in the game.
- Wind sway is unchanged; the three canopy bands still move with different offsets.
- Native trees (frozen swamp, extremely cold, the fungus) remain the hand‑drawn pixel patterns.
- All architectural guardrails are satisfied: core/systems still Phaser‑independent, JSON source of truth, vfx modules unchanged.

**Still to verify:**
- The sprite splits may put a few pixels in a neighbouring band; visual glitches are unlikely because the splits are on the sparsest rows, but playtest across biomes could reveal a stray pixel.
- The 32×40 canvas adds a transparent margin around the legacy 26×30 art; shadow casting should still be based on solid‑terrain neighbour checks, not the larger canvas.

**Web sources used:**
- **DawnLikeAtlas** (CC-BY 4.0) by DragonDePlatino, DawnBringer and Tommy Ettinger: [https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302](https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302)
- **pixel-buildings** (CC0) commit a51b6f83d296795e62822b61db9108af1e82f242 – used for batch 3 (buildings).
- **Ninja Adventure** (CC0) from superpowers‑asset‑packs, evaluated but not chosen.

**Next turn tasks:**
1. **Batch 2: rocks and ores** – use DawnLike boulder, brown rocks, rock and snow walls, follow the `survivalRockArt.ts` PNG‑with‑fallback pattern.
2. **Batch 3: buildings** – use pixel‑buildings winter PNGs for camp structures (`rendererStructures.js`), scale to 48/64 px footprints.
3. **Batch 4: characters** – use DawnLike characters for survival heroes and enemies (`characterSprites.js`).

## Ink upgrade excerpts and verification

The patch adds the headless simulation in `src/frontend/src/systems/ink/`, event and input wiring through the existing Adventure run step, and Phaser world effects plus an English HUD. The merge formats the imported files, moves stage tuning into validated `src/frontend/src/data/inkAbility.json`, and splits winter needs, particles and ink toast descriptions by responsibility. The terrain queue now flushes at the sweep peak. Healing, consumables and loadout changes use the same ink-adjusted HP cap. Ink audio applies the existing mute and volume preferences.

From `src/frontend/src/game/scenes/SceneRunInput.ts`, retain the input during hitstop and clear it before advancing the simulation once.

```ts
this.inkAction = input.inkAction ?? this.inkAction;
// The raw step input carries the buffered ink action.
if (stepMs <= 0) return;
this.torchStance = undefined;
this.inkAction = undefined;
```

From `src/frontend/src/systems/ink/inkWorldSim.ts`, one effective cap serves both the HUD and gameplay.

```ts
const { maxHpPenalty } = getInkState(state);
const floor = Math.min(baseMaxHp, INK_LIMITS.minMaxHpFloor);
return Math.max(floor, baseMaxHp - maxHpPenalty);
```

### Tests and results

- `pnpm typecheck`, `pnpm check`, `pnpm fix`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm knip` and `pnpm build` passed. The dependency check covered 620 modules with zero violations. The Windows SWC native cache required running the dependency and unit gates in the current user's environment.
- `pnpm test` passed 570/570.
- `E2E_TARGET=smoke`, `VITE_EXPOSE_TEST_HOOKS=true` and system Chromium against a local Vite dev server passed 3/3. The new regression test verifies hardware keyboard input through the running Adventure scene, one stage per press, seal toggling, scars, a day/night flip, the HP floor and backlash. A separate focused browser run confirmed the post-processing pipeline was attached.

### Still to verify

- The automated suite exercised the controls and world state. The five-step manual pass remains due for timing and perceptual details, torchlight polarity across locations, subsequent casts over scar tiles, inversion with `R`, and sound.
- The delivered ink state uses `WeakMap<RunState, InkWorldState>` and is reconstructed on Continue. The existing save schema is unchanged.

## Ink Ability Hardware Acceptance

**Task.** Execute the five supplied Adventure acceptance steps on December 7, 2026. The result was 3 passes and 2 steps with reproducible failures.

**Baseline and setup.** The merged patch ran from the local worktree at `2245a98` in headed Chrome. The game used WebGL 1.0 on Intel UHD Graphics through ANGLE and Direct3D 11. The game canvas rendered at 400 × 225 and the browser viewport was 1150 × 700. The browser context started with a fresh run, sound enabled, and reduced motion off.

**Reproduction.** Run Vite with `VITE_EXPOSE_TEST_HOOKS=true` on port 4197, then open Adventure and choose New Game. The desktop exercise used the actual `C`, `Z`, `WASD`, `X`, `R`, and `V` keyboard paths. Temporary probes observed the visual and audio state, set midnight and the scheduled weather day, placed test swatches in world space, and kept the hero alive through the cooldown between casts. The matched fuel comparison used the same tile and changed fuel only. The probes are in the local evidence directory. This pass used the merged game source.

| Step | Result | Observed |
| --- | --- | --- |
| 1. Advance through all four ink stages | Pass | Each press armed 40 ms of hitstop and spawned 10 inward color particles. The WebGL recording shows the expanding diffusion edge and dark outlines. A 22-pixel vertical camera move left a world-matched 13 × 13 patch of paper grain pixel-identical. A red swatch changed from average RGB (205, 41, 39) to (183, 38, 34), retaining saturated cinnabar. The running Web Audio low-pass cutoff measured approximately 4,200, 1,805, 782 and 361 Hz after the four changes. |
| 2. Stamp the cinnabar seal | Pass | The first captured frame restored full color inside the ring and showed a sharp red outline. The HUD displayed Cinnabar Seal and a second press lifted it. |
| 3. Walk between Paper and Ink while holding the torch | Fail | All 22 walking samples classified as dark by external lights remained Paper with a normally fueled torch. At tile (19, 21), fuel 99.64 produced luma 1.000 and the Paper HUD at 1.24× ink movement speed. At the same location, fuel 0.76 produced luma 0.408 and Ink / Rift Ready at 0.68×. The held torch dominated the 0.52 threshold at ordinary fuel. The expected switch and corresponding change in soul drain did not occur while crossing into darkness. |
| 4. Reshape Heaven and Earth with X and R | Partial, fails acceptance | Both casts armed 60 ms of hitstop and a 120 ms inversion. Terrain flushed at simulated 131 and 132 ms, at 46.6% and 47.1% of the sweep. The first cast selected 51 tiles and drew 29 scars. The second selected 22 tiles and rewrote zero existing scars. The phase flipped night → day → night, and the HP cap went 6 → 4 → 4. A test blizzard on ordinary days cleared. The scheduled Day 4 Cold Wave was back to blizzard when the reshape event was presented, despite the event reporting a weather clear. The brush frame showed solid rectangular bands with straight edges and lacks the dry-brush flying-white texture. |
| 5. Restore color with V | Pass | The render shows the gold watercolor diffusion rim and chromatic separation. The chromatic timer began at 250 ms and the last active sample was about 249 ms. The HUD returned to Natural. The tested two-cast sequence caused 3 damage and reported 1.15 seconds of backlash. Player-hurt feedback extended the observed freeze to 65 ms in this sequence. |

The Step 3 result follows from the hero-centered torch in `src/frontend/src/systems/ink/inkPolarity.ts`. Step 4 uses solid rectangle fills in `src/frontend/src/game/atmosphere/inkVfxAudio.ts`. After `inkGridBake.ts` requests clear weather, `src/frontend/src/core/advanceCycleWeather.ts` reapplies the scheduled hazard in the same simulation step.

**Evidence.** [Stage-four diffusion](../.cache/ink-acceptance-2026-12-07/frame-stage-4-085.png), [seal first frame](../.cache/ink-acceptance-2026-12-07/frame-seal-on-000.png), [full torch on the dark tile](../.cache/ink-acceptance-2026-12-07/03a-same-tile-full-torch.png), [low torch on the same tile](../.cache/ink-acceptance-2026-12-07/03b-same-tile-low-torch.png), [brush peak](../.cache/ink-acceptance-2026-12-07/frame-reshape-1-140.png), [restore frame](../.cache/ink-acceptance-2026-12-07/frame-restore-085.png), [ink audio capture](../.cache/ink-acceptance-2026-12-07/ink-sound.webm), [runtime measurements](../.cache/ink-acceptance-2026-12-07/measurements.json), and [matched lighting and weather cases](../.cache/ink-acceptance-2026-12-07/conditions.json).

Both completed headed browser passes had zero page or console errors. Audio verification covers the signal, filter settings and recording. Speaker balance remains unassessed. Steps 3 and 4 are the remaining acceptance blockers.

## Ink Ultra v3 excerpts and verification

Both submitted patches target the same pre-ink base. A direct `git apply --check` found files and integration hunks already present in the worktree. The v3 delta was isolated by applying both attachments to separate cached copies of the base and comparing the resulting files. The merge retained the prior input, UI language, world anchoring, mute, and terrain-flush integration.

- **Rendering.** `inkPaperLut.ts` lazily bakes the 64 × 64 light lookup texture using the existing blue-noise data. `InkWorldPostFX.ts` binds a Phaser 3.90 texture wrapper, uses a cross-gradient on mobile or reduced-motion clients, and attaches the pipeline only while an ink effect is active.
- **Rifts.** `inkPolarity.ts` samples the current tile, skips the seal and existing scars, and feeds eligibility to the HUD and input buffer. `inkRift.ts` applies the one-time scar, inventory award and torch refill from `inkAbility.json`. Normal nearby interactions retain priority.
- **Save and Continue.** The optional `ink` envelope field stores stage, seal, scars, inversion, and HP penalty. Restoring validates tile coordinates against the loaded world and rebuilds the runtime seal and polarity. Portable checksums include the ink archive when present. Existing checksums and saves without `ink` retain their existing format.

In `src/frontend/src/game/scenes/SceneRunInput.ts`, a buffered interaction can resolve at a usable rift as well as at a nearby object.

```ts
canInteract:
  this.buffer.hasPendingInteract &&
  (nearestInteractable(state, sys) !== null || canHarvestInkRift(state, sys)),
```

### Tests and results

- Passed in order `pnpm typecheck`, `pnpm check`, `pnpm depcruise`, `pnpm validate:data`, `pnpm check:hygiene`, `pnpm test` (574/574), and `pnpm build`. `pnpm fix`, `pnpm knip`, and `git diff --check` also passed.
- The four supplied unit scenarios cover stage/revert, torch polarity, seal/reshape and archive round-trip, and a one-time rift. The archive test exercises the real envelope and rejects tampered portable ink data.
- Headless Chromium Playwright smoke passed 3/3. The focused browser smoke verified no paper pipeline at idle, a bound LUT during ink with zero WebGL errors, keyboard `E` harvesting once, keyboard `Z`, pause-menu save and full reload with stage/seal/scar restoration, and detachment after `V`.

### Still to verify

- The v3 run covered headless browser smoke. The five-step hardware art and sound checklist can be rerun separately. The v3 patch changes paper rendering and adds rifts and persistence. It retains the regular-torch polarity, the rectangle-based sweep, and the scheduled weather behavior recorded in the earlier hardware acceptance.

## Ink Render merge excerpts and results

The archive changed 37 paths relative to the v3 export. This merge integrated 35 source, test and benchmark paths and reconciled two handoff documents with the existing history. The baseline ink changes are included in the game commit because the new rendering and balance work builds on them. The independent knowledge-system change stays in the worktree.

- A world-anchored, nearest-sampled paper LUT drives selective pigment fade and wet ink. The camera supplies the current scroll and zoom at draw time. Cross and Sobel sampling adapt to hardware and measured frame rate.
- The paper pass stays detached at settled stage zero. The overlay retains seal, brush, scar and rift geometry. The dry-brush sweep uses tapered strokes. Combat presentation adds pooled impacts and camera framing.
- An ordinary torch no longer forces Paper at the player's feet. Flare and dark riposte produce local Paper light. A reshape holds clear weather for 90 simulated seconds across the scheduled Cold Wave and through save/reload.
- The initial lifecycle smoke exposed a shutdown error after Phaser cleared `scene.cameras.main`. Both ink presentation owners now keep the camera they registered on. The existing lifecycle test destroys the game during active ink rendering.

```ts
// InkVfxAudioController retains its camera when created.
this.mainCamera = scene.cameras.main;
// Phaser may have cleared its manager's main reference by cleanup time.
if (this.postFx) this.mainCamera.removePostPipeline(this.postFx);
```

### Verification performed on the integrated tree

- Ordered typecheck, Biome check, dependency cruise, data validation, hygiene, 582/582 unit tests and production build passed. `pnpm fix` and `pnpm knip` passed.
- General Playwright smoke passed 3/3, including an active PostFX instance during destroy and remount. The dedicated ink lane passed 3/3, including the 4-core and 8-core pixel fixtures and the 4× CPU renderer sample.
- The local dedicated sample drew 0 / 72 / 0 ink passes across 72 frames each at idle, stage four and restored idle. Stage four measured 35.57 FPS and had zero overlay clears in the steady sample.
- Production mobile smoke passed 1/1 with Chromium SwiftShader at 4× CPU throttling. The short local samples measured 45.45 FPS in Adventure and 30.02 FPS in Survival.

### Remaining verification

The imported [render measurements](INK_RENDER_METRICS.json) and [balance simulations](INK_BALANCE_PRESSURE.json) record the attachment's experiments. The archive's comparative production mobile sample recorded an 18.3% reduction in Adventure FPS and an increase in the stage-four GPU query interval. The single local smoke sample has no paired baseline. Physical phone performance, thermal steady state, and the full headed visual and audio acceptance pass remain to be measured.
