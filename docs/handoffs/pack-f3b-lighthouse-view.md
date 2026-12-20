# F3-B · Eastern beacon in the deer view
Owner task on `feat/f3b-lighthouse-view` · [index](../AI_HANDOFF.md) · [F3-A](pack-f3a-lighthouse.md)
baseSha `1f267f8d3ecf11e7af9869802530e6c7f24eb461` (main).

## Read-only scope
- Compile-time lighthouse defaults to false. Only the isolated Playwright page enables it.
- Show both historical traces at final_beacon (B4 then F1). Neither implies a discovery or receipt.
- Project valley cover from the world journal and camp day. Below 50 the light remains visible at 55% opacity.
- The roof, stone joints and maintenance text persist. No color change, animation or audio.
- No combat, event, save, reward or win change. Owner to schedule star-ring alignment separately.
- Owner to confirm fixed traces or a future discovery source before enabling. Independent Prompt R pending.

## Files and line counts
- src/frontend/src/core/features/flags.ts 46
- src/frontend/src/features/forestEdge/view/DeerView.tsx 101, LighthouseCard.tsx 70
- tests/e2e/world-v6.dev.spec.ts 343 (appended fixture in the registered development suite)
- docs/AI_HANDOFF.md (+1), this pack

## Local evidence on baseSha plus candidate changes
- Linux, Node 24.24.0, pnpm 10.26.1. Final SHA and CI status in draft.
- Passed typecheck, check, validate:data, check:hygiene, depcruise, depcruise:budget, build, check:production and check:bundle.
- Targeted units 13/13, full suite 1383/1383.
- All 56 disabled dist JS files scanned raw and escape-decoded against 15 distinct F3-A strings. Zero hits.
- No full E2E, manual device play, Chinese visual review or deployment.
- Chromium 147.0.7727.0 passed world-v6 Eastern beacon and Root Veins 2/2 and production desktop/touch gate 6/6.
