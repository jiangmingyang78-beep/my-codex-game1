import { appendFileSync, readFileSync } from "node:fs";
import { inspect, report } from "./query.mjs";
import { sharedBuildSha } from "./decide.mjs";

const env = process.env;
const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
const push = {
  event: env.GITHUB_EVENT_NAME, type: env.GITHUB_REF_TYPE, actor: env.GITHUB_ACTOR,
  branch: env.GITHUB_REF_NAME, sha: env.GITHUB_SHA, repo: env.GITHUB_REPOSITORY,
  repoId: event.repository.id, defaultBranch: event.repository.default_branch,
  after: event.after, before: event.before, deleted: event.deleted,
};
const signal = AbortSignal.timeout(10000);
const request = (path) => fetch(env.GITHUB_API_URL + "/repos/" + push.repo + path, {
  redirect: "error",
  signal,
  headers: {
    Authorization: "Bearer " + env.GH_TOKEN,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  },
});
const workflow = readFileSync(".github/workflows/check.yml", "utf8");
const result = await inspect(push, request, sharedBuildSha(workflow, push.sha));
appendFileSync(env.GITHUB_STEP_SUMMARY, report(result));
appendFileSync(env.GITHUB_OUTPUT, "decision=" + result.decision + "\n");
