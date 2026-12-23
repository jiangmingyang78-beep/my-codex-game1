# survival-matrix · 2026-12-23

- Task [survival-matrix](../prompts/survival-matrix.md) · PR-C · baseSha `fe2cef0374533607a4a96e044ef020f957946846`
- Run the full PR browser matrix on Survival, adapters, timeline and HTML changes without a label. Default to running when the file list may be incomplete.
- Preserve the existing full-e2e opt-in for other browser paths, non-PR jobs, Windows, smoke, performance, size budgets and final acceptance.
- Parsed both YAML layers, checked Bash syntax and modeled 11 path/label cases with Node path.matchesGlob. This does not execute paths-filter. Inspect changes and acceptance on Actions.
- This workflow-only candidate should skip the unlabeled PR matrix. Verify a positive match on the first affected PR. CI configuration and reference docs only, no game edits.
- Automatic checks pending at preparation. Independent reviewer pending. No merge, deployment or owner acceptance recorded.

## Changed files and final line counts

- `.github/workflows/ci.yml` — 264 (≥240)
- `docs/ci-matrix.md` — 79
- `docs/ci-pages.md` — 128
- `docs/prompts/survival-matrix.md` — 13
- `docs/handoffs/pack-survival-matrix.md` — 16
