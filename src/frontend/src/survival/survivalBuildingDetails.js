import { climateForDay } from "../core/cyclePressureSystem.ts";
import ritualDefinitions from "../data/mythFacilities.json";
import {
  altarRules,
  altarWorking,
  toriiRules,
} from "../systems/myth/mythAutomation.ts";
import {
  ritualRadius,
  shelterShouldThaw,
} from "../systems/myth/ritualFacilities.ts";
import { campProjectEffects } from "../systems/survival/campProjects.ts";
import { facilities, packRules } from "../systems/survival/facilities.ts";
import {
  insideSurvivalCamp,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import {
  BEACON_PROTECTION_TILES,
  SIZE,
  buildLightRadius,
  point,
} from "./config.js";
import { materialShortfall } from "./materialShortfall.js";
import { sleepBlocker } from "./sleepAvailability.js";
import { survivalStepwellStatus } from "./survivalStepwellStatus.js";

const shelterOfferings = ritualDefinitions.find(
  ({ id }) => id === "kamakura_dome",
).parameters.offerings;

function shelterOfferingPreview(run, state) {
  if (state.offeredDay === run.dailyClock.day) return "Already offered today";
  const { stock } = run.survival;
  const chosen = shelterOfferings.find((id) => stock[id] > 0);
  return chosen
    ? `Offer 1 ${run.stockLabels[chosen]} for warmth and resolve`
    : `Bring 1 of: ${shelterOfferings.map((id) => run.stockLabels[id]).join(" / ")}`;
}

const progress = (have, max) => `${Math.floor((100 * have) / max)}%`;

let thawForecastDay;
let thawForecastStart;

function shelterThawText(run) {
  const today = run.dailyClock.day;
  if (today !== thawForecastDay) {
    let day = today;
    while (!shelterShouldThaw(climateForDay(day).season.id, false)) day++;
    thawForecastStart = day;
    thawForecastDay = today;
  }
  const day = thawForecastStart;
  if (day !== today) return `Earliest Day ${day} · Blizzards delay thaw`;
  return run.weatherMods.blizzard
    ? "Thaws when the blizzard ends"
    : "Melting in warm weather";
}

function processDetails(state, def, recipe, labels) {
  if (state.job === "ready") return "Output blocked · Collect at machine";
  if (state.hp <= 0) return "Worn out";
  if (state.job === "working") {
    const room = packRules.stackSize - (state.stock[def.recipe] ?? 0);
    return room < recipe.count
      ? `Processing · Room for ${room} of ${recipe.count} in this machine`
      : "Processing";
  }
  const needs = [recipe.cost, ...(recipe.alternatives ?? [])].map((cost) =>
    materialShortfall(cost, state.stock, labels),
  );
  return needs.includes("")
    ? "Waiting to start"
    : `Machine stock: ${needs.join(" or ")}`;
}

export function survivalBuildingDetails(run, id, kind) {
  const { survival } = run;
  const def = facilities[kind];
  const state = survival.facilityStates[id];
  const rows = [];
  if (def) rows.push(["Durability", `${state.hp} / ${def.hp}`]);
  else if (kind === "gate")
    rows.push([
      "Passage",
      survival.open[id] ? "Open · Walk through" : "Closed · Blocks movement",
    ]);
  else rows.push(["Condition", "Intact"]);
  if (kind === "bed")
    rows.push([
      "Sleep",
      sleepBlocker(survival, run.dailyClock, run.dayTime) ??
        "Available until dawn",
    ]);
  if (
    kind === "bed" &&
    insideSurvivalCamp(...survivalCellCoordinates(id)) &&
    run.campProjectDone("restCorner")
  )
    rows.push([
      "Rest Corner",
      `Up to ${campProjectEffects.restHungerSaved} less Fullness used when sleeping.`,
    ]);
  if (def?.kind === "storage") {
    let types = 0;
    let hasStackRoom = false;
    for (const count of Object.values(state.stock)) {
      if (count <= 0) continue;
      types++;
      hasStackRoom ||= count < packRules.stackSize;
    }
    rows.push([
      "Item types",
      `${types} / ${packRules.chestTypes} · Up to ${packRules.stackSize} each`,
    ]);
    if (types >= packRules.chestTypes)
      rows.push([
        "Storage",
        hasStackRoom
          ? "No room for new item types. Matching stacks can still fit more."
          : "All stacks full. Withdraw items to make room.",
      ]);
  }
  if (kind === "kamakura_dome") {
    const site =
      survival.myth.facilitiesByTile?.[survivalCellCoordinates(id).join(",")];
    const remaining =
      site?.id === kind ? site.embersUntilAgeSec - survival.age : 0;
    const lit = remaining > 0;
    rows.push(
      ["Embers", lit ? "Lit · Gives warmth" : "Out · No warmth"],
      ["Shelter radius", `${ritualRadius(kind)} tiles`],
      ["Thaw", shelterThawText(run)],
    );
    if (lit) rows.push(["Warmth left", `${Math.ceil(remaining)} s`]);
    if (site?.id === kind)
      rows.push(["Daily offering", shelterOfferingPreview(run, site)]);
  }
  if (buildLightRadius[kind])
    rows.push([
      "Light radius",
      `${(buildLightRadius[kind] / SIZE).toFixed(1)} tiles`,
    ]);
  if (kind === "miniBeacon")
    rows.push([
      "Raid protection",
      `${BEACON_PROTECTION_TILES} tiles · Stay in range when the raid arrives to limit it to 1 raider.`,
    ]);
  else if (def?.radius)
    rows.push([
      def.kind === "process" ? "Access radius" : "Influence radius",
      `${def.radius / SIZE} tiles`,
    ]);
  if (def?.kind === "process") {
    const recipe = run.recipes[def.recipe];
    const output = run.stockLabels[def.recipe];
    rows.push(
      ["Output", `${output} ×${recipe.count}`],
      ["Production", progress(state.progress, def.seconds)],
      ["Status", processDetails(state, def, recipe, run.stockLabels)],
    );
  }
  if (def?.kind === "defense") {
    const remaining = Math.ceil(def.seconds - state.progress);
    if (def.wear > 0)
      rows.push([
        "Shots before repair",
        String(Math.ceil(state.hp / def.wear)),
      ]);
    rows.push([
      "Status",
      state.hp <= 0
        ? "Worn out · Cannot fire"
        : remaining > 0
          ? `Recharging · ${remaining} s`
          : "Ready · Waiting for a target",
    ]);
  }
  if (kind === "agni_altar")
    rows.push([
      "Heat and resolve",
      altarWorking(survival.facilityStates, id)
        ? `Active within ${altarRules.radius} tiles`
        : "Inactive · Only while processing",
    ]);
  if (kind === "torii_ward") {
    const ward =
      survival.myth.facilitiesByTile?.[survivalCellCoordinates(id).join(",")];
    const expires = ward?.wardExpiresDay ?? 0;
    const offering = run.stockLabels[toriiRules.offering];
    rows.push([
      "Protection",
      expires > run.dailyClock.day
        ? `Active through Day ${expires - 1} · ${toriiRules.radius}-tile radius`
        : `Inactive · Offer ${offering} ×1`,
    ]);
  }
  if (kind === "baoli_stepwell")
    rows.push(
      [
        "Automatic refill",
        `Within ${ritualRadius(kind)} tiles · No tool needed`,
      ],
      ["Summer", "Cools nearby air and recharges a carried Frost Crystal."],
      ["Crystal recharge", survivalStepwellStatus(run, id)],
    );
  if (kind === "coop") {
    const at = point(...survivalCellCoordinates(id));
    for (const animal of survival.animals) {
      if (animal.home.x !== at.x || animal.home.y !== at.y) continue;
      rows.push([
        run.contentById.get(animal.kind).name,
        animal.ready
          ? "Ready to collect"
          : animal.feed > 0
            ? `Ready in ${Math.ceil(animal.feed)} s`
            : "Hungry · Feed 1 Wheat",
      ]);
    }
  }
  return { title: run.plans[kind].name, rows };
}
