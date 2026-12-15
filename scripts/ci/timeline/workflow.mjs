// Match the last component so nested reusable calls ("quality / browser / ...")
// and the standalone, scheduled ci-e2e workflow share the same graph.
const names = new Map([
  ["Static checks, regression tests, and production smoke tests", "linux"],
  ["Windows build and Chromium smoke tests", "windows"],
  ["Playwright + SwiftShader entry and touch smoke", "smoke"],
  ["LDtk, balance data, and development Adventure regression", "adventure"],
  ["Accept verified build", "accept"],
]);

export function role(name) {
  const leaf = name.split(" / ").at(-1);
  return names.get(leaf) ?? leaf.replace(/ \(\d+ tests?\)$/, "");
}

export const isShard = (key) => /^(production-\d+|visual-snapshots)$/.test(key);

const stages = {
  setup: /^(Set up job|Initialize containers|Prepare containers|Start containers)/i,
  checkout: /actions\/checkout|Check out the exact comparison/i,
  dependencies: /pnpm\/action-setup|actions\/setup-node|Install locked dependencies|pnpm install|playwright install|Install Playwright/i,
  download: /actions\/download-artifact/i,
  playwright: /Run browser tests|Smoke 3 entries|Run development Adventure|Headless smoke|Mobile viewport/i,
  upload: /Upload |Export timing data|actions\/upload-artifact|Share the verified/i,
  acceptance: /Require all checks|Check every shard|Require a verified build|Check the packaged artifact/i,
  deployment: /actions\/deploy-pages@/i,
};

export function seconds(start, end) {
  const ms = Date.parse(end) - Date.parse(start);
  return ms >= 0 ? ms / 1000 : null;
}

export function phases(steps = []) {
  return Object.fromEntries(Object.entries(stages).map(([stage, pattern]) => {
    const values = steps.filter((s) => s.conclusion !== "skipped" && !/^Post /.test(s.name) && pattern.test(s.name))
      .map((s) => seconds(s.started_at, s.completed_at));
    return [stage, values.length && values.every(Number.isFinite) ? values.reduce((a, b) => a + b) : null];
  }));
}

export function publication(jobs) {
  const deploy = jobs.find((job) => job.key === "deploy");
  const step = deploy?.steps?.find((s) => stages.deployment.test(s.name));
  if (deploy?.conclusion === "skipped" || step?.conclusion === "skipped") return "skipped";
  if (step?.conclusion === "success") return "deployed";
  return step?.conclusion ?? null;
}

// Model ci.yml, check.yml, opt-stack-gate.yml, ci-e2e.yml and deploy-pages.yml.
// Before #41, discovery happened inside plan. Adventure is a sibling of plan.
function graph(keys) {
  const quality = keys.has("changes") || keys.has("accept");
  const root = keys.has("configure") ? ["configure"] : [];
  const verify = ["linux", "windows"];
  const optional = (key) => keys.has(key) ? [key] : [];
  const early = optional("before-verify");
  const discovery = optional("browser-plan");
  const checked = [...verify, ...optional("before-matrix")];
  const browser = quality ? ["changes", ...checked, ...discovery] : [];
  const matrix = [...keys].filter(isShard);
  return new Map(Object.entries({
    configure: [], changes: root, "before-verify": root,
    linux: [...root, ...early], windows: [...root, ...early],
    "browser-plan": ["changes", ...early], "before-matrix": [...verify, ...discovery],
    measure: checked, "perf-and-bundle-gate": ["measure"], smoke: checked,
    plan: browser, adventure: browser,
    ...Object.fromEntries(matrix.map((key) => [key, ["plan"]])),
    "visual-and-e2e": ["plan", ...matrix, "adventure"],
    accept: [...browser, ...early, keys.has("optimization") ? "optimization" : "perf-and-bundle-gate", "smoke",
      ...(keys.has("browser") ? ["browser"] : ["visual-and-e2e"])],
    release: ["accept"], deploy: ["accept", "release"],
  }));
}

function latest(jobs) {
  if (jobs.some((job) => !Number.isFinite(Date.parse(job?.end)))) return null;
  return jobs.toSorted((a, b) => Date.parse(b.end) - Date.parse(a.end))[0];
}

export function annotate(jobs, previous, trigger) {
  const byKey = new Map([...previous, ...jobs].map((job) => [job.key, job]));
  const needs = graph(new Set(byKey.keys()));
  const active = jobs.filter((job) => job.conclusion !== "skipped");
  for (const job of active) {
    job.needs = needs.get(job.key) ?? null;
    if (!job.needs) continue;
    // A successful prerequisite reused from another attempt is already available.
    // Never import its timestamps, even if this attempt has no new upstream jobs.
    const upstream = job.needs.map((key) => byKey.get(key))
      .filter((j) => j?.conclusion !== "skipped" && !(previous.includes(j) && j.conclusion === "success"));
    if (upstream.some((j) => !active.includes(j))) continue;
    const last = latest(upstream);
    if (upstream.length && !last) continue;
    job.limitingJob = last?.id ?? null;
    const ready = last ? last.end : trigger;
    job.readySeconds = seconds(trigger, ready);
    job.estimatedStartWaitSeconds = seconds(ready, job.start);
  }
  const path = [];
  let job = latest(active);
  while (job) {
    path.unshift(job.id);
    job = jobs.find((j) => j.id === job.limitingJob);
  }
  return path;
}
