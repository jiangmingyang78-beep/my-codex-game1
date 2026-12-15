function show(value) {
  if (typeof value === "number") return Number(value.toFixed(3));
  return String(value ?? "unknown").replace(/[^A-Za-z0-9.:_+/-]/g, "_");
}

function table(columns, rows) {
  const line = (values) => "| " + values.join(" | ") + " |";
  return [line(columns), line(columns.map(() => "---")), ...rows.map((r) => line(r.map(show)))].join("\n");
}

export function markdown(result) {
  const { runId, cohort, attempt, jobs, production: p, latestReports, carriedShards } = result;
  const path = result.path.map((id) => jobs.find((job) => job.id === id));
  const active = jobs.filter((j) => j.conclusion !== "skipped");
  return [
    "# Actions timeline v1 · " + show(cohort) + " · " + show(runId) + " / " + show(attempt),
    "Head " + show(result.headSha) + " · Execution " + show(result.executionSha),
    show(result.trigger) + " → " + show(result.end) + " · " + show(result.wallSeconds) + " s · " +
      show(result.conclusion) + " · Pages " + show(result.deployment),
    "Latest dependency path (observed): " + (path.map((j) => show(j.key)).join(" → ") || "unknown"),
    "## Production jobs · this attempt only (seconds)",
    table(["Jobs", "Cumulative", "Job start spread", "Test start spread", "Max", "Slowest job", "Mean",
      "Max/mean", "Failed", "Cancelled"], [Object.values(p)]),
    "## Jobs · seconds from trigger to readiness, then estimated start wait (启动等待估算)",
    table(["Job ID", "Job", "Conclusion", "Start", "End", "Ready", "Wait", "Wall", "Last dependency"],
      jobs.map((j) => [j.id, j.key, j.conclusion, j.start, j.end, j.readySeconds, j.estimatedStartWaitSeconds,
        j.seconds, j.limitingJob])),
    "## Observed steps (seconds, excluding post steps)",
    table(["Job", ...Object.keys(active[0]?.phases ?? {})], active.map((j) => [j.key, ...Object.values(j.phases)])),
    "## Successful shards carried from previous attempts",
    table(["Shard", "Attempt", "Job ID"], carriedShards.map((s) => [s.shard, s.attempt, s.jobId])),
    "## Latest available timing per shard (may span attempts)",
    table(["Shard", "Attempt", "Job ID", "Start (epoch ms)", "Seconds"],
      latestReports.map((r) => [r.shard, r.attempt, r.jobId, r.startMs, r.seconds])),
    "",
  ].join("\n\n");
}
