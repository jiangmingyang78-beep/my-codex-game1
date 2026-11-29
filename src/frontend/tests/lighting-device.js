import { readReport, saveReportAndNavigate, workloads } from "./lighting-device-run.js";

const form = document.querySelector("#device");
const status = document.querySelector("#status");
const reportPanel = document.querySelector("#report");
const results = document.querySelector("#results");
const images = document.querySelector("#images");
const issues = document.querySelector("#issues");
const observations = document.querySelector("#observations");
let report;

function deviceDetails() {
  const reported = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const { platform, userAgent } = navigator;
  const nativeSafariCandidate = /^(Mac|iPhone|iPad|iPod)/.test(platform) &&
    /Version\/\S+ Safari\//.test(userAgent) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  return { reported, platform, userAgent, nativeSafariCandidate };
}

function median(values) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarize(trials) {
  return workloads.map((workload) => {
    const completed = trials.filter((trial) => trial.workload === workload && trial.result).map(({ result }) => result);
    const p95 = (key) => median(completed.map(({ timingMs }) => timingMs[key].p95));
    const sum = (key) => completed.reduce((total, trial) => total + trial[key], 0);
    return {
      workload, trials: completed.length, samples: sum("frames"), cpuP95: p95("cpu"), renderP95: p95("render"),
      intervalP95: p95("frame"), maxInterval: completed.length ? Math.max(...completed.map(({ timingMs }) => timingMs.frame.max)) : null,
      late: sum("overBudget"), missed: sum("estimatedMissedSlots"),
    };
  });
}

function showReport(report) {
  const table = document.createElement("table");
  const headings = table.createTHead().insertRow();
  for (const label of ["Workload", "Trials", "Frame work P95", "Render CPU P95", "Interval P95", "Max interval", "Late / estimated missed"]) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = label;
    headings.append(cell);
  }
  const ms = (value) => value === null ? "—" : `${value.toFixed(1)} ms`;
  const body = table.createTBody();
  for (const row of report.summary) {
    const cells = body.insertRow();
    for (const value of [row.workload, row.trials, ms(row.cpuP95), ms(row.renderP95), ms(row.intervalP95), ms(row.maxInterval), `${row.late} / ${row.missed}`]) {
      cells.insertCell().textContent = value;
    }
  }
  results.replaceChildren(table);
  issues.textContent = report.issues.length ? report.issues.join(" · ") : "Automated lighting checks passed.";
  const links = Object.entries(report.screenshots).map(([name, png]) => {
    const href = `data:image/png;base64,${png}`;
    const link = document.createElement("a");
    link.href = href;
    link.download = `emberwood-${name}.png`;
    const image = document.createElement("img");
    image.src = href;
    image.alt = `Lighting capture: ${name}`;
    link.append(image, name);
    return link;
  });
  images.replaceChildren(...links);
  reportPanel.hidden = false;
}

try {
  report = readReport();
  if (report) {
    for (const [key, value] of Object.entries(report.device.reported)) form.elements.namedItem(key).value = value;
    if (report.finishedAt) {
      report.summary = summarize(report.trials);
      showReport(report);
      status.textContent = report.device.nativeSafariCandidate ? "Finished on a Safari user agent." : `Finished on ${report.device.platform}. Apple Safari evidence is pending.`;
    } else {
      const resume = document.createElement("button");
      resume.type = "button";
      resume.textContent = "Resume test";
      resume.addEventListener("click", () => saveReportAndNavigate(report));
      status.append("A test is in progress. ", resume);
    }
  }
} catch (error) {
  status.textContent = `Unable to open the saved report. ${error.message}`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const device = deviceDetails();
  if (Object.values(device.reported).some((value) => !value)) {
    status.textContent = "Enter all three environment details.";
    return;
  }
  try {
    saveReportAndNavigate({
      schemaVersion: 1, startedAt: new Date().toISOString(), device, visual: null,
      trials: [], screenshots: {}, issues: [],
    });
  } catch (error) {
    status.textContent = `Unable to start the test. ${error.message}`;
  }
});

document.querySelector("#download").addEventListener("click", () => {
  const data = { ...report, observations: observations.value.trim() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "emberwood-lighting-device.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
});
