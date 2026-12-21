# G1-B · Scent field
Owner task on `feat/g1b-scent-field` · [G1-A](pack-g1a-wolf.md) · [roadmap](../EMBERWOOD_ROADMAP_v2.3.md)
baseSha `3ac3d99c45798c07577932089d71d923560ee68d` (main).

## Future Canvas integration
- Create one session-local createScentField({ width, height, retention, diffuseEvery }).
- Defaults are 128×128, 0.98 retained per tick and diffusion every 8 ticks. Tune at integration.
- Map confirmed passages to integer grid cells. Call deposit(species, x, y, amount) once per visit.
- Use deer, human or wolf and positive finite amounts. Out-of-grid writes do nothing and reads return 0.
- Call step(tick) once per consecutive local tick starting at 1, independent of render frames.
- Each step fades all three layers. Every Nth also averages 3×3 with clamped edges and a spare buffer.
- Read intensity(species, x, y) for opacity and footprintHeat(species, x, y) for log1p(visits).
- Visits never diffuse or fade. Discard the field on session end.
- Draw distinct colors and textures at grid resolution. Scale the low-resolution Canvas in the view.
- territoryMask(threshold) returns a fresh boolean array for wolf intensity >= threshold.
- Use a positive threshold. Compare adjacent entries at y * width + x to trace the boundary.
- Only external cross-era values supply "days ago". Never write back to futureEcology or Journal.
- No runtime imports, UI, persistence, combat, drops or scoring. Keep future client imports gated.

## Added files and evidence
- src/frontend/src/features/forestEdge/sim/scentField.ts (106 lines)
- tests/scentField.test.ts (97 lines)
- docs/handoffs/pack-g1b-scent-field.md (25 lines)
- Targeted runner passed 11/11 including six field tests. See draft for checks and timing.
- Independent review pending. Canvas integration and device testing remain outside this task.
