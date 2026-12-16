import {
  carriedCritterItem,
  createCampCritterWork,
  finishCampCritterStep,
  steerCampCritterWork,
} from "../systems/survival/campCritterWork.ts";
import {
  campCritterGift,
  createCampCritters,
  stepCampCritters,
} from "../systems/survival/campCritters.ts";
import {
  campHelpersUnlocked,
  campProjectComplete,
  campTier,
  hearthRadiusPx,
} from "../systems/survival/campProjects.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { WORLD_MAX, WORLD_MIN } from "../systems/survival/survivalBiomes.ts";
import { createCampCritterSite } from "./campCritterSite.js";
import { SIZE, distance, point } from "./config.js";

const CRITTER_GIFT_INTERVAL = 45;

const critterBounds = {
  minX: WORLD_MIN * SIZE + 4,
  maxX: WORLD_MAX * SIZE - 4,
  minY: WORLD_MIN * SIZE + 4,
  maxY: WORLD_MAX * SIZE - 4,
};
const nearCampRadius = SIZE * 16;
const choreActionLabels = {
  water: "watering crops",
  fuel: "looking for firewood",
};

const hasRipePlant = (plantRegistry) => {
  for (const plant of plantRegistry.values()) {
    if (
      !plant.wild &&
      !plant.stump &&
      plant.stage === 2 &&
      getPlantDef(plant.plantId)?.harvestMode === "gather_regrow"
    ) {
      return true;
    }
  }
  return false;
};

export function createCampCrittersActivity(deps) {
  const {
    $,
    camp,
    getState,
    clearAt,
    worldCell,
    ripeCrop,
    invalidateHeatSources,
    dropGroundItems,
    sparks,
    writeSave,
    survivalViews,
  } = deps;

  const { critterWorkActions, critterDepot, ...siteOps } =
    createCampCritterSite(deps);

  let campCritters = [];
  let nextCritters = [];
  let critterGiftBubble = null;
  let nextCritterCheck = 0;
  let campX = camp.x;
  let campY = camp.y;
  const ring = {
    center: point(campX, campY),
    radius: 0,
    bounds: critterBounds,
  };
  let critterWork = createCampCritterWork();

  function paintCritterWork(nearCamp, age) {
    const status = $("critterWorkStatus");
    const visible = nearCamp && critterWork.nextAt !== undefined;
    if (status.hidden === visible) status.hidden = !visible;
    if (!visible) return;
    const chore = critterWork.chore;
    let text;
    if (chore) {
      const name =
        campCritters[chore.worker].kind === "fox" ? "Fox" : "Squirrel";
      const held = carriedCritterItem(critterWork, chore.worker);
      const action = held
        ? chore.plan.kind === "fuel"
          ? "bringing wood for the campfire"
          : `hauling ${held === "wood" ? "wood" : "berries"} to camp`
        : (choreActionLabels[chore.plan.kind] ?? "gathering fallen supplies");
      text = `${name} · ${action}`;
    } else {
      text = `Camp helpers · Next work check in ${Math.max(0, Math.ceil(critterWork.nextAt - age))} s`;
    }
    if (status.textContent !== text) status.textContent = text;
  }

  function updateCampCritters(dt) {
    const { survival, player, weatherMods, plantRegistry } = getState();
    if (campX !== camp.x || campY !== camp.y) {
      campX = camp.x;
      campY = camp.y;
      ring.center = point(campX, campY);
    }
    const center = ring.center;
    const nearCamp = distance(player, center) <= nearCampRadius;
    const helpers = campHelpersUnlocked(survival.campProjects);
    if (!nearCamp && !helpers) return;
    const windHearth = campProjectComplete(survival.campProjects, "windHearth");
    const radius = hearthRadiusPx(
      true,
      windHearth,
      weatherMods.lightRadiusMult,
    );
    ring.radius = radius;
    const age = survival.age;
    const seed = survival.seed ?? 0;
    if (!campCritters.length && age >= nextCritterCheck) {
      nextCritterCheck = age + 1;
      const ripe =
        Object.values(survival.plots).some(ripeCrop) ||
        hasRipePlant(plantRegistry);
      // A camp that has welcomed critters keeps them after the crops are harvested.
      const keep =
        helpers ||
        survival.critterGiftSlot !== undefined ||
        campTier(survival.campProjects) >= 2;
      if (keep || ripe) {
        campCritters = createCampCritters(seed, ring);
        survival.critterGiftSlot = Math.max(
          survival.critterGiftSlot ?? 0,
          Math.floor(age / CRITTER_GIFT_INTERVAL),
        );
      }
    }
    if (!campCritters.length) return;
    const site = helpers
      ? {
          ...critterWorkActions,
          enabled: true,
          seed,
          age,
          get depot() {
            return critterDepot(center);
          },
        }
      : null;
    const steer = site
      ? steerCampCritterWork(critterWork, campCritters, site)
      : undefined;
    const previousCritters = campCritters;
    campCritters = stepCampCritters(
      campCritters,
      dt,
      ring,
      player,
      player.campSpeed ?? 0,
      steer,
      nextCritters,
    );
    nextCritters = previousCritters;
    const result =
      site && finishCampCritterStep(critterWork, campCritters, site);
    if (result) {
      if (result.kind === "watered") {
        survivalViews.showCritterWater(result.worker, age);
        sparks(result.at.x, result.at.y, "#a2d9eb", 4, "water");
      } else if (result.kind === "fueled") {
        invalidateHeatSources();
        sparks(center.x, center.y - 3, "#ffc786", 6, "ember");
      }
      writeSave();
    }
    paintCritterWork(nearCamp, age);
    if (!nearCamp) return;
    const slot = Math.floor(age / CRITTER_GIFT_INTERVAL);
    if (survival.fuel <= 0 || slot <= survival.critterGiftSlot) return;
    survival.critterGiftSlot = slot;
    const item = campCritterGift(seed, slot);
    if (!item) return;
    const carrier = campCritters.find((a) => {
      const g = worldCell(a);
      const ground = point(g.x, g.y);
      return (
        Math.abs(distance(a, center) - radius) < SIZE &&
        clearAt(ground.x, ground.y, 3)
      );
    });
    if (!carrier) return;
    dropGroundItems(carrier, { [item]: 1 });
    critterGiftBubble = { x: carrier.x, y: carrier.y, item, until: age + 2 };
    writeSave();
  }

  function resetCampCritters(critterWorkClock) {
    campCritters = [];
    nextCritters.length = 0;
    critterGiftBubble = null;
    nextCritterCheck = 0;
    critterWork = createCampCritterWork(critterWorkClock);
    $("critterWorkStatus").hidden = true;
  }

  return {
    ...siteOps,
    paintCritterWork,
    updateCampCritters,
    resetCampCritters,
    getCampCritters: () => campCritters,
    getCritterGiftBubble: () => critterGiftBubble,
    getCritterWork: () => critterWork,
  };
}
