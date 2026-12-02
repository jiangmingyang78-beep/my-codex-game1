# Dual-device stability and loading: phase 1

Baseline: `bda26a77d6c824183dd8efedd61f735c7f3059a0`. Initial working tree clean.
Measured on Windows with installed Chrome, Chromium SwiftShader, Playwright 1.58.2.

## Changes and architecture review

- Phaser 3.90 already uses logical canvas pixels, rather than multiplying its backing store by device DPR. Keep `pixelArt`, `roundPixels`, `antialias: false`, explicit scale zoom 1, and CSS pixelated scaling. DPR 3 mobile tests check the actual backing width remains within the 1.5x cap. The Survival canvas remains 384x224.
- `game/runtime/pageLifecycle.ts` owns overlapping visibility, pagehide/BFCache and WebGL loss reasons. Lost events call preventDefault; simulation and running audio contexts suspend. Resuming one reason cannot override another. Gestures remain registered to retry audio unlock, including after interrupted resumes. Audio statechange observers re-suspend late gesture/engine resume completions while any reason remains active.
- Phaser retains ownership of rebuilding textures and pipelines. Resume only after its renderer `RESTORE_WEBGL` event. Reset loop delta, preserve an externally owned game pause, and dispose listeners on game destroy. Keep the preboot audio gesture listener until postBoot so early title clicks can unlock audio.
- Phaser loop callbacks clamp delta before global managers, scenes, physics and combat feedback receive it. Ordinary deltas are unchanged, exceptional deltas cap at 50ms. Survival retains its existing 35ms cap, freezes all frame work while away and resets its timestamp on resume. Background input clearing and saves belong to its lifecycle adapter; duplicate pagehide saves and one-shot audio listeners were removed from pointer bindings.
- Main viewport uses 100dvh; Survival document min-height uses 100dvh. Canvas styles prevent touch gestures, selection and iOS callouts.
- Vite minification is enabled and third-party modules split into `vendor-phaser` and `vendor`. A temporary application JSX attribute change was built and reverted: both vendor names AND SHA-256 hashes stayed identical. This verifies cache boundaries; the hosting server still controls HTTP cache headers.
- New browser adapters remain in game/runtime and survival, outside core/systems. No data, combat formulas, balance values, save schema/generation, dependency versions or VFX APIs changed. Normal game-speed timing remains unchanged; the explicitly requested stall clamp drops excessive elapsed time.

## Bundle comparison

Identical default production build inputs, recursively summing each file's gzip level 9 size under `src/frontend/dist/assets/`. Fonts, images and audio inside assets are included. HTML, env.json and other public files outside assets are excluded; this is a build budget, not measured network transfer or time-to-interactive.

| Metric | Baseline gzip bytes | Final gzip bytes | Change |
| --- | ---: | ---: | ---: |
| All assets | 3,069,938 (2,997.99 KiB) | 2,147,732 (2097.39 KiB) | -30.04% |
| Largest single JS | 1,202,743 (1,174.55 KiB) | 315,223 (307.83 KiB) | -73.79% |

Largest final JS: `vendor-phaser-H6HcJdkB.js`; other vendor: `vendor-BnPusKKZ.js` (60,560 gzip bytes). The reduction combines minification and changed chunk boundaries, not splitting alone.

`scripts/bundle-budget.json` caps total at 2,148,352 bytes and max JS at 315,392 bytes: fixed whole-KiB ceilings allow tiny commit/base URL string variation. No percentage growth allowance. `pnpm check:bundle --update-baseline` can only tighten ceilings and is explicit; ordinary checks never rewrite tracked budgets. CI compares the ceilings with the base commit, rejecting raised ceilings. A first introduction has no previous budget file.

A Pages-like build with 40-character commit SHA and `/Codex-Antigravity/` base passed production and budget checks: 2,147,864 total gzip bytes, same 315,223-byte max JS. Final dist restored to default base.

