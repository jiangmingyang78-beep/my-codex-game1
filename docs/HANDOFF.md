# Tool & Changed Files

Codex · 2026-12-15 · R11 on 09e67c6. The previous Ink IV handoff is in 09e67c6:docs/HANDOFF.md.

- src/frontend/src/survival/terrainSprites.js (256, near limit), rendererTerrain.js (270, near limit), staticTerrainCache.js (147).
- tests/opaqueTerrainParity.js (117), tests/e2e/survival-terrain-normals.smoke.spec.ts (36).

# Verified Items

Local Node 24 with a module loader passed 47 focused tests. Canvas comparisons against 09e67c6 matched all diffuse and normal bytes across 832 opaque and 44 fallback samples. Four seeded terrain sweeps matched. Both static cache settings matched over 102 renderer samples each.

# Unverified & Known Risks

Check the Chromium parity test in the PR workflow. The alpha gradient is synthetic. The original rejected experiment supplied a hash but no complete source image. Seed 52 local Canvas measurements showed fewer cold readbacks but no consistent warm improvement. Initial unlit tiles still need a lazy bake. Real WebGL frame pacing and hardware performance remain unmeasured.

# Locked Interfaces & Constraints

Only newly lit, opaque 16×16 ground and water tiles use the indexed bake. Keep the existing normal pairing WeakMap, cache keys, stamp order and generic Canvas readback policy. The optional trailing lit flag defaults to false. No persistence changes.

# Next Turn Tasks

Compare cold walks to the same landmark, standing and returning on a hardware GPU. Separate timing from readback instrumentation.
