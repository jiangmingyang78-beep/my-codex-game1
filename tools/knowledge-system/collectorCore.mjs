const escapeRe = (text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

// "**" matches across folders; "*" stays within one folder.
export const globRe = (glob) =>
  new RegExp(`^${glob.split("**").map((part) => part.split("*").map(escapeRe).join("[^/]*")).join(".*")}$`);

export const lineCount = (text) => text.split(/\r?\n/).length;

export function parseDoc(path, text) {
  const normalized = text.replace(/^﻿/, "");
  let fence = false;
  const headings = [];
  for (const line of normalized.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const match = !fence && /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) headings.push({ level: match[1].length, text: match[2].replace(/[*_`]/g, "") });
  }
  return { id: path, path, title: headings[0]?.text ?? path.split("/").at(-1).replace(/\.md$/, ""), lines: lineCount(normalized), headings, text: normalized };
}

export function classifyDocs(docs, config) {
  const rules = [config.sun, ...config.planets].flatMap((body) => (body.docs ?? []).map((glob) => [globRe(glob), body.id]));
  const fallback = config.planets.find((planet) => planet.unassigned).id;
  for (const doc of docs) doc.body = rules.find(([pattern]) => pattern.test(doc.path))?.[1] ?? fallback;
  return fallback;
}

export function linkRefs(docs) {
  const names = docs.map((doc) => doc.path.split("/").at(-1));
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  const targets = docs.map((doc, i) => counts.get(names[i]) > 1 ? doc.path : names[i]);
  for (const doc of docs) {
    doc.refs = docs
      .filter((other, i) => other !== doc && doc.text.includes(targets[i]))
      .map((other) => other.id);
  }
  for (const doc of docs) doc.refBy = docs.filter((other) => other.refs.includes(doc.id)).map((other) => other.id);
}

export function parseGitHistory(output) {
  const commits = [];
  for (const block of output.split("@@").slice(1)) {
    const [head, ...files] = block.split("\n").filter(Boolean);
    const [hash, date, author, subject] = head.split("\x1f");
    commits.push({ hash, date, author, subject, files });
  }
  return commits;
}

export function buildSourceMap(files, root) {
  const modules = new Map();
  for (const file of files) {
    const parts = file.path.slice(root.length + 1).split("/");
    const name = parts.length > 1 ? parts[0] : "(root files)";
    const module = modules.get(name) ?? { id: `${root}/${name}`, name, files: [], lines: 0 };
    const lines = lineCount(file.text);
    module.files.push({ path: file.path, lines });
    module.lines += lines;
    modules.set(name, module);
  }
  return [...modules.values()]
    .map((module) => ({ ...module, fileCount: module.files.length, files: module.files.sort((a, b) => b.lines - a.lines).slice(0, 15) }))
    .sort((a, b) => b.lines - a.lines);
}

const GH_RE = /github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/g;

export function citedRepos(docs, creditsText, home) {
  const credits = { path: "src/frontend/public/assets/CREDITS.txt", text: creditsText };
  const cited = new Map();
  for (const doc of [...docs, credits]) {
    for (const [, owner, name] of doc.text.matchAll(GH_RE)) {
      const full = `${owner}/${name.replace(/\.git$/, "").replace(/\.+$/, "")}`;
      if (full.toLowerCase() === home.toLowerCase()) continue;
      const key = full.toLowerCase();
      const repo = cited.get(key) ?? { fullName: full, citedBy: new Set(), mentions: 0 };
      repo.mentions++;
      repo.citedBy.add(doc.path);
      cited.set(key, repo);
    }
  }
  return [...cited.values()].map((repo) => ({ ...repo, citedBy: [...repo.citedBy] }));
}

export function buildKnowledge({ config, docs, sourceFiles, commits, cited, github, generatedAt = new Date().toISOString() }) {
  const documents = docs.map((doc) => ({ ...doc, touches: 0, lastCommit: null }));
  const byPath = new Map(documents.map((doc) => [doc.path, doc]));
  // Git supplies the newest commit first. Record both sides of each link together.
  const history = commits.map(({ files, ...commit }) => {
    const paths = files.filter((file) => byPath.has(file));
    for (const path of new Set(paths)) {
      const doc = byPath.get(path);
      doc.touches++;
      doc.lastCommit ??= { hash: commit.hash, date: commit.date };
    }
    return { ...commit, fileCount: files.length, docs: paths };
  });
  const neptune = config.planets.find((planet) => planet.source);
  return {
    generatedAt,
    config,
    repo: {
      fullName: `${config.repo.owner}/${config.repo.name}`,
      meta: github.repos[`${config.repo.owner}/${config.repo.name}`] ?? null,
      languages: github.languages,
      fetchedAt: github.fetchedAt,
      offline: github.offline,
    },
    docs: documents,
    modules: buildSourceMap(sourceFiles, neptune.source),
    commits: history,
    comets: cited.map((repo) => ({ ...repo, meta: github.repos[repo.fullName] ?? null })),
  };
}