## Mobile weak-device smoke

Production preview, touch + isMobile, 390x844 CSS pixels, device DPR 3, CDP CPU slowdown 4x applied before navigation. Both Adventure and Survival start and render briefly, with zero console.error/pageerror enforced by the existing browser fixture. FPS counts distinct rAF frames that actually issue draws on the main game canvas, rather than sampling an idle browser rAF. Test instrumentation is injected by Playwright, absent from production code.

| Final sample | Average drawn FPS | Rendered frames / window | Used JS heap before → after | Allocated JS heap after |
| --- | ---: | --- | --- | ---: |
| Adventure | 36.44 | 46 / 1262.3ms | 39.81 → 54.19 MiB | 63.09 MiB |
| Survival | 28.04 | 38 / 1355.3ms | 44.84 → 59.61 MiB | 107.84 MiB |

The report also contains DOM document/node/listener counts. Memory is CDP JS heap, not total process/GPU memory or a heap-object dump. GC and navigation affect snapshots; brief growth/drop does not establish a leak. FPS is an emulated smoke observation, not a real-phone performance guarantee or a before/after FPS comparison.

The standalone performance command took 17.78s in the qualifying run, so it is wired into CI; final validation took 20.60s (test body 15.7s), with an earlier repeat at 22.05s. These are full wrapper timings, including runner/preview startup. Timing varies; no guaranteed <20s wall time or minimum-FPS gate is claimed. CI publishes metrics, duration, trace/failure reports. Real runner timing awaits the first GitHub run.

Recovery assertions are a separate `E2E_TARGET=stability` test: real `WEBGL_lose_context`, preventDefault, restored nonuniform image, frozen render loop while hidden, overlapping visibility/pagehide ownership, resumed audio, Survival BFCache roundtrip, and Adventure Continue with WebGL unavailable/Canvas fallback. It is not added to the short CI mobile command.

## Verification and reproduction

```powershell
pnpm.cmd typecheck
pnpm.cmd check
pnpm.cmd validate:data
pnpm.cmd check:hygiene
pnpm.cmd depcruise
pnpm.cmd knip
pnpm.cmd test
pnpm.cmd build
pnpm.cmd check:bundle
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm.cmd test:smoke
pnpm.cmd test:smoke:mobile
$env:E2E_TARGET = 'stability'
pnpm.cmd exec playwright test
Remove-Item Env:E2E_TARGET
```

All requested gates passed in order; 387/387 unit tests. After fixing a delayed audio-unlock race found during repeat validation, the complete recovery test passed three consecutive runs (46.2s total). Dependency cruiser: 0 errors, 38 existing warnings. Knip: pass with one existing redundant run-ldtk-test entry hint. Additional `pnpm fix`, production-hook check, Pages-like build and vendor cache isolation passed. Desktop smoke verifies ordinary 16ms stays 16ms and injected 500ms becomes 50ms at the real Phaser prestep boundary. Local Chrome was used because sandboxed default Playwright browser discovery was inaccessible.

CI changes: budget after build/production check, baseline-ref ratchet, mobile smoke after desktop smoke and Chromium installation, mobile metrics/failures uploaded. `knip.json` discovers all check/run/validate scripts, including the new budget and mobile runners. The existing Survival input test now verifies the removed one-shot audio/pagehide owners stay removed; dedicated lifecycle tests cover their replacement behavior.

Artifacts (local, ignored): `.cache/stability/{before,after,vendor-cache}.json`, ordered gate logs in `.cache/stability/`, `.cache/mobile-smoke/{metrics,duration}.json`, desktop screenshot `.cache/smoke-regression/headless-smoke.png`, recovery traces/screenshots under `.cache/ci-playwright/stability/`.

Still to verify on real devices and GitHub: Android/iOS lock and unlock, GPU eviction, Safari/WebKit AudioContext interruption, long sessions and memory trends, live cache headers, and the first remote CI run.
