import { timingIssues, visualIssues } from "./lighting-stress-checks.js";
import { nextStage, readReport, saveReportAndNavigate, trialCount } from "./lighting-device-run.js";

const diagnostics = new Set();
const describe = (value) => value?.stack ?? value?.message ?? String(value);
window.addEventListener("error", (event) => {
  if (event.message) diagnostics.add(describe(event.error ?? event.message));
  else if (event.target.src || event.target.href) diagnostics.add(`Resource error: ${event.target.src || event.target.href}`);
}, true);
window.addEventListener("unhandledrejection", (event) => diagnostics.add(describe(event.reason)));
window.addEventListener("webglcontextlost", () => diagnostics.add("WebGL context lost"), true);
for (const level of ["error", "warn"]) {
  const original = console[level].bind(console);
  console[level] = (...values) => {
    const message = values.map(describe).join(" ");
    if (level === "error" || /GL_INVALID|CONTEXT_LOST|WebGL.*(?:error|failed|warning)|shader.*(?:error|failed)/i.test(message)) {
      diagnostics.add(message);
    }
    original(...values);
  };
}

async function captureStage({ workload }, captureCombined) {
  const screenshots = {};
  const issues = [];
  let result = null;
  try {
    const [, test] = await Promise.all([import("../src/main.tsx"), import("./lighting-stress.js")]);
    const fixture = await test.openLightingScene();
    if (workload === "visual") {
      result = await test.checkLighting(fixture, (side, png) => { screenshots[side] = png; });
      issues.push(...visualIssues(result));
    } else {
      const cadence = await test.displayCadence(fixture);
      result = { cadence, ...await test.sampleLightingFrames(fixture, workload, cadence.p50) };
      issues.push(...timingIssues(result));
      if (captureCombined) {
        const png = await test.captureLightingFrame(fixture);
        if (png) screenshots.combined = png;
      }
    }
  } catch (error) {
    issues.push(describe(error));
  }
  return { result, issues, diagnostics: [...diagnostics], screenshots };
}

try {
  const report = readReport();
  const stage = report && nextStage(report);
  if (!stage) throw new Error("Open the device test page to start a lighting suite.");
  const label = stage.trial ? `Trial ${stage.trial} of ${trialCount} · ${stage.workload}` : "Lighting readback";
  document.title = `Emberwood · ${label}`;
  const { screenshots, ...capture } = await captureStage(stage, stage.workload === "combined" && !report.screenshots.combined);
  Object.assign(report.screenshots, screenshots);
  report.issues.push(...capture.issues.concat(capture.diagnostics).map((message) => `${label}: ${message}`));
  if (stage.trial) report.trials.push({ ...stage, ...capture });
  else report.visual = capture;
  if (!nextStage(report)) report.finishedAt = new Date().toISOString();
  saveReportAndNavigate(report);
} catch (error) {
  const root = document.querySelector("#root");
  const link = document.createElement("a");
  link.href = "./lighting-device.html";
  link.textContent = "Return to the device test";
  root.replaceChildren(`${error.message} `, link);
}
