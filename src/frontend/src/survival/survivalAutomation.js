import { FloodFillAutomationSystem } from "../core/floodFillAutomationSystem.ts";
import { MachineGroupScheduler } from "../core/machineGroupScheduler.ts";
import { altarOfferingInterval } from "../systems/omens/traditions.js";
import {
  automationRules,
  facilities,
  packRules,
} from "../systems/survival/facilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";

const { connector, neighborhood, intervalSec } = automationRules;
const networks = new WeakMap();

function kindOf(build) {
  if (build === connector) return "path";
  const kind = facilities[build]?.kind;
  if (kind === "storage") return "container";
  if (kind === "process") return "machine";
}

export function automationFor(survival) {
  let network = networks.get(survival);
  if (network) return network;
  const topology = new FloodFillAutomationSystem(neighborhood);
  function* entries() {
    for (const [id, build] of Object.entries(survival.builds)) {
      const kind = kindOf(build);
      if (!kind) continue;
      const [x, y] = survivalCellCoordinates(id);
      yield { id, kind, x, y };
    }
  }
  topology.reset(entries());
  network = {
    topology,
    scheduler: new MachineGroupScheduler(topology, intervalSec, packRules),
  };
  networks.set(survival, network);
  return network;
}

export function automationCellChanged(survival, id, x, y, build) {
  const network = networks.get(survival);
  if (!network) return;
  const kind = kindOf(build);
  network.topology.set(x, y, kind ? { id: String(id), kind } : undefined);
}

export function tickSurvivalAutomation(survival, recipes, dt) {
  const network = automationFor(survival);
  const states = survival.facilityStates;
  const freeOfferingEvery = altarOfferingInterval(survival.omens);
  return network.scheduler.step(
    dt,
    ({ id }) => {
      const kind = survival.builds[id];
      const spec = facilities[kind];
      return {
        state: states[id],
        spec,
        recipe: recipes[spec.recipe],
        freeOfferingEvery:
          kind === "agni_altar" ? freeOfferingEvery : undefined,
      };
    },
    ({ id }) => states[id],
  );
}
