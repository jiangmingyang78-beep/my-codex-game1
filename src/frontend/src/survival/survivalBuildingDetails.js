import { ritualRadius } from "../systems/myth/ritualFacilities.ts";
import { canProcess, facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { SIZE, buildLightRadius, point } from "./config.js";

const progress = (have, max) => `${Math.floor((100 * have) / max)}%`;

export function survivalBuildingDetails(run, id, kind) {
  const { survival } = run;
  const def = facilities[kind];
  const state = survival.facilityStates[id];
  const rows = [];
  if (def) rows.push(["Durability", `${state.hp} / ${def.hp}`]);
  else rows.push(["Condition", "Intact"]);
  if (kind === "kamakura_dome") {
    const site =
      survival.myth.facilitiesByTile?.[survivalCellCoordinates(id).join(",")];
    const lit = site?.id === kind && site.embersUntilAgeSec > survival.age;
    rows.push(
      ["Embers", lit ? "Lit · Gives warmth" : "Out · No warmth"],
      ["Shelter radius", `${ritualRadius(kind)} tiles`],
    );
  }
  if (buildLightRadius[kind])
    rows.push([
      "Light radius",
      `${(buildLightRadius[kind] / SIZE).toFixed(1)} tiles`,
    ]);
  if (def?.radius)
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
            : canProcess(state, def.recipe, recipe)
              ? "Processing"
              : "Waiting for input or storage space",
      ],
    );
  }
  if (def?.kind === "defense")
    rows.push(["Charge", progress(state.progress, def.seconds)]);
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
