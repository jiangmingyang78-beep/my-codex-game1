# Task: dual-device stability and loading phase 1

Baseline commit: bda26a77d6c824183dd8efedd61f735c7f3059a0. Initial working tree clean.
Working tree at export: clean. The phase commit includes browser lifecycle/audio adapters, viewport styles, Vite minification and vendor chunks, the bundle ratchet, mobile and recovery tests, CI wiring, and handoff documents. Game data, core/systems, VFX APIs, save format and dependencies retain their existing contracts.

## Reproduction
1. Install locked dependencies if necessary, then pnpm.cmd build and pnpm.cmd check:bundle.
2. pnpm.cmd test:smoke starts the existing dev smoke with test hooks; ordinary 16ms and stalled 500ms deltas are checked at real Phaser prestep.
3. pnpm.cmd test:smoke:mobile uses production preview, mobile touch 390x844/DPR 3 and CDP CPU 4x before navigation, launches Adventure and Survival, records drawn FPS + CDP JS heap/DOM snapshots and rejects console/page errors.
4. Set E2E_TARGET=stability and run pnpm.cmd exec playwright test for real driver loss/restore, overlapping background/BFCache reasons, audio resume, restored image content and Canvas fallback Continue. Clear E2E_TARGET afterwards.
5. Local Windows may require PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe. CI installs Playwright Chromium.

## Acceptance criteria
- Pixelated logical resolution does not scale with DPR; mobile dynamic viewport and touch behavior work.
- Background/context loss freezes update and audio; return never resumes while another suspension reason remains. In-flight audio unlocks cannot restart sound while away.
- Normal frame delta and game formulas/values are unchanged. Requested exceptional Phaser stall cap is 50ms; Survival keeps 35ms.
- Vendor assets remain stable after an app-only build change. Total/max-JS gzip budgets pass and cannot be raised relative to CI base SHA.
- All requested gates, desktop/mobile smoke and recovery checks pass; measurements and remaining real-device limits are documented.

## Implementation map and locked contracts
- game/createGame.ts keeps Phaser 3.90 logical pixels, zoom 1, pixelArt/roundPixels/no antialias; postBoot installs lifecycle before loop callback binding. Early gesture unlock remains active until that handoff.
- game/runtime/frameDelta.ts: safeFrameDelta(number): number, [0,50], non-finite -> 0; applied to game.step/headlessStep before engine managers and scenes.
- game/runtime/pageLifecycle.ts: bindPageLifecycle(options) returns { dispose, rendererRestored }. Its private reason flags own suspension; observed AudioContext statechange listeners block late resume work. All listeners are cleaned up.
- game/runtime/phaserLifecycle.ts: installPhaserLifecycle(Phaser.Game): void. Keep renderer RESTORE_WEBGL as the reconstruction boundary; reset loop delta and resume only owned game pauses. Do not replace Phaser resource restore handlers.
- game/audio/zzfx.ts adds lifecycleAudioContext(): AudioContext | undefined so suspended/pending contexts remain observable. runningAudioContext and all synthesis/VFX signatures remain unchanged.
- survival/survivalEntryLifecycle.js owns its runtimeSuspended flag, background save/input clear and timestamp reset. survivalEntryFrame skips all simulation/draw work while away; its original 35ms normal-frame clamp remains.
- Pointer bindings no longer own one-shot audio unlock/pagehide save. The shared lifecycle registers persistent gestures; no redundant save/event glue should be reintroduced.
- App viewport uses h-dvh; canvas CSS includes pixelated/touch-action/user-select/-webkit-touch-callout; Survival min-height uses 100dvh and keeps a 384x224 canvas.
- vite.config.js enables minify and assigns node_modules to vendor-phaser/vendor; core dependencies remain unchanged.
- scripts/check-bundle-budget.mjs: recursive level-9 gzip across dist/assets, rejects no JS/build, validates positive integer ceilings, optionally checks Git-base ceilings, --update-baseline only tightens whole-KiB ceilings. Public files outside assets are excluded. Current budgets are 2,148,352 total / 315,392 max JS bytes.
- scripts/run-mobile-smoke.mjs clears stale metrics, runs production mobile target without hooks and records full wrapper duration. Knip discovers check/run/validate scripts.
- CI runs budget after build, then desktop/mobile smoke after browser installation, uploads mobile duration/metrics/failure evidence. It uses a base SHA for the budget ceiling ratchet, including first-introduction handling.

## Results and review artifacts
See docs/DUAL_DEVICE_PHASE1.md for exact gzip/FPS/heap numbers, commands, architecture review and limitations. Local evidence lives in ignored .cache/stability and .cache/mobile-smoke; standalone docs retain key measurements for upload without this cache.

Baseline assets gzip 3,069,938 bytes; final 2,147,732 bytes (-30.04%). Largest JS gzip 1,202,743 -> 315,223 bytes. Minification contributes most of the reduction; chunk splitting stabilizes browser cache boundaries. A temporary app attribute edit left both vendor filenames and SHA-256 identical and was reverted.

## Relevant source excerpts / minimal diff
~~~ts
// game/runtime/frameDelta.ts
export function safeFrameDelta(deltaMs: number): number {
  return Number.isFinite(deltaMs) ? Math.max(0, Math.min(deltaMs, 50)) : 0;
}
// game/runtime/pageLifecycle.ts
const next = document.hidden || pageHidden || contextLost;
// State observers handle asynchronous unlock/focus resumes after suspension:
if (suspended && context.state === "running") {
  pausedAudio.add(context);
  void context.suspend().catch(console.warn);
}
// Canvas loss -> preventDefault + freeze. Phaser resource restore -> rendererRestored.
// All reason flags must clear before options.resume() and owned audio resume.
~~~

## Tests performed and results
- Ordered user gates: typecheck, check, validate:data, check:hygiene, depcruise, knip, test, build, check:bundle, test:smoke, test:smoke:mobile. All passed; 387/387 unit tests; dependency cruiser 0 errors/38 existing warnings, Knip only its existing run-ldtk hint. Final desktop smoke passed, production mobile passed at 20.60s command wall time.
- Additional fix, production-hook absence, Pages-style commit/base build, vendor cache isolation, real context recovery and fallback regression checks.
- Existing input test replaced its obsolete one-shot-unlock assertion with the new lifecycle ownership contract. New unit tests cover normal/stalled/non-finite delta, overlapping reasons, delayed audio resume, cleanup, invalid/raised bundle ceilings and missing JS assets.
- Recovery tests check actual WEBGL_lose_context, preventDefault and resource recovery, nonuniform screenshot pixels, zero draws while suspended, audio state and Canvas Continue. A repeat run caught a real pending-audio-resume race; statechange guards and its regression were added before final validation, then the full recovery test passed three consecutive runs.

## Still to verify
Verify real Android/iOS backgrounding, lock screen and GPU eviction, WebKit audio interruption, long sessions, network cache headers and the first remote CI run. Local mobile command wall times were 17.78s, 22.05s and 20.60s. The final Playwright run took 19.2s. FPS and heap snapshots cover short SwiftShader sessions.
