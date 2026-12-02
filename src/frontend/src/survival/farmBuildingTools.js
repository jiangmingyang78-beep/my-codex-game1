import {
  HARVEST_INTERVAL,
  PLACE_INTERVAL,
  buildLightRadius,
  distance,
  point,
} from "./config.js";

export function createFarmBuildingTools(deps, actionState, links) {
  const {
    henId,
    plans,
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
  function actBuild(cell, survival, tick, x, y, id, at, type, build) {
    const chosenPlan = getChosenPlan();
    const plan = plans[chosenPlan];
    const placement = links.checkBuildPlacement(cell, type, heldMaterial());
    if (!placement.cost) {
      links.say(placement.problem, "denied");
      return;
    }
    const roost =
      chosenPlan === "coop"
        ? [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]
            .map(([dx, dy]) => point(x + dx, y + dy))
            .find((p) => clearAt(p.x, p.y, 3))
        : null;
    if (chosenPlan === "coop" && !roost) {
      links.say("A single standing ground is needed by the barn.", "denied");
      return;
    }
    stockPay(placement.cost);
    actionState.fenceMasks.changed(x, y, build, chosenPlan);
    survival.builds[id] = chosenPlan;
    invalidateHeatSources();
    clearRaidPaths();
    incrementObstacleVersion();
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
      links.say("The sheds in use cannot be demolished.", "denied");
      return;
    }
    dropGroundItems(at, { wood: Math.ceil(plans[build].cost.wood / 2) });
    actionState.fenceMasks.changed(x, y, build);
    Reflect.deleteProperty(survival.builds, id);
    Reflect.deleteProperty(survival.open, id);
    invalidateHeatSources();
    clearRaidPaths();
    incrementObstacleVersion();
    invalidateMiniLayer();
    clearVisibleCells();
    actionState.nextWork = tick + HARVEST_INTERVAL;
    clearWildlifeSector();
    actionAt("chop", at, "hammer");
    sparks(at.x, at.y - 3, "#c39b6f", 10, "wood");
    links.say(
      `Dismantled${plans[build].name}, Wood fell to its original location.`,
      "stone",
    );
    return true;
  }

  return { actBuild, actSalvage };
}
