import assert from "node:assert/strict";
import test from "node:test";
import {
  buildKnowledge, buildSourceMap, citedRepos, classifyDocs, globRe, linkRefs, parseDoc, parseGitHistory,
} from "../tools/knowledge-system/collectorCore.mjs";

const config = {
  repo: { owner: "owner", name: "home" },
  sun: { id: "sun", docs: ["README.md"] },
  planets: [
    { id: "venus", docs: ["docs/**"] },
    { id: "neptune", source: "src" },
    { id: "pluto", unassigned: true },
  ],
};

test("collector skips headings in fences and assigns unmatched paths to Pluto", () => {
  const doc = parseDoc("docs/nested/A.md", "\uFEFF# Title\r\n```\r\n# not a heading\r\n```\r\n## Section\r\n");
  assert.equal(doc.title, "Title");
  assert.equal(doc.lines, 6);
  assert.deepEqual(doc.headings.map((heading) => heading.text), ["Title", "Section"]);
  assert.ok(globRe("docs/**").test(doc.path));
  assert.ok(!globRe("docs/*.md").test(doc.path));
  const docs = [doc, parseDoc("other/B.md", ""), parseDoc("README.md", "")];
  classifyDocs(docs, config);
  assert.deepEqual(docs.map((entry) => entry.body), ["venus", "pluto", "sun"]);
});

test("ambiguous basenames require a full path and references work both ways", () => {
  const docs = [
    parseDoc("docs/A.md", "See B.md"),
    parseDoc("docs/B.md", "See A.md"),
    parseDoc("other/B.md", "See docs/B.md"),
  ];
  linkRefs(docs);
  assert.deepEqual(docs[0].refs, []);
  assert.deepEqual(docs[1].refs, ["docs/A.md"]);
  assert.deepEqual(docs[2].refs, ["docs/B.md"]);
  assert.deepEqual(docs[0].refBy, ["docs/B.md"]);
  assert.deepEqual(docs[1].refBy, ["other/B.md"]);
  assert.deepEqual(docs[2].refBy, []);
});

test("module summaries retain totals and the 15 largest files", () => {
  const sources = Array.from({ length: 17 }, (_, i) => ({ path: `src/ui/${i}.js`, text: "\n".repeat(i) }));
  sources.unshift({ path: "src/main.js", text: "" });
  const [ui, root] = buildSourceMap(sources, "src");
  assert.equal(root.name, "(root files)");
  assert.equal(ui.fileCount, 17);
  assert.equal(ui.lines, 153);
  assert.deepEqual(ui.files.map((file) => file.lines), Array.from({ length: 15 }, (_, i) => 17 - i));
});

test("snapshot links commits to known documents and counts each touching commit once", () => {
  const commits = parseGitHistory([
    "@@new\x1f2026-12-13\x1fAuthor\x1fUpdate", "docs/A.md", "src/main.js",
    "@@old\x1f2026-12-12\x1fAuthor\x1fCreate", "docs/A.md",
  ].join("\n"));
  const docs = [parseDoc("docs/A.md", "https://github.com/Owner/Home"), parseDoc("unused.md", "")];
  const cited = citedRepos(docs, "https://github.com/example/repo.git", "owner/home");
  assert.deepEqual(cited, [{ fullName: "example/repo", citedBy: ["src/frontend/public/assets/CREDITS.txt"], mentions: 1 }]);
  const snapshot = buildKnowledge({
    config, docs, sourceFiles: [], commits, cited, github: { repos: {}, offline: true }, generatedAt: "fixed",
  });
  assert.deepEqual(snapshot.commits[0].docs, ["docs/A.md"]);
  assert.equal(snapshot.commits[0].fileCount, 2);
  assert.equal(snapshot.docs[0].touches, 2);
  assert.deepEqual(snapshot.docs[0].lastCommit, { hash: "new", date: "2026-12-13" });
  assert.equal(snapshot.docs[1].touches, 0);
  assert.equal(snapshot.docs[1].lastCommit, null);
  assert.equal(snapshot.comets[0].meta, null);
  assert.equal(snapshot.repo.offline, true);
  assert.equal(snapshot.generatedAt, "fixed");
});
