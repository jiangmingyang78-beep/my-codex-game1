// Full-text search across documents, modules, commits and cited repositories.
// Substring matching keeps Chinese text searchable without a tokenizer.

export function buildIndex(knowledge) {
  const entries = [];
  for (const d of knowledge.docs)
    entries.push({ id: d.id, kind: "doc", title: d.title, sub: d.path, heads: d.headings.map((h) => h.text).join("\n").toLowerCase(), body: d.text, low: d.text.toLowerCase() });
  for (const m of knowledge.modules) {
    const body = m.files.map((f) => f.path).join("\n");
    entries.push({ id: m.id, kind: "module", title: m.name, sub: m.id, heads: "", body, low: body.toLowerCase() });
  }
  for (const c of knowledge.commits)
    entries.push({ id: c.hash, kind: "commit", title: c.subject, sub: `${c.hash.slice(0, 7)} · ${c.date.slice(0, 10)}`, heads: "", body: c.subject, low: `${c.hash} ${c.author} ${c.subject}`.toLowerCase() });
  for (const r of knowledge.comets) {
    const body = `${r.meta?.description ?? ""} ${r.meta?.topics?.join(" ") ?? ""}`;
    entries.push({ id: r.fullName, kind: "repo", title: r.fullName, sub: r.meta?.language ?? "GitHub", heads: "", body, low: `${r.fullName} ${body}`.toLowerCase() });
  }
  return entries;
}

function snippet(e, token) {
  const at = e.low.indexOf(token);
  if (at < 0) return e.sub;
  const start = Math.max(0, at - 40);
  return `${start ? "…" : ""}${e.body.slice(start, at + token.length + 60).replace(/\s+/g, " ").trim()}…`;
}

const count = (hay, needle) => {
  let n = 0;
  for (let at = hay.indexOf(needle); at >= 0 && n < 20; at = hay.indexOf(needle, at + needle.length)) n++;
  return n;
};

/** Every token must appear somewhere; titles weigh most, then headings, then body hits. */
export function search(index, query, limit = 24) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const results = [];
  for (const e of index) {
    const title = e.title.toLowerCase();
    let score = 0;
    for (const t of tokens) {
      const s = (title.includes(t) ? 12 : 0) + (e.heads.includes(t) ? 5 : 0) + Math.min(6, count(e.low, t));
      if (!s) {
        score = 0;
        break;
      }
      score += s;
    }
    if (score) results.push({ entry: e, score: score + (e.kind === "doc" ? 2 : 0), snippet: snippet(e, tokens[0]) });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
