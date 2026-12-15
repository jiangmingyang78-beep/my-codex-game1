import { machineSalvage } from "../core/machineProcessing.ts";
import {
  addAutomationFacility,
  removeAutomationFacility,
} from "../systems/myth/mythAutomation.ts";
import { startRitualFacility } from "../systems/myth/ritualFacilities.ts";
import { facilities, readFacility } from "../systems/survival/facilities.ts";
import {
  HARVEST_INTERVAL,
  PLACE_INTERVAL,
  buildLightRadius,
  distance,
  point,
} from "./config.js";
import { automationCellChanged } from "./survivalAutomation.js";

const roostSides = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function createFarmBuildingTools(deps, actionState, links) {
  const {
    DAY_SECONDS,
    henId,
    plans,
    recipes,
    incrementObstacleVersion,
    clearWildlifeSector,
    clearRaidPaths,
    invalidateHeatSources,
    invalidateMiniLayer,
    clearVisibleCells,
    clearAt,
    igniteBesideTorch,
    setMessage,
    sparks,
    actionAt,
    stockPay,
    survivalViews,
    dropGroundItems,
    getChosenPlan,
    heldMaterial,
  } = deps;
  function findRoost(x, y) {
    for (const [dx, dy] of roostSides) {
      const at = point(x + dx, y + dy);
      if (clearAt(at.x, at.y, 3)) return at;
    }
    return null;
  }

  function actBuild(cell, survival, tick, x, y, id, at, type, build) {
    const chosenPlan = getChosenPlan();
    const plan = plans[chosenPlan];
    const placement = links.checkBuildPlacement(cell, type, heldMaterial());
    if (!placement.cost) {
      links.say(placement.problem, "denied");
      return;
    }
    const roost = chosenPlan === "coop" ? findRoost(x, y) : null;
    if (chosenPlan === "coop" && !roost) {
      links.say(
        `Leave one side of the ${plan.name} open for the chicken.`,
        "denied",
      );
      return;
    }
    stockPay(placement.cost);
    if (facilities[chosenPlan])
      survival.facilityStates[id] = readFacility(facilities[chosenPlan]);
    actionState.fenceMasks.changed(x, y, build, chosenPlan);
    survival.builds[id] = chosenPlan;
    startRitualFacility(survival, chosenPlan, x, y, DAY_SECONDS);
    addAutomationFacility(survival.myth, chosenPlan, x, y);
    automationCellChanged(survival, id, x, y, chosenPlan);
    invalidateHeatSources();
    clearRaidPaths();
    incrementObstacleVersion(x, y);
    if (buildLightRadius[chosenPlan]) igniteBesideTorch(x, y);
    invalidateMiniLayer();
    clearVisibleCells();
    actionState.nextWork = tick + PLACE_INTERVAL;
    if (chosenPlan === "coop") {
      survival.animals.push({
        kind: henId,
        ...roost,
        home: at,
        roost,
        feed: 0,
        ready: false,
      });
    }
    actionAt("dig", at, "hammer");
    survivalViews.buildCompleted(id, at);
    setMessage(`Built ${plan.name}.`);
    return true;
  }

  function actSalvage(survival, tick, x, y, id, at, build) {
    if (!build) {
      links.say("There are no structures to be demolished.", "denied");
      return;
    }
    if (
      build === "coop" &&
      survival.animals.some((animal) => distance(animal.home, at) < 1)
    ) {
      links.say(
        `Cannot dismantle the ${plans[build].name} while an animal lives there.`,
        "denied",
      );
      return;
    }
    const state = survival.facilityStates[id];
    const def = facilities[build];
    const stored =
      state && def?.kind === "process"
        ? machineSalvage(state, def, recipes[def.recipe])
        : state?.stock;
    const plan = plans[build];
    const drops = Object.fromEntries(
      Object.entries(stored ?? {}).filter(([, count]) => count > 0),
    );
    const woodRefund = Math.ceil((plan.cost.wood ?? 0) / 2);
    if (woodRefund > 0) drops.wood = (drops.wood ?? 0) + woodRefund;
    const hasDrops = Object.keys(drops).length > 0;
    if (hasDrops) dropGroundItems(at, drops);
    delete survival.facilityStates[id];
    actionState.fenceMasks.changed(x, y, build);
    Reflect.deleteProperty(survival.builds, id);
    removeAutomationFacility(survival.myth, x, y);
    automationCellChanged(survival, id, x, y);
    Reflect.deleteProperty(survival.open, id);
    invalidateHeatSources();
    clearRaidPaths();
    incrementObstacleVersion(x, y);
    invalidateMiniLayer();
    clearVisibleCells();
    actionState.nextWork = tick + HARVEST_INTERVAL;
    clearWildlifeSector();
    actionAt("chop", at, "hammer");
    sparks(at.x, at.y - 3, "#c39b6f", 10, "wood");
    links.say(
      `Dismantled ${plan.name}.${hasDrops ? " Salvage dropped at the site." : ""}`,
      "stone",
    );
    return true;
  }

  return { actBuild, actSalvage };
}
