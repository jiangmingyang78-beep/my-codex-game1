# Survival river camp baseline

[Task](../prompts/art-baseline.md) · work/art-baseline · reviewer pending.
Original branch baseSha 46e328728489b4a7f90ec97a4398f1198c469aeb
Integration base 44f66d8fbcc34232308121893b58b10d48882d1e
Build source 30c754bb806236b2d5d3f05824797437b5d08c14
PR #142 reference 69c07fb08b1565f30bf7c9cc67835b554756362b

The intervening main changes cover docs, CI and a CI test, no game sources.
The branch advances by fast-forward. Preserve the #138 handoff entry.
PR #142 remains independent. Its shared index line must coexist at integration.
No production, snapshot, workflow, renderer or save changes.

Changed paths and line counts
- tests/e2e/art-camp.fixture.ts 208, survival-feedback.visual.spec.ts 291 (+29)
- docs/prompts/art-baseline.md 40, docs/handoffs/pack-art-baseline.md 40
- docs/AI_HANDOFF.md +1

Run E2E_TARGET=snow-night pnpm exec playwright test survival-feedback.visual.spec.ts
with --list first. Select the new case with -g "River camp". Outputs are in
the test output directory. Fresh test contexts only. Seed 42, tile (58,6),
east, camera (744,-8), native 384x224 and viewport 1280x720. Fixture grants
test materials and Ironworking, uses normal build actions, settles springs
and discards transient construction sparks. Sample 60 draws at 1/30 s.
The fixed weather clock is visual staging, not elapsed gameplay or a benchmark.

Checks on 2026-12-23
- GitHub Pages run 51420419277, verified-game-1 artifact 17697834401.
  Used its bundled Survival in isolated Chromium 143.0.7499.0 with Playwright
  1.57.0. Only the test-side URL and bootstrap binding were adapted to the
  compiled module. Forced Canvas. Failed early probes revealed construction
  transients and restored inventory. After isolation, the focused test passed
  with six repeat PNG pairs equal, distinct scenes and missing-canvas rejection.
- Separate strict TypeScript check on the fixture, spec and browser fixture passed.
  Original snow-night config discovered all three tests in this spec.
- No full source Vite execution, repository-wide gates, physical device or
  independent acceptance claimed. Supplemental SwiftShader trial hit the
  local 30 s test limit. No gate or timeout adjustments.
- Next verify the source target and applicable gates on the integration head.
  Keep owner images and captures outside the production tree.
