// Builds generated/knowledge.json from the repository: Markdown docs, the
// source tree, local git history and GitHub metadata. constellation.json
// decides which Solar System body each piece of knowledge belongs to.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadGithub } from "./github.mjs";

const toolDir = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(toolDir, "../..");
const config = JSON.parse(readFileSync(join(toolDir, "constellation.json"), "utf8"));
const rel = (p) => relative(repoRoot, p).replaceAll("\\", "/");
const skip = new Set(config.skipDirs);

function walk(dir, test, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (!skip.has(e.name)) walk(full, test, out);
    } else if (test(e.name)) out.push(full);
  }
  return out;
}

// "**" matches across folders, "*" within one folder.
const globRe = (glob) =>
  new RegExp(`^${glob.split("**").map((part) => part.split("*").map(escapeRe).join("[^/]*")).join(".*")}$`);
const escapeRe = (s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

const lineCount = (text) => text.split(/\r?\n/).length;

function parseDoc(path) {
  const text = readFileSync(resolve(repoRoot, path), "utf8").replace(/^﻿/, "");
  let fence = false;
  const headings = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const m = !fence && /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) headings.push({ level: m[1].length, text: m[2].replace(/[*_`]/g, "") });
  }
  const title = headings[0]?.text ?? basename(path, ".md");
  return { id: path, path, title, lines: lineCount(text), headings, text };
}

function gitHistory() {
  const out = execFileSync(
    "git",
    ["-c", "core.quotepath=off", "log", "--name-only", "--format=@@%H\x1f%cI\x1f%an\x1f%s"],
    { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 << 20 },
  );
  const commits = [];
  for (const block of out.split("@@").slice(1)) {
    const [head, ...files] = block.split("\n").filter(Boolean);
    const [hash, date, author, subject] = head.split("\x1f");
    commits.push({ hash, date, author, subject, files });
  }
  return commits;
}

function sourceMap(root) {
  const modules = new Map();
  for (const file of walk(resolve(repoRoot, root), (n) => /\.(ts|tsx|js|jsx|mjs|json|css)$/.test(n))) {
    const parts = rel(file).slice(root.length + 1).split("/");
    const name = parts.length > 1 ? parts[0] : "(root files)";
    const m = modules.get(name) ?? { id: `${root}/${name}`, name, files: [], lines: 0 };
    const lines = lineCount(readFileSync(file, "utf8"));
    m.files.push({ path: rel(file), lines });
    m.lines += lines;
    modules.set(name, m);
  }
  return [...modules.values()]
    .map((m) => ({ ...m, fileCount: m.files.length, files: m.files.sort((a, b) => b.lines - a.lines).slice(0, 15) }))
    .sort((a, b) => b.lines - a.lines);
}

function linkRefs(docs) {
  const byBase = new Map();
  for (const d of docs) byBase.set(basename(d.path), [...(byBase.get(basename(d.path)) ?? []), d]);
  for (const d of docs) {
    d.refs = docs
      .filter((o) => o !== d)
      .filter((o) => (byBase.get(basename(o.path)).length > 1 ? d.text.includes(o.path) : d.text.includes(basename(o.path))))
      .map((o) => o.id);
  }
  for (const d of docs) d.refBy = docs.filter((o) => o.refs.includes(d.id)).map((o) => o.id);
}

const GH_RE = /github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/g;

function citedRepos(docs, home) {
  const credits = { path: "src/frontend/public/assets/CREDITS.txt" };
  credits.text = readFileSync(resolve(repoRoot, credits.path), "utf8");
  const cited = new Map();
  for (const d of [...docs, credits]) {
    for (const [, owner, name] of d.text.matchAll(GH_RE)) {
      const full = `${owner}/${name.replace(/\.git$/, "").replace(/\.+$/, "")}`;
      if (full.toLowerCase() === home.toLowerCase()) continue;
      const key = full.toLowerCase();
      const c = cited.get(key) ?? { fullName: full, citedBy: new Set(), mentions: 0 };
      c.mentions++;
      c.citedBy.add(d.path);
      cited.set(key, c);
    }
  }
  return [...cited.values()].map((c) => ({ ...c, citedBy: [...c.citedBy] }));
}

async function main() {
  const home = `${config.repo.owner}/${config.repo.name}`;
  const paths = new Set(config.rootDocs);
  for (const root of config.docRoots) {
    for (const f of walk(resolve(repoRoot, root), (n) => n.endsWith(".md"))) paths.add(rel(f));
  }
  const docs = [...paths].sort().map(parseDoc);
  const rules = [config.sun, ...config.planets].flatMap((b) => (b.docs ?? []).map((g) => [globRe(g), b.id]));
  const fallback = config.planets.find((p) => p.unassigned).id;
  for (const d of docs) d.body = rules.find(([re]) => re.test(d.path))?.[1] ?? fallback;
  linkRefs(docs);

  const commits = gitHistory();
  for (const d of docs) {
    const touching = commits.filter((c) => c.files.includes(d.path));
    d.touches = touching.length;
    d.lastCommit = touching[0] ? { hash: touching[0].hash, date: touching[0].date } : null;
  }

  const cited = citedRepos(docs, home);
  const github = await loadGithub([home, ...cited.map((c) => c.fullName)], home, join(toolDir, ".cache/github.json"));
  const comets = cited.map((c) => ({ ...c, meta: github.repos[c.fullName] ?? null }));
  const neptune = config.planets.find((p) => p.source);

  const knowledge = {
    generatedAt: new Date().toISOString(),
    config,
    repo: { fullName: home, meta: github.repos[home] ?? null, languages: github.languages, fetchedAt: github.fetchedAt, offline: github.offline },
    docs,
    modules: sourceMap(neptune.source),
    commits: commits.map(({ files, ...c }) => ({ ...c, fileCount: files.length, docs: files.filter((f) => paths.has(f)) })),
    comets,
  };
  mkdirSync(join(toolDir, "generated"), { recursive: true });
  writeFileSync(join(toolDir, "generated/knowledge.json"), JSON.stringify(knowledge));
  const unassigned = docs.filter((d) => d.body === fallback).map((d) => d.path);
  console.log(
    `knowledge: ${docs.length} docs, ${knowledge.modules.length} modules, ${commits.length} commits, ${comets.length} cited repos` +
      ` (GitHub ${github.offline ? "offline, using cache" : `live ${github.fetchedAt}`})`,
  );
  if (unassigned.length) console.log(`unassigned docs on Pluto: ${unassigned.join(", ")}`);
}

await main();
