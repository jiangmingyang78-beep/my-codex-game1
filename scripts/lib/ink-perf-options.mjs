import assert from "node:assert/strict";

// A bare switch enables the diagnostic. Never echo invalid arguments, which may be private.
function flag(args, key) {
  let enabled;
  for (const [i, arg] of args.entries()) {
    if (arg !== key && !arg.startsWith(key + "=")) continue;
    assert.equal(enabled, undefined, "Duplicate " + key);
    const next = args[i + 1];
    const value = arg === key
      ? (next === undefined || next.startsWith("--") ? "true" : next)
      : arg.slice(key.length + 1);
    assert.ok(["true", "false", "1", "0"].includes(value), "Invalid boolean for " + key);
    enabled = value === "true" || value === "1";
  }
  return enabled ?? false;
}

export function parseInkFlags(args) {
  const steadyInk4 = flag(args, "--steady-ink4");
  const traceInk4 = flag(args, "--trace-ink4");
  const has = (name) => args.some((arg) => arg === name || arg.startsWith(name + "="));
  assert.ok(!steadyInk4 || !has("--reshape-only"), "--steady-ink4 requires the stage 4 route");
  assert.ok(!traceInk4 || (steadyInk4 && !has("--url")),
    "--trace-ink4 requires --steady-ink4 and the built-in local preview (no --url)");
  return { steadyInk4, traceInk4 };
}

// Only allow known numeric or boolean metrics across the page-to-CLI boundary.
// The CDP summary has its own event allowlist and local thread identifiers.
function metrics(value, keys) {
  const out = {};
  for (const key of keys.split(" ")) {
    const v = value?.[key];
    if (v === null || typeof v === "boolean" || Number.isFinite(v)) out[key] = v;
  }
  return out;
}

function screen(value) {
  const out = metrics(value, "visibleMs assetsReadyMs totalBytes");
  for (const key of ["js", "fonts", "portraits"]) {
    out[key] = metrics(value[key], "requests bytes");
  }
  return out;
}

const counters = "frames p95Ms meanMs maxMs textureUploads uploadPixels drawCalls meanDrawCalls " +
  "meanUniformWrites inkDrawCalls compilations links driverMs gpuFrameMedianMs gpuFrameSamples " +
  "inkSteadyDraws inkCinematicDraws meanBlendChanges meanAdditiveChanges meanLightDraws meanInkPixels layoutCount layoutMs";

export function inkReport(report) {
  const out = {
    browser: /^\d+(?:\.\d+){1,3}$/.test(report.browser) ? report.browser : "unknown",
    viewport: metrics(report.viewport, "width height"),
    renderer: {
      swiftShader: /swiftshader/i.test(report.renderer.name),
      ...metrics(report.renderer, "parallelShaderCompile"),
    },
    ...metrics(report, "uncapped mobile seed"),
    title: screen(report.title),
    adventureChooser: screen(report.adventureChooser),
    warmup: metrics(report.warmup, "readyAtMs pixelDraws"),
  };
  for (const key of ["stage1", "stage2", "stage3", "stage4", "invert", "steady"]) {
    out[key] = metrics(report[key], counters);
  }
  out.steady.ink4 = metrics(report.steady.ink4,
    "readyAtStart outsideStageFrames noInkDrawFrames over100Ms over250Ms valid");
  if (report.traceInk4) out.traceInk4 = report.traceInk4;
  return out;
}
