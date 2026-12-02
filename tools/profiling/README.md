# Survival Canvas performance capture

Launch Vite from `src/frontend` on port 4179. From the repository root, run `node tools/profiling/capture-survival.mjs <output-directory>`. Specify `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` for an existing Chromium binary. The script uses the existing Playwright dev dependency.

It records two CDP Performance JSON files in one Headless Chromium instance with separate clean browser contexts. Both captures use seed 42, night 4, light snow, a 1024 × 640 viewport and a 384 × 224 game canvas, at DPR 1. The calm setup begins at the same night time with an expired raid. The raid overlay starts with the real raid scheduler and normal enemies. Both samples run around 6.5 seconds after a short warmup. The wrappers live only in the test HTTP responses.

Load either `Survival-calm.json` or `Survival-raid.json` in [Perfetto UI](https://ui.perfetto.dev/). The bundled SQL was run with Perfetto v59.1. Run `trace_processor query -f tools/profiling/survival-annotations.sql <file.json>` on either trace to reproduce the timelines. The CSV reports elapsed slice duration. Render and simulation scopes can nest inside `EW.frame`. Raster decoder events can run concurrently. Use the per-scope rows as comparisons, not additive frame costs.

The delivered samples used Headless Chrome 158 with SwiftShader. The traces show 0 and 4 visible raid enemies and 139 and 174 game callbacks. The import log documents Perfetto's overflow track for partially overlapping Chrome spans and one unlinked flow marker in each trace. The app timers were not affected by those flow links.
