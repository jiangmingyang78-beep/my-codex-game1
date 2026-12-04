import rules from "../data/omenRules.json";
import { seasons } from "../systems/omens/observations.js";
import {
  omenReadings,
  traditionOf,
  traditionProgress,
  traditionTotal,
  traditions,
} from "../systems/omens/traditions.js";

const labels = {
  all: "All",
  cn: "China (中)",
  in: "India (印)",
  jp: "Japan (日)",
};
const { cn, in: india, jp } = rules.traditionPerks;
const perks = {
  cn: `+${cn.dailyResolve} Resolve from the first accepted warning each day`,
  in: `Hearth burns ${Math.round((1 - india.hearthFuelMultiplier) * 100)}% less fuel and one altar offering is saved every ${india.freeAltarBatchEvery} batches`,
  jp: `+${Math.round((jp.travelMultiplier - 1) * 100)}% travel speed in fog, snow or at night`,
};

function append(parent, tag, label) {
  const element = document.createElement(tag);
  if (label) element.textContent = label;
  parent.append(element);
  return element;
}

export function createOmenTraditionView(body) {
  let filter = "all";
  return function paint(journal, time) {
    const progress = traditionProgress(journal.records);
    const seen = Object.values(progress).reduce((sum, count) => sum + count, 0);
    append(
      body,
      "h3",
      `Book of witnessed signs · ${seen} / ${omenReadings.length}`,
    );
    const controls = append(body, "div");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Omen tradition");
    const entries = document.createElement("div");

    function showReadings() {
      entries.replaceChildren();
      for (const tradition of filter === "all" ? traditions : [filter]) {
        const count = progress[tradition];
        const total = traditionTotal(tradition);
        append(entries, "h4", `${labels[tradition]} · ${count} / ${total}`);
        append(
          entries,
          "p",
          `${count === total ? "Active" : "Complete the collection"} · ${perks[tradition]}`,
        );
        for (const row of omenReadings) {
          if (traditionOf(row) !== tradition) continue;
          const observations = journal.records[row.id];
          const last = observations?.at(-1);
          if (!last) continue;
          const item = append(
            entries,
            "p",
            `${row.name} ×${observations.length} · last seen day ${last.day} at ${last.x}, ${last.y} · `,
          );
          const source = append(item, "a", row.source);
          source.href = row.sourceUrl;
          source.target = "_blank";
          source.rel = "noopener noreferrer";
        }
      }
    }

    for (const [value, label] of Object.entries(labels)) {
      const button = append(controls, "button", label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(value === filter));
      button.addEventListener("click", () => {
        filter = value;
        controls
          .querySelector('[aria-pressed="true"]')
          .setAttribute("aria-pressed", "false");
        button.setAttribute("aria-pressed", "true");
        showReadings();
      });
    }
    body.append(entries);
    showReadings();

    append(body, "h3", `Climate notebook · ${time.season} · year ${time.year}`);
    for (const [season, entries] of Object.entries(seasons)) {
      append(body, "h4", season);
      for (const [name, , clue] of entries) {
        const logs = journal.history
          .filter((h) => h.name === name)
          .map(
            (h) =>
              `Y${h.year} D${h.day} ${h.hour} · ${h.terrain} (${h.x},${h.y}) ${h.weather} / ${h.method}`,
          );
        append(body, "p", `${name} — ${clue} ${logs.join(" | ")}`);
      }
    }
    append(body, "p", `Scars traced: ${journal.discoveries.join(" · ")}`);
    for (const e of journal.reports)
      append(
        body,
        "p",
        `Angler · ${e.result} · day ${e.day} ${e.hour} at ${e.x}, ${e.y}`,
      );
  };
}
