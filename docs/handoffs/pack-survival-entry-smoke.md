# survival-entry-smoke · 2026-12-23

- Task [survival-entry-smoke](../prompts/survival-entry-smoke.md) · PR-B · baseSha `fe2cef0374533607a4a96e044ef020f957946846`
- Expand the existing production entry smoke for both Chromium projects. Start seed 52, move west by keyboard or held D-pad touch, place a Mine marker, save, reload and remove the restored marker.
- Keep all three entries, local request and browser error checks, timeouts, retries, baselines and runtime unchanged.
- Traced inputKeyboard.js, inputWorldDialogs.js, save.js and survivalEntryModeChange.js against survival-map-receipts.smoke.spec.ts and mobile-runtime.smoke.spec.ts. Run pnpm test:gate on the shared build and inspect both Survival attempts.
- Require the same world, moved coordinates, marker target and bearing after reload. Exercise the standalone save path only. Keep flaky-test policy unchanged until stability is demonstrated.
- Automatic checks pending at preparation. Independent reviewer pending. No merge, deployment or owner acceptance recorded.

## Changed files and final line counts

- `tests/e2e/quality-gate.spec.ts` — 158
- `docs/AI_HANDOFF.md` — 19
- `docs/prompts/survival-entry-smoke.md` — 13
- `docs/handoffs/pack-survival-entry-smoke.md` — 15
