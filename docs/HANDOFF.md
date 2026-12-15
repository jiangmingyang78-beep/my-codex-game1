# Tool & Changed Files

Codex · 2026-12-15 · Ink IV diagnostics on e4aa0e7. Previous CI handoff remains at e4aa0e7:docs/HANDOFF.md.

- scripts/check-runtime-perf.mjs (169), scripts/lib/runtime-perf-browser.mjs (218).
- scripts/lib/ink-perf-options.mjs (72), ink-trace.mjs (105), ink-trace-summary.mjs (107).
- tests/inkRuntimePerf.test.js (141), inkTrace.test.js (106), inkPerfOptions.test.js (60).
- tests/e2e/ink4-diagnostic.smoke.spec.ts (24).

# Verified Items

Node 24 passed all 13 focused tests and syntax checks. Tests cover false/0, duplicate and invalid switches, resource summaries, transient draws, missing marks, trace limits and cleanup.

# Unverified & Known Risks

Use the production Chromium smoke test for the two CLI runs. Local Chromium was unavailable. Software rendering and event overlap do not establish a hardware GPU bottleneck.

# Locked Interfaces & Constraints

The default report retains its resource breakdown. Ink IV reports omit paths, raw renderer strings and OS thread identifiers. The extra CDP capture requires both --steady-ink4 and --trace-ink4 on a local preview. It retains 120 intervals, including slow and no-draw frames.

# Next Turn Tasks

Keep cold and warm measurements separate when investigating Survival normal-map readback. Preserve exact RGBA values including translucent edges.
