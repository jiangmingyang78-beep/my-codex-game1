import { readContainerDirection } from "../core/machineProcessing.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { automationFor } from "./survivalAutomation.js";
import { survivalBuildingDetails } from "./survivalBuildingDetails.js";

const storageRoles = {
  input: "Input only · Supplies ingredients",
  output: "Output only · Receives finished items",
  both: "Input and output · Supplies and receives items",
};

export function survivalBuildInspection(run, id) {
  const { survival } = run;
  const kind = survival.builds[id];
  const details = survivalBuildingDetails(run, id, kind);
  if (facilities[kind]?.kind !== "storage") return details;
  const role = readContainerDirection(survival.facilityStates[id].direction);
  const machines = automationFor(survival).topology.at(
    ...survivalCellCoordinates(id),
  )?.machines;
  details.rows.push(
    ["Automation role", storageRoles[role]],
    ["Linked processors", String(machines?.length ?? 0)],
  );
  if (machines?.length) {
    const names = new Map();
    for (const machine of machines) {
      const name = run.plans[survival.builds[machine.id]].name;
      names.set(name, (names.get(name) ?? 0) + 1);
    }
    details.rows.push([
      "Processor types",
      Array.from(names, ([name, count]) =>
        count > 1 ? `${name} ×${count}` : name,
      ).join(" · "),
    ]);
  }
  return details;
}
