# Task 10 · Loach frame stability

- Baseline: 4b75af2204f50021635bbbfb69cdc33c2255bc5b
- Test: `tests/e2e/forest-amberstripe-brook-loach.smoke.spec.ts`
- Handoff: `docs/handoffs/pack-ci-loach-frame-stability.md` and one index line in `docs/AI_HANDOFF.md`.
- Evidence: production-7 in run 50239449933 missed dynamic x=554. Run 50242484348 passed.
- Leave the seed world before freezing time. Align pixel reads inside the map step and keep 24 samples.
- Locked: all pixel sets, reduced motion, time and proximity gates, save bytes, runtime, CI and budgets.
- Verification at submission: reviewed the source and both job logs. No local execution (GitHub-only).
- Pending: automatic PR checks and target coverage. Look for the named spec in Playwright output.
- Target command: `pnpm exec playwright test tests/e2e/forest-amberstripe-brook-loach.smoke.spec.ts --workers=1 --retries=0`.
- Unverified: prior per-frame timestamps and repeated-run stability.
- Reviewer: pending independent review.
