export const workloads = ["idle", "terrain", "enemies", "combined"];
export const trialCount = 3;
const storageKey = "emberwood-lighting-device-v1";

const stages = [{ workload: "visual" }];
for (let trial = 1; trial <= trialCount; trial++) {
  for (const workload of workloads) stages.push({ trial, workload });
}

export function readReport() {
  return JSON.parse(sessionStorage.getItem(storageKey));
}

export function nextStage(report) {
  return stages[report.visual ? report.trials.length + 1 : 0];
}

export function saveReportAndNavigate(report) {
  sessionStorage.setItem(storageKey, JSON.stringify(report));
  const step = nextStage(report);
  if (step) location.replace(`./lighting-device-frame.html?step=${report.visual ? report.trials.length + 1 : 0}`);
  else location.replace("./lighting-device.html");
}
