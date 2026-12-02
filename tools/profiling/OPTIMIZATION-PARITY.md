# Optimization 161–200 differential checks

These drivers compare the candidate with a separate, unchanged copy of the
project. The reference must include all source, frontend configuration and test
fixtures, with the same installed dependencies available to both trees.
Keep the reference under the candidate workspace (for example `.cache/`) so
the development server's filesystem allowlist can read it.

The baseline for this merge is `.cache/optimization-merge-20261202/baseline`:
HEAD `25e772f` **plus the existing uncommitted Batch 18–21 work**. A checkout of
the commit alone is not the same reference. The drivers do not edit either tree.

From the repository root, run:

```powershell
node tools/profiling/verify-ai-parity.mjs .cache/optimization-merge-20261202/baseline
# Separate terminal: start the candidate development server.
$env:VITE_EXPOSE_TEST_HOOKS = 'true'
pnpm --dir src/frontend exec vite --host 127.0.0.1 --port 4193 --strictPort
# Test terminal:
$env:E2E_BASE_URL = 'http://127.0.0.1:4193'
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
node tools/profiling/verify-render-parity.mjs .cache/optimization-merge-20261202/baseline .cache/optimization-merge-20261202/render-parity
```

- AI fixtures compare ordered queries, trajectories, damage, loot-related events,
  spawning, heat exposure and terrain semantics across two isolated Vite module
  graphs. A test-only transform exposes the existing private movement helper;
  no game export is changed. These fixtures do not test the deliberate bow sound change.
- Browser fixtures compare actual Canvas pixels, query order, randomized weather
  input, rain impact callbacks, pool reuse and bounded cache behavior. Baseline
  biome constants share the unchanged candidate table because terrain rendering
  uses object identity. No simulation or rendering implementation is mocked.
  The driver first checks that the shared biome module matches the baseline.
- Browser fixture templates use `.js.txt` because the driver supplies their
  baseline module URLs. They are test inputs, not standalone game entries.
- The removed `makePixelHole` path and legacy weather-rendering factory are not
  restored. Tests exercise the current active weather renderer and current
  `runTerrain` owner.

Fixtures were adapted from the user-provided optimization package and then run
against this project's actual pre-merge snapshot. Operation counts are local
workload measurements; they are not overall FPS or physical-device benchmarks.
