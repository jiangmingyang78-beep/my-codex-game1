import {
  catalog,
  domains,
  factor,
  price,
  rules,
} from "../systems/omens/almanac.js";
import { fieldHint, gap } from "../systems/omens/field.js";
import { activeSite } from "../systems/omens/investigation.js";
import { resolveGain } from "../systems/omens/traditions.js";
import { createOmenTraditionView } from "./omenEnvironment.js";

import { todaysOmen } from "./omenToday.js";
import { omenCopy } from "./omenTodayText.js";

function discProgress({ pieces, display, restored }) {
  const { head, scale, pan } = pieces;
  const found = Number(!!head) + Number(!!scale) + Number(!!pan);
  if (display && restored)
    return "Listening Disc · 3/3 parts · Restored and displayed";
  const next = !head
    ? "Find the copper dragon head"
    : !scale
      ? "Rub the slab for the eight-way scale"
      : !pan
        ? "Cast the collecting pan at the hearth"
        : "Exhibit the assembled disc at camp";
  const exhibit = display ? " · Copper head displayed" : "";
  return `Listening Disc · ${found}/3 parts${exhibit}. Next: ${next}.`;
}

export function createOmenPanel(run, ui, ctx, command) {
  const dialog = run.$("omenBook");
  const body = run.$("omenBody");
  const paintTraditions = createOmenTraditionView(body);
  const msg = run.$("omenStatus");
  const copy = omenCopy(document.documentElement.lang);
  const free = document.createElement("button");
  free.id = "omenFree";
  free.type = "button";
  free.textContent = copy.title;
  run.$("omenOpen").before(free);
  let tab = "today";
  function node(tag, label) {
    const el = document.createElement(tag);
    el.textContent = label;
    body.append(el);
    return el;
  }
  function button(label, id) {
    const el = node("button", label);
    el.type = "button";
    el.dataset.omenFocus = id;
    el.addEventListener("click", () => {
      msg.textContent = command(id);
      paint();
    });
  }
  function paint() {
    if (!dialog.open) return;
    const active = body.querySelector("[data-omen-focus]:focus");
    const focusKey = active?.dataset.omenFocus;
    body.replaceChildren();
    if (tab === "free" || !run.survival.omens?.daily?.[ui.domain])
      return copy.paint(node, todaysOmen(run));
    const { j, p, time, preview } = ctx();
    if (tab === "records") {
      paintTraditions(j, time);
      return;
    }
    const d = ui.domain;
    const f = j.facilities[d];
    const site = activeSite(j);
    const near = f && gap(p, f) <= 2;
    const sign = j.daily[d];
    const r = catalog[sign.id];
    const listing = (c) =>
      Object.entries(c)
        .map(([k, n]) => `${n} ${k}`)
        .join(" + ");
    node(
      "p",
      `Day ${j.day}${j.festival ? " · Four signs together" : ` · ${Object.values(j.daily).filter((a) => a.active).length} waking signs`} · Resolve ${j.focus} · ${
        j.synergies
          .map((id) => rules.synergies.find((r) => r.id === id).name)
          .join(" / ") || "No resonance"
      }`,
    );
    const select = node("select", "");
    select.setAttribute("aria-label", "Instrument");
    select.dataset.omenFocus = "instrument";
    for (const key of domains) {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent =
        rules.domains[key].name +
        (j.daily[key].active ? " · waking" : " · sleeping");
      select.append(opt);
    }
    select.value = d;
    select.onchange = () => {
      ui.domain = select.value;
      paint();
    };
    node(
      "h3",
      rules.domains[d].name + (f ? ` · tier ${f.level}` : " · unbuilt"),
    );
    const readingAt = ui.compass ? p : (f ?? p);
    const reading = ui.compass
      ? "Compass reading"
      : f
        ? "Stand reading"
        : "Site preview";
    const stand = ui.compass && f ? ` · Stand at ${f.x}, ${f.y}` : "";
    node(
      "p",
      `${reading} at ${readingAt.x}, ${readingAt.y} · ${preview.reason} · 3-tile range${stand}`,
    );
    button(ui.compass ? "Hide compass" : "Show compass", "compass");
    if (!f || f.level < 3)
      button(
        `${f ? "Upgrade" : "Build here"} · ${listing(rules.levels[f?.level ?? 0].build)}`,
        "build",
      );
    if (f) button("Move stand here", "move");
    if (f && near) {
      if (sign.active) {
        node(
          "p",
          `${r.name} · ${r.good ? "favorable" : "warning"} ×${factor(j, d).toFixed(2)} · ${rules.domains[d].effect}`,
        );
        node("p", `${r.verse} ${r.source} · ${r.reading}`);
        if (d === "CloudQi")
          node(
            "p",
            `Weather now: ${run.$("weatherLabel").textContent} · Tomorrow: ${time.forecast}`,
          );
        const source = node("a", "Read the source text");
        source.href = r.sourceUrl;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
      } else
        node(
          "p",
          "Sleeping sign. The stand still works as a field instrument.",
        );
      button("Read field clue", "read");
      if (sign.active || (f.level === 3 && rules.awaken)) {
        for (const [id, label] of [
          ["ask", "Ask again"],
          ["fire", "Fire offering"],
          ["grove", "Grove offering"],
        ]) {
          const cost = price(j, d, id);
          button(
            `${label} · ${listing(cost.cost)} / ${cost.food} fullness`,
            id,
          );
        }
        button(`Accept warning · +${resolveGain(j)} resolve`, "accept");
        button("Seek good fortune · 3 resolve", "bless");
      }
    }
    node("h3", "Lake Scar survey");
    const track = j.field[site?.id]?.tracks[d];
    node(
      "p",
      track
        ? `${fieldHint(d, f.level, p, site)} · ${track.samples.length} field readings`
        : "Read a built instrument, walk out of camp, then sample from distinct positions.",
    );
    button("Take field reading", "sample");
    if (d === "Starlight" && track)
      for (const n of [1, 2, 3])
        button(`Align ${n} point${n > 1 ? "s" : ""}`, `align${n}`);
    button("Examine seam", "verify");
    button("Rub slab", "rub");
    if (j.looseStoneDay === j.day && !j.ledger.stoneTaken)
      button("Gather loose stone", "gather");
    node("p", discProgress(j));
    button("Cast pan · 2 stone + 1 coal", "cast");
    button("Exhibit at camp", "display");
    button("Inspect exhibit", "inspect");
    node("h3", `Dry wind · ${j.wind ? `day ${j.wind.phase}` : "quiet"}`);
    node(
      "p",
      j.wind
        ? [
            "",
            "Whistling reeds forecast a dry wind.",
            "Protect the marked herb bed or gather seeds at the streamer.",
            "The striped shelf is exposed. Walk onto it and examine it.",
          ][j.wind.phase]
        : "Watch for returning streamers next year.",
    );
    button("Read wind / examine shelf", "wind");
    button("Shelter herb bed", "shelter");
    button("Collect wind seeds", "seeds");
    node("h3", "Field notes");
    button("Consult angler / record float", "board");
    button("Verify seasonal sign", "observe");
    if (focusKey) {
      const next = body.querySelector(`[data-omen-focus="${focusKey}"]`);
      (next ?? select).focus({ preventScroll: next !== null });
    }
  }
  for (const [id, t] of [
    ["omenToday", "today"],
    ["omenRecords", "records"],
  ])
    run.$(id).onclick = () => {
      tab = t;
      paint();
    };
  const open = (reading = false) => {
    if (run.phase !== "play" || !run.survival || run.getCraftJob()) return;
    if (reading) tab = "free";
    else if (tab === "free") tab = "today";
    run.clearGameplayInput();
    run.phase = "paused";
    dialog.showModal();
    msg.textContent = "";
    paint();
  };
  free.onclick = () => open(true);
  run.$("omenOpen").onclick = () => open();
  run.$("omenClose").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (run.phase === "paused") run.resumeFromOverlay();
  });
  dialog.addEventListener("keydown", (ev) => ev.stopPropagation());
  window.addEventListener("keydown", (ev) => {
    if (
      ev.repeat ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.altKey ||
      run.phase !== "play" ||
      /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)
    )
      return;
    if (ev.key.toLowerCase() === "o") {
      ev.preventDefault();
      open();
    }
    if (ev.key.toLowerCase() === "j") run.setMessage(command("sample"));
  });
}
