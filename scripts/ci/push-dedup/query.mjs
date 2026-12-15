import { decide } from "./decide.mjs";

// Reject partial pages instead of guessing whether the unseen items matter.
async function read(response, key) {
  if (!response.ok) throw new Error("api_" + response.status);
  if (response.headers.get("link")) throw new Error("pagination");
  const body = await response.json();
  if (!key) return body;
  const rows = key === "pulls" ? body : body[key];
  if (!Array.isArray(rows) || rows.length >= 100 ||
      (key !== "pulls" && rows.length !== body.total_count)) throw new Error("pagination");
  return rows;
}

export async function inspect(push, request, buildSha) {
  const data = { buildSha };
  const result = () => decide(push, data);
  const pulls = () => request("/pulls?" + new URLSearchParams({
    state: "open", base: "main", head: push.repo.split("/")[0] + ":" + push.branch, per_page: 100,
  })).then((r) => read(r, "pulls"));
  const runs = () => request("/actions/workflows/ci.yml/runs?" + new URLSearchParams({
    event: "pull_request", head_sha: push.sha, per_page: 100,
  })).then((r) => read(r, "workflow_runs"));
  const get = (path) => request(path).then((r) => read(r));
  try {
    if (result().reason !== "no_unique_pr") return result();
    data.pulls = await pulls();
    const number = data.pulls[0]?.number;
    if (data.pulls.length !== 1 || !Number.isSafeInteger(number) || number <= 0) return result();
    const current = () => get("/pulls/" + number);
    data.pr = await current();
    if (result().reason !== "no_unique_run") return result();
    data.runs = await runs();
    if (result().reason !== "missing_checks") return result();
    const run = data.runs[0];
    const path = "/actions/runs/" + run.id + "/attempts/" + run.run_attempt + "/jobs?per_page=100";
    [data.jobs, data.head, data.merge] = await Promise.all([
      request(path).then((r) => read(r, "jobs")),
      get("/git/commits/" + push.sha),
      get("/git/commits/" + data.pr.merge_commit_sha),
    ]);
    if (result().reason !== "state_changed") return result();
    // Revalidate once after collecting proof. Never wait for a queued workflow.
    const branch = push.branch.split("/").map(encodeURIComponent).join("/");
    const [list, pr, gates, head, base] = await Promise.all([
      pulls(), current(), runs(), get("/git/ref/heads/" + branch), get("/git/ref/heads/main"),
    ]);
    data.latest = { pulls: list, pr, runs: gates, head: head.object?.sha, base: base.object?.sha };
    return result();
  } catch (error) {
    const reason = error?.name === "TimeoutError" ? "timeout" :
      /^(api_\d{3}|pagination)$/.test(error?.message) ? error.message : "api_error";
    return { ...decide(push), reason };
  }
}

export function report(result) {
  const { decision, reason, evidence, minutes } = result;
  const hit = decision === "skip";
  return [
    "### Branch push comparison",
    "- would_skip=" + hit + ", reason=" + reason,
    "- Evidence: `" + JSON.stringify(evidence) + "`",
    "- Hit rate (this push): " + (hit ? "1/1 (100%)" : "0/1 (0%)"),
    "- Estimated runner minutes avoidable (Linux + Windows): " + minutes.toFixed(2),
    "",
  ].join("\n");
}
