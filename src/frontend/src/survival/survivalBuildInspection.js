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
  const connected =
    automationFor(survival).topology.at(...survivalCellCoordinates(id))
      ?.machines.length ?? 0;
  details.rows.push(
    ["Automation role", storageRoles[role]],
    ["Linked processors", String(connected)],
  );
  return details;
}
