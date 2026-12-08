// Fetches repository metadata from the GitHub REST API. Results are cached so
// the knowledge base still builds offline or when the anonymous rate limit
// (60 requests per hour) is spent. Set GITHUB_TOKEN to raise that limit.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const API = "https://api.github.com";

const headers = () => ({
  Accept: "application/vnd.github+json",
  "User-Agent": "emberwood-knowledge-system",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
});

async function getJson(path) {
  const res = await fetch(`${API}${path}`, { headers: headers(), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
  return res.json();
}

const pickRepo = (r) => ({
  fullName: r.full_name,
  url: r.html_url,
  description: r.description ?? "",
  stars: r.stargazers_count,
  forks: r.forks_count,
  openIssues: r.open_issues_count,
  language: r.language ?? "",
  license: r.license?.spdx_id ?? "",
  topics: r.topics ?? [],
  pushedAt: r.pushed_at,
  defaultBranch: r.default_branch,
});

async function fetchAll(fullNames, home) {
  const [repos, languages] = await Promise.all([
    Promise.allSettled(fullNames.map((n) => getJson(`/repos/${n}`))),
    getJson(`/repos/${home}/languages`).catch(() => null),
  ]);
  const out = {};
  repos.forEach((r, i) => {
    out[fullNames[i]] = r.status === "fulfilled" ? pickRepo(r.value) : null;
  });
  return { repos: out, languages };
}

/** Returns { repos, languages, fetchedAt, offline } and refreshes the cache. */
export async function loadGithub(fullNames, home, cachePath) {
  const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : { repos: {} };
  if (process.env.KB_OFFLINE === "1") return { ...cache, offline: true };
  const live = await fetchAll(fullNames, home);
  const repos = { ...cache.repos };
  let fresh = 0;
  for (const [name, meta] of Object.entries(live.repos)) {
    if (meta) {
      repos[name] = meta;
      fresh++;
    }
  }
  const result = {
    repos,
    languages: live.languages ?? cache.languages ?? null,
    fetchedAt: fresh ? new Date().toISOString() : cache.fetchedAt ?? null,
    offline: fresh === 0,
  };
  mkdirSync(dirname(cachePath), { recursive: true });
  writeFileSync(cachePath, JSON.stringify(result, null, 2));
  return result;
}
