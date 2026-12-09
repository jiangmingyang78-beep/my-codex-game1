import { ritualRadius } from "../systems/myth/ritualFacilities.ts";
import { facilities, packRules } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import {
  BEACON_PROTECTION_TILES,
  SIZE,
  buildLightRadius,
  point,
} from "./config.js";

const progress = (have, max) => `${Math.floor((100 * have) / max)}%`;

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
  if (def?.kind === "storage") {
    const types = Object.values(state.stock).filter(
      (count) => count > 0,
    ).length;
    rows.push([
      "Item types",
      `${types} / ${packRules.chestTypes} · Up to ${packRules.stackSize} each`,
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
    );
    if (lit) rows.push(["Warmth left", `${Math.ceil(remaining)} s`]);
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
      [
        "Status",
        state.job === "ready"
          ? "Output blocked · Collect at machine"
          : state.hp <= 0
            ? "Worn out"
            : state.job === "working"
              ? "Processing"
              : "Waiting for ingredients",
      ],
    );
  }
  if (def?.kind === "defense") {
    const remaining = Math.ceil(def.seconds - state.progress);
    rows.push([
      "Status",
      state.hp <= 0
        ? "Worn out · Cannot fire"
        : remaining > 0
          ? `Recharging · ${remaining} s`
          : "Ready · Waiting for a target",
    ]);
  }
  if (kind === "baoli_stepwell")
    rows.push(
      [
        "Automatic refill",
        `Within ${ritualRadius(kind)} tiles · No tool needed`,
      ],
      ["Summer", "Cools nearby air and recharges a carried Frost Crystal."],
    );
  if (kind === "coop") {
    const at = point(...survivalCellCoordinates(id));
    const animals = survival.animals.filter(
      (animal) => animal.home.x === at.x && animal.home.y === at.y,
    );
    for (const animal of animals)
      rows.push([
        run.contentById.get(animal.kind).name,
        animal.ready ? "Ready to collect" : `Feed progress ${animal.feed}`,
      ]);
  }
  return { title: run.plans[kind].name, rows };
}
