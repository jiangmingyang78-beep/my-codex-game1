import rules from "../data/omenRules.json";
import { compass, gap } from "../systems/omens/field.js";
import { seasons } from "../systems/omens/observations.js";
import {
  omenReadings,
  traditionOf,
  traditionProgress,
  traditionTotal,
  traditions,
} from "../systems/omens/traditions.js";

const traditionLabels = {
  all: "All",
  cn: "China (中)",
  in: "India (印)",
  jp: "Japan (日)",
};
const { cn, in: india, jp } = rules.traditionPerks;
const traditionPerks = {
  cn: `+${cn.dailyResolve} Resolve from the first accepted warning each day`,
  in: `Hearth burns ${Math.round((1 - india.hearthFuelMultiplier) * 100)}% less fuel and one altar offering is saved every ${india.freeAltarBatchEvery} batches`,
  jp: `+${Math.round((jp.travelMultiplier - 1) * 100)}% travel speed in fog, snow or at night`,
};

function appendNode(parent, tag, label) {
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
    appendNode(
      body,
      "h3",
      `Book of witnessed signs · ${seen} / ${omenReadings.length}`,
    );
    const controls = appendNode(body, "div");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Omen tradition");
    const entries = document.createElement("div");

    function showReadings() {
      entries.replaceChildren();
      for (const tradition of filter === "all" ? traditions : [filter]) {
        const count = progress[tradition];
        const total = traditionTotal(tradition);
        appendNode(
          entries,
          "h4",
          `${traditionLabels[tradition]} · ${count} / ${total}`,
        );
        appendNode(
          entries,
          "p",
          `${count === total ? "Active" : "Complete the collection"} · ${traditionPerks[tradition]}`,
        );
        for (const row of omenReadings) {
          if (traditionOf(row) !== tradition) continue;
          const observations = journal.records[row.id];
          const last = observations?.at(-1);
          if (!last) continue;
          const item = appendNode(
            entries,
            "p",
            `${row.name} ×${observations.length} · last seen day ${last.day} at ${last.x}, ${last.y} · `,
          );
          const source = appendNode(item, "a", row.source);
          source.href = row.sourceUrl;
          source.target = "_blank";
          source.rel = "noopener noreferrer";
        }
      }
    }

    for (const [value, label] of Object.entries(traditionLabels)) {
      const button = appendNode(controls, "button", label);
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

    appendNode(
      body,
      "h3",
      `Climate notebook · ${time.season} · year ${time.year}`,
    );
    const byName = new Map();
    const thisYear = new Set();
    for (const entry of journal.history) {
      let logs = byName.get(entry.name);
      if (!logs) {
        logs = [];
        byName.set(entry.name, logs);
      }
      logs.push(entry);
      if (entry.year === time.year) thisYear.add(entry.name);
    }
    for (const [season, seasonEntries] of Object.entries(seasons)) {
      const seen = seasonEntries.filter(([name]) => thisYear.has(name)).length;
      const seasonLabel = season[0].toUpperCase() + season.slice(1);
      appendNode(
        body,
        "h4",
        `${seasonLabel} · ${seen}/${seasonEntries.length} signs this year`,
      );
      for (const [name, , clue] of seasonEntries) {
        const logs = (byName.get(name) ?? []).map(
          (h) =>
            `Y${h.year} D${h.day} ${h.hour} · ${h.terrain} (${h.x},${h.y}) ${h.weather} / ${h.method}`,
        );
        const status = thisYear.has(name) ? "Recorded" : "Not recorded";
        appendNode(
          body,
          "p",
          `${name} · ${status} this year. ${clue}${logs.length ? ` ${logs.join(" | ")}` : ""}`,
        );
      }
    }
    appendNode(body, "p", `Scars traced: ${journal.discoveries.join(" · ")}`);
    for (const e of journal.reports)
      appendNode(
        body,
        "p",
        `Angler · ${e.result} · day ${e.day} ${e.hour} at ${e.x}, ${e.y}`,
      );
  };
}
export function observationEnvironment(run, terrain) {
  let observationKey = "";
  let observed = null;
  function environment(p, time) {
    const k = [
      run.survival.seed,
      run.obstacleVersion,
      p.x,
      p.y,
      time.weather,
      time.window,
      time.night,
      time.season,
    ].join("/");
    if (observationKey !== k) {
      observationKey = k;
      const water =
        run.isSurvivalNearWater(p.x, p.y) ||
        run.getFishingState().fishingSpots.some((q) => gap(q, p) <= 2);
      const tree = compass("CloudQi", p, terrain).cells.length > 0;
      const rock = compass("LeyLine", p, terrain).good;
      observed = {
        water,
        tree,
        rock,
        place: water
          ? "shore"
          : rock
            ? "quarry"
            : tree
              ? "trees"
              : "open ground",
      };
    }
    return { ...time, ...observed };
  }

  return environment;
}

export function installSurveyInspector(run, pos, walk) {
  if (new URLSearchParams(location.search).get("omenDebug") === "1") {
    Object.defineProperty(window, "emberwoodSurvey", {
      configurable: true,
      value: Object.freeze({
        snapshot: () =>
          structuredClone({
            world: run.survival?.seed,
            daySeconds: run.DAY_SECONDS,
            position: pos(),
            hero: { x: run.player.x, y: run.player.y },
            camera: { x: run.camera.x, y: run.camera.y },
            phase: run.phase,
            journal: run.survival?.omens,
          }),
        walkable: walk,
      }),
    });
  }
}
