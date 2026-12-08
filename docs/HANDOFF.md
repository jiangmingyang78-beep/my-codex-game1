# Tool & Changed Files

Codex verified the full production Playwright suite for the 01–40 merge on `6f20ac2`. [AI_HANDOFF.md](AI_HANDOFF.md) covers reproduction, failure evidence, and prior merge history.

- `tests/e2e/adventure-result-keyboard.smoke.spec.ts` (41L)
- `tests/e2e/adventure-torch-shortcuts.smoke.spec.ts` (62L)
- `tests/e2e/survival-banyan-visit.smoke.spec.ts` (86L)
- `tests/e2e/survival-excavation-tools.smoke.spec.ts` (71L)
- `tests/e2e/survival-feedback.smoke.spec.ts` (49L)
- `tests/e2e/survival-kiln-deposit.smoke.spec.ts` (115L)
- `tests/e2e/survival-ocean-milk-pool.smoke.spec.ts` (118L)
- `tests/e2e/survival-waystation-save-retry.smoke.spec.ts` (79L)
- `tests/e2e/survival-well-details.smoke.spec.ts` (77L)
- `tests/e2e/touch-ergonomics.smoke.spec.ts` (96L)

# Verified Items

- Windows Chrome with D3D11 ran all 648 production cases in 29 minutes. First pass 636 passed, 12 failed, 0 skipped.
- Every failed case passed on targeted rerun. Reconciled results cover 648 distinct cases with zero unresolved failures or skips.
- Typecheck, fix, Biome, dependency restrictions and budget, data and hygiene, Knip, production build and bundle budget, 693 unit tests, and 8 simulation checks passed.

# Unverified & Known Risks

- Physical touch behavior and Stage IV GPU frame timings are still unverified.

# Locked Interfaces & Constraints

- Keep Phaser 3.90.0 and the existing Adventure journal, save scope, and browser storage fallback.
- Preserve VFX interfaces, shared `INK_GPU_THRESHOLDS` and synchronous ink invert and reshape flushing.
- Clock-controlled browser scenarios still dispatch normal input and assert unchanged gameplay costs. Use a short output path for the Windows persistent-browser crash fixture.

# Next Turn Tasks

1. Profile Stage IV ink fluid and lighting on physical desktop and mobile GPUs.
2. Playtest touch input on physical devices.
