// Right-hand inspector: what the selected body means and where it leads.
import { blobUrl, day, fmt, h } from "./dom.js";

const ext = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", class: "ext" }, text);
const stats = (pairs) => h("dl", { class: "stats" }, pairs.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]));
const section = (title, ...body) => h("section", {}, h("h3", {}, title), ...body);

function docList(app, docs) {
  if (!docs.length) return h("p", { class: "muted" }, "No documents orbit here yet. Assign one in constellation.json.");
  return h("ul", { class: "list" }, [...docs].sort((a, b) => b.lines - a.lines).map((d) =>
    h("li", {}, h("button", { class: "row", onclick: () => app.selectId(d.id) }, h("span", {}, d.title), h("small", {}, `${fmt(d.lines)} lines`))),
  ));
}

function docLinks(app, ids) {
  return ids.length
    ? h("ul", { class: "chips" }, ids.map((id) => h("li", {}, h("button", { onclick: () => app.selectId(id) }, app.doc(id).title))))
    : h("p", { class: "muted" }, "None");
}

function languages(langs) {
  if (!langs) return null;
  const total = Object.values(langs).reduce((a, b) => a + b, 0);
  const rows = Object.entries(langs).sort((a, b) => b[1] - a[1]);
  return h("div", { class: "langs" },
    h("div", { class: "bar" }, rows.map(([k, v], i) => h("i", { style: `flex:${v};--c:${i}`, title: k }))),
    h("p", { class: "muted" }, rows.slice(0, 4).map(([k, v]) => `${k} ${((v / total) * 100).toFixed(1)}%`).join(" · ")));
}

function sun(app, body) {
  const { repo, docs, commits, comets, modules } = app.knowledge;
  const m = repo.meta;
  return [
    h("p", { class: "kicker" }, body.cfg.domain), h("h2", {}, body.cfg.title), h("p", {}, m?.description || body.cfg.summary),
    stats([["Documents", fmt(docs.length)], ["Commits", fmt(commits.length)], ["Source modules", fmt(modules.length)], ["Cited repos", fmt(comets.length)],
      ["GitHub stars", fmt(m?.stars)], ["Open issues", fmt(m?.openIssues)], ["License", m?.license || "–"], ["Last push", day(m?.pushedAt)]]),
    languages(repo.languages),
    h("p", { class: "muted" }, repo.offline ? "GitHub offline: showing cached metadata." : `GitHub data fetched ${day(repo.fetchedAt)}.`),
    ext(m?.url ?? `https://github.com/${repo.fullName}`, "Open repository on GitHub"),
    section("Core documents", docList(app, body.docs)),
  ];
}

function planet(app, body) {
  const { cfg } = body, f = cfg.facts, el = cfg.elements;
  const modules = cfg.source ? app.knowledge.modules : null;
  return [
    h("p", { class: "kicker", style: `color:${cfg.color}` }, cfg.domain), h("h2", {}, cfg.name), h("p", {}, cfg.summary),
    modules
      ? section(`Modules in ${cfg.source}`, h("ul", { class: "list" }, modules.map((mod) =>
          h("li", {}, h("button", { class: "row", onclick: () => app.selectId(mod.id) }, h("span", {}, mod.name), h("small", {}, `${fmt(mod.lines)} lines · ${mod.fileCount} files`))))))
      : section(`Documents (${body.docs.length})`, docList(app, body.docs)),
    section("Real planet", stats([["Diameter", `${fmt(f.diameterKm)} km`], ["Orbital period", `${fmt(f.periodDays)} d`], ["Day length", `${fmt(f.dayHours)} h`],
      ["Mean temp", `${f.meanTempC} °C`], ["Known moons", fmt(f.moons)], ["Semi-major axis", `${el.a.toFixed(3)} AU`], ["Eccentricity", el.e.toFixed(4)], ["Inclination", `${el.i.toFixed(2)}°`]]),
      h("p", { class: "muted" }, "Orbit: JPL approximate elements (J2000). Facts: NASA NSSDCA fact sheet.")),
  ];
}

function doc(app, body) {
  const d = body.item, repo = app.knowledge.repo.fullName;
  return [
    h("p", { class: "kicker" }, `${body.parent.cfg.name} · ${body.parent.cfg.domain}`), h("h2", {}, d.title), h("code", { class: "path" }, d.path),
    stats([["Lines", fmt(d.lines)], ["Sections", fmt(d.headings.length)], ["Commits touching", fmt(d.touches)], ["Last change", day(d.lastCommit?.date)]]),
    h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => app.openDoc(d.id) }, "Read document"), ext(blobUrl(repo, d.path), "View on GitHub")),
    section("Outline", h("ol", { class: "outline" }, d.headings.filter((x) => x.level <= 2).slice(0, 12).map((x) => h("li", { class: `l${x.level}` }, x.text)))),
    section("Links to", docLinks(app, d.refs)),
    section("Linked from", docLinks(app, d.refBy)),
  ];
}

function module(app, body) {
  const m = body.item, repo = app.knowledge.repo.fullName;
  return [
    h("p", { class: "kicker" }, "Neptune · Source Map"), h("h2", {}, m.name), h("code", { class: "path" }, m.id),
    stats([["Files", fmt(m.fileCount)], ["Lines", fmt(m.lines)]]),
    section("Largest files", h("ul", { class: "list" }, m.files.map((f) => h("li", {}, h("a", { class: "row", href: blobUrl(repo, f.path), target: "_blank", rel: "noopener noreferrer" },
      h("span", {}, f.path.split("/").slice(-2).join("/")), h("small", { class: f.lines > 300 ? "warn" : "" }, `${fmt(f.lines)} lines`)))))),
  ];
}

function commit(app, body) {
  const c = body.item, repo = app.knowledge.repo.fullName;
  return [
    h("p", { class: "kicker" }, "Commit Belt"), h("h2", {}, c.subject), h("code", { class: "path" }, c.hash),
    stats([["Author", c.author], ["Date", day(c.date)], ["Files changed", fmt(c.fileCount)], ["Docs changed", fmt(c.docs.length)]]),
    ext(`https://github.com/${repo}/commit/${c.hash}`, "Open commit on GitHub"),
    section("Documents in this commit", docLinks(app, c.docs.filter((id) => app.doc(id)))),
  ];
}

function repo(app, body) {
  const r = body.item, m = r.meta;
  return [
    h("p", { class: "kicker" }, "GitHub Comet"), h("h2", {}, r.fullName), h("p", {}, m?.description || "No metadata cached yet. Run the collector online."),
    stats([["Stars", fmt(m?.stars)], ["Forks", fmt(m?.forks)], ["Language", m?.language || "–"], ["License", m?.license || "–"], ["Last push", day(m?.pushedAt)], ["Mentions", fmt(r.mentions)]]),
    m?.topics?.length ? h("ul", { class: "chips static" }, m.topics.slice(0, 10).map((t) => h("li", {}, t))) : null,
    ext(m?.url ?? `https://github.com/${r.fullName}`, "Open on GitHub"),
    section("Cited by", docLinks(app, r.citedBy.filter((id) => app.doc(id)))),
  ];
}

const VIEWS = { sun, planet, doc, module, commit, repo };

export function renderPanel(root, app, body) {
  root.replaceChildren(...(body ? VIEWS[body.kind](app, body) : app.overview()).filter(Boolean));
  root.scrollTop = 0;
}
