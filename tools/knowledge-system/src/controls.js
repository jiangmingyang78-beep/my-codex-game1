// Search box, simulation clock, keyboard shortcuts and the overview panel.
import { day, fmt, h } from "./dom.js";
import { dateFromDays, daysSinceJ2000 } from "./orbits.js";
import { search } from "./search.js";

const KIND = { doc: "Doc", module: "Code", commit: "Commit", repo: "Repo" };

export function bindSearch({ state, searchIndex, openDoc, selectId }) {
  const input = document.getElementById("q");
  const list = document.getElementById("results");
  let results = [];
  const choose = (r) => {
    list.hidden = true;
    input.blur();
    if (r.entry.kind === "doc") openDoc(r.entry.id);
    else selectId(r.entry.id);
  };
  input.addEventListener("input", () => {
    state.query = input.value.trim();
    results = search(searchIndex, state.query);
    state.matches = new Set(results.map((r) => r.entry.id));
    list.hidden = !state.query;
    list.replaceChildren(
      ...(results.length
        ? results.map((r) => h("li", {}, h("button", { onclick: () => choose(r) }, h("b", { class: `k-${r.entry.kind}` }, KIND[r.entry.kind]), h("span", {}, r.entry.title), h("small", {}, r.snippet))))
        : [h("li", { class: "muted" }, "No matches")]),
    );
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && results[0]) choose(results[0]);
    if (e.key === "Escape") {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      input.blur();
    }
  });
  input.addEventListener("focus", () => (list.hidden = !input.value));
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".search")) list.hidden = true;
  });
}

const speedFromSlider = (v) => 10 ** ((v / 100) * 4 - 1);

export function bindClock(app) {
  const { state } = app;
  const play = document.getElementById("play");
  const speed = document.getElementById("speed");
  const rate = document.getElementById("rate");
  const date = document.getElementById("date");
  const syncPlay = () => {
    play.textContent = state.paused ? "▶" : "❚❚";
    play.setAttribute("aria-label", state.paused ? "Resume time" : "Pause time");
  };
  const syncSpeed = () => {
    state.speed = speedFromSlider(Number(speed.value));
    rate.textContent = state.speed < 1 ? `${state.speed.toFixed(2)} d/s` : `${fmt(Math.round(state.speed))} d/s`;
  };
  play.addEventListener("click", () => {
    state.paused = !state.paused;
    syncPlay();
  });
  speed.addEventListener("input", syncSpeed);
  document.getElementById("today").addEventListener("click", () => (state.days = daysSinceJ2000(Date.now())));
  document.getElementById("overview").addEventListener("click", () => app.select(null));
  syncSpeed();
  let shown = "";
  return {
    togglePause: () => play.click(),
    tick() {
      const text = dateFromDays(state.days).toISOString().slice(0, 10);
      if (text !== shown) date.textContent = shown = text;
    },
  };
}

export function bindKeys(app) {
  window.addEventListener("keydown", (e) => {
    if (e.target.closest("input")) return;
    if (e.key === "/") {
      e.preventDefault();
      document.getElementById("q").focus();
    } else if (e.key === "Escape") {
      if (app.readerOpen) app.closeDoc();
      else app.back();
    } else if (e.key.toLowerCase() === "g" && !app.readerOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
      app.showGalaxy();
    } else if (e.key === " " && !app.readerOpen && !app.isGalaxy()) {
      e.preventDefault();
      document.getElementById("play").click();
    } else if (/^[0-9]$/.test(e.key) && !app.readerOpen) app.jump(Number(e.key));
  });
}

export function overview(app) {
  const k = app.knowledge;
  const planets = k.config.planets;
  const legend = [
    ["☉", "Sun", "Project core: README, design brief, agent rules"],
    ...planets.map((p) => ["●", p.name, `${p.domain} · ${p.source ? `${k.modules.length} modules` : `${k.docs.filter((d) => d.body === p.id).length} docs`}`, p.color]),
    ["⁂", k.config.belt.name, `${k.commits.length} commits between Mars and Jupiter`],
    ["☄", k.config.comets.name, `${k.comets.length} cited GitHub repositories`],
  ];
  return [
    h("p", { class: "kicker" }, "Interactive knowledge base"),
    h("h2", {}, "Emberwood as a Solar System"),
    h("p", {}, "Each planet is a knowledge domain and each moon a document. Orbits use real J2000 elements, so the planets sit where they are today and move as time runs."),
    h("ul", { class: "legend" }, legend.map(([sym, name, text, color]) => h("li", { style: color ? `--c:${color}` : "" }, h("i", {}, sym), h("b", {}, name), h("span", {}, text)))),
    h("section", {}, h("h3", {}, "Controls"), h("ul", { class: "keys" },
      h("li", {}, h("kbd", {}, "G"), " galaxy · ", h("kbd", {}, "Left drag"), " rotate · ", h("kbd", {}, "Middle drag"), " pan"),
      h("li", {}, h("kbd", {}, "Wheel"), " zoom · ", h("kbd", {}, "Click"), " inspect · ", h("kbd", {}, "Overview"), " recenter"),
      h("li", {}, h("kbd", {}, "/"), " search · ", h("kbd", {}, "0–9"), " jump to Sun or planet · ", h("kbd", {}, "Space"), " pause · ", h("kbd", {}, "Esc"), " back"))),
    h("p", { class: "muted" }, `Data collected ${day(k.generatedAt)} from ${k.repo.fullName}. Run pnpm kb to refresh.`),
  ];
}
