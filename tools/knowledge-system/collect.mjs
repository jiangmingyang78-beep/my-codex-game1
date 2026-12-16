// Collects repository knowledge and writes the browser snapshot.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadGithub } from "./github.mjs";
import { buildKnowledge, citedRepos, classifyDocs, linkRefs, parseDoc, parseGitHistory } from "./collectorCore.mjs";

const toolDir = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(toolDir, "../..");
const rel = (path) => relative(repoRoot, path).replaceAll("\\", "/");

function walk(dir, skip, test, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skip.has(entry.name)) walk(full, skip, test, out);
    } else if (test(entry.name)) out.push(full);
  }
  return out;
}

function gitHistory() {
  const output = execFileSync(
    "git",
    ["-c", "core.quotepath=off", "log", "--name-only", "--format=@@%H\x1f%cI\x1f%an\x1f%s"],
    { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 << 20 },
  );
  return parseGitHistory(output);
}

function readDocs(paths) {
  return [...paths].sort().map((path) => parseDoc(path, readFileSync(resolve(repoRoot, path), "utf8")));
}

function readSourceFiles(root, skip) {
  return walk(resolve(repoRoot, root), skip, (name) => /\.(ts|tsx|js|jsx|mjs|json|css)$/.test(name)).map((path) => ({
    path: rel(path),
    text: readFileSync(path, "utf8"),
  }));
}

export async function main() {
  const config = JSON.parse(readFileSync(join(toolDir, "constellation.json"), "utf8"));
  const skip = new Set(config.skipDirs);
  const home = `${config.repo.owner}/${config.repo.name}`;
  const paths = new Set(config.rootDocs);
  for (const root of config.docRoots) {
    for (const file of walk(resolve(repoRoot, root), skip, (name) => name.endsWith(".md"))) paths.add(rel(file));
  }

  const docs = readDocs(paths);
  const fallback = classifyDocs(docs, config);
  linkRefs(docs);

  const commits = gitHistory();

  const creditsPath = join(repoRoot, "src/frontend/public/assets/CREDITS.txt");
  const creditsText = existsSync(creditsPath) ? readFileSync(creditsPath, "utf8") : "";
  const cited = citedRepos(docs, creditsText, home);
  const github = await loadGithub([home, ...cited.map((repo) => repo.fullName)], home, join(toolDir, ".cache/github.json"));
  const knowledge = buildKnowledge({
    config,
    docs,
    sourceFiles: readSourceFiles(config.planets.find((planet) => planet.source).source, skip),
    commits,
    cited,
    github,
  });

  mkdirSync(join(toolDir, "generated"), { recursive: true });
  writeFileSync(join(toolDir, "generated/knowledge.json"), JSON.stringify(knowledge));
  const unassigned = docs.filter((doc) => doc.body === fallback).map((doc) => doc.path);
  console.log(
    `knowledge: ${docs.length} docs, ${knowledge.modules.length} modules, ${commits.length} commits, ${knowledge.comets.length} cited repos` +
      ` (GitHub ${github.offline ? "offline, using cache" : `live ${github.fetchedAt}`})`,
  );
  if (unassigned.length) console.log(`unassigned docs on Pluto: ${unassigned.join(", ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
