import { rollRun } from "../core/rng.ts";
import { insideFireCircle } from "../systems/campCircle.ts";
import { CampRouteCache } from "../systems/survival/campApproach.ts";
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
  feedHearthWithTwig,
  hearthRadiusPx,
  helperHearthNeedsTwig,
} from "../systems/survival/campProjects.ts";
import {
  cancelIceFishing,
  createIceFishing,
  fishingPondOffsets,
  placeIceFishing,
  pressIceFishing,
  rollFishingLoot,
  tickIceFishing,
} from "../systems/survival/iceFishing.ts";
import {
  getPlantDef,
  isPlantSolidAt,
  needsFarmWater,
  needsPlantWater,
  tileKey,
  waterFarmPlot,
  waterPlantAt,
} from "../systems/survival/plantSystem.ts";
import {
  NIGHT_VISITOR_NAMES,
  offerNightVisitor,
  peacefulVisitors,
} from "../systems/survival/raidSpawn.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import {
  WORLD_MAX,
  WORLD_MIN,
  survivalCellKey as cellKey,
  insideSurvivalCamp as insideCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import {
  FISHING_REACH,
  HEIGHT,
  SIZE,
  WIDTH,
  distance,
  point,
} from "./config.js";

export const CRITTER_GIFT_INTERVAL = 45;
export const CRITTER_WORK_TILES = 7;
export const OFFER_REACH = SIZE * 1.75;

const critterBounds = {
  minX: WORLD_MIN * SIZE + 4,
  maxX: WORLD_MAX * SIZE - 4,
  minY: WORLD_MIN * SIZE + 4,
  maxY: WORLD_MAX * SIZE - 4,
};

const routeCellKey = (cell) => `${cell.x},${cell.y}`;
const nearCampRadius = SIZE * 16;
const fireDropRadius = SIZE * 2;
const fishingPhaseLabels = {
  idle: "E · Cast line",
  waiting: "Waiting for a bite…",
  bite: "E · Reel in!",
};
const choreActionLabels = {
  water: "watering crops",
  fuel: "looking for firewood",
};
const setIfChanged = (element, key, value) => {
  if (element[key] !== value) element[key] = value;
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

export function createCampActivities(deps) {
  const {
    $,
    camp,
    world,
    removedResources,
    getSurvivalRoads,
    getSurvivalCamp,
    stockLabels,
    iceFishingLoot,
    lore,
    getState,
    validCell,
    clearAt,
    worldCell,
    sameTile,
    featureAt,
    buildingBlocks,
    cultivatedAt,
    ripeCrop,
    clearVisibleCells,
    invalidateHeatSources,
    dropGroundItems,
    sparks,
    writeSave,
    setMessage,
    actionAt,
    updatePickupBar,
    survivalHud,
    campfireToast,
    survivalViews,
    survivalJuice,
    canReachCell,
    costLabel,
    sound,
    paintPack,
    heldQuickItem,
    clearCombatPath,
  } = deps;

  let campCritters = [];
  let critterGiftBubble = null;
  let nextCritterCheck = 0;
  let critterWork = createCampCritterWork();
  const critterRouteCache = new CampRouteCache(6);

  let fishing = createIceFishing(0);
  let fishingSpot = null;
  let fishingSpots = [];
  let visitorRetryAt = 0;

  function iceFishingSpotAt(cell) {
    return cell && fishingSpots.find((spot) => sameTile(spot, cell));
  }

  function initIceFishing(savedHero) {
    const { survival, plantRegistry } = getState();
    const seed = survival.seed ?? 0;
    const survivalRoads = getSurvivalRoads();
    fishing = createIceFishing(
      Number.isInteger(survival.iceFishingRng)
        ? survival.iceFishingRng
        : seed ^ 0x73ed14b5,
    );
    fishingSpot = null;
    fishingSpots = [];
    $("iceFishingAction").hidden = true;
    const heroCell = savedHero ? worldCell(savedHero) : null;
    const walkable = (x, y) =>
      !solidTerrain(world[y][x]) &&
      !buildingBlocks(x, y) &&
      !isPlantSolidAt(plantRegistry, x, y);
    const available = (x, y) => {
      const id = cellKey(x, y);
      return (
        !featureAt({ x, y }) &&
        !survival.plots[id] &&
        !survival.builds[id] &&
        !plantRegistry.has(tileKey(x, y)) &&
        !survival.groundItems[id] &&
        !removedResources.has(String(id))
      );
    };
    if (!survival.iceFishingLayout?.spots?.length) {
      survival.iceFishingLayout = placeIceFishing(seed, camp, {
        width: WIDTH,
        height: HEIGHT,
        tileAt: (x, y) => world[y][x],
        walkable,
        available,
        pondWaterAllowed: (x, y) =>
          available(x, y) &&
          !insideCamp(x, y) &&
          !(heroCell && sameTile(heroCell, { x, y })) &&
          !survivalRoads.has(cellKey(x, y)) &&
          world[y][x] !== 2,
      });
    }
    const { spots, pond } = survival.iceFishingLayout;
    if (pond) {
      for (const [dx, dy] of fishingPondOffsets) {
        world[pond.y + dy][pond.x + dx] = 5;
      }
    }
    fishingSpots = spots;
    for (const { x, y } of fishingSpots) world[y][x] = 4;
  }

  function critterWalkable(at) {
    return (
      validCell(Math.floor(at.x / SIZE), Math.floor(at.y / SIZE)) &&
      clearAt(at.x, at.y, 2)
    );
  }

  const critterWalkableCell = (x, y) => critterWalkable(point(x, y));

  function critterPath(from, to) {
    const { obstacleVersion } = getState();
    if (!critterWalkable(to)) return;
    const start = worldCell(from);
    const end = worldCell(to);
    const routes = critterRouteCache.get(
      start,
      obstacleVersion,
      CRITTER_WORK_TILES * 2,
      critterWalkableCell,
    );
    if (!routes.has(routeCellKey(end))) return;
    const path = [to];
    for (
      let cell = routes.get(routeCellKey(end));
      cell && !sameTile(cell, start);
      cell = routes.get(routeCellKey(cell))
    ) {
      path.push(point(cell.x, cell.y));
    }
    return path.reverse();
  }

  function scanCritterWork() {
    const { survival } = getState();
    const crops = [];
    const piles = [];
    const center = point(camp.x, camp.y);
    const radius = CRITTER_WORK_TILES;
    const circle = { ...center, radius: radius * SIZE };
    for (let y = camp.y - radius; y <= camp.y + radius; y++) {
      for (let x = camp.x - radius; x <= camp.x + radius; x++) {
        const at = point(x, y);
        if (!insideFireCircle(at, circle)) continue;
        const id = cellKey(x, y);
        const plot = survival.plots[id];
        const plant = cultivatedAt(x, y);
        const pile = survival.groundItems[id];
        const dryPlot = needsFarmWater(plot);
        const dryPlant = needsPlantWater(plant) && !plant.wild;
        const landed =
          pile &&
          pile.landsAt <= survival.age &&
          (pile.items.wood > 0 || pile.items.berry > 0);
        if ((!dryPlot && !dryPlant && !landed) || !critterWalkable(at))
          continue;
        if (dryPlot) crops.push({ x, y, at, kind: "plot" });
        if (dryPlant) crops.push({ x, y, at, kind: "plant" });
        if (landed) {
          piles.push({
            id: String(id),
            at,
            items: pile.items,
            byFire: distance(at, center) < fireDropRadius,
          });
        }
      }
    }
    const nearer = (a, b) => distance(a.at, center) - distance(b.at, center);
    return { crops: crops.sort(nearer), piles: piles.sort(nearer) };
  }

  const critterWorkActions = {
    scan: scanCritterWork,
    path: critterPath,
    walkable: critterWalkable,
    lowFuel: () => helperHearthNeedsTwig(getState().survival.fuel),
    water: (target) => {
      const { survival, plantRegistry } = getState();
      return target.kind === "plot"
        ? waterFarmPlot(survival.plots[cellKey(target.x, target.y)])
        : waterPlantAt(plantRegistry, target.x, target.y);
    },
    take: (target, item) => {
      const { survival } = getState();
      const pile = survival.groundItems[target.id];
      if (!pile || pile.landsAt > survival.age || !(pile.items[item] > 0)) {
        return false;
      }
      const remaining = pile.items[item] - 1;
      pile.items[item] = remaining;
      if (remaining === 0) Reflect.deleteProperty(pile.items, item);
      if (!Object.keys(pile.items).length) {
        Reflect.deleteProperty(survival.groundItems, target.id);
      }
      clearVisibleCells();
      return true;
    },
    drop: (at, item) => dropGroundItems(at, { [item]: 1 }),
    feedTwig: () => feedHearthWithTwig(getState().survival),
  };

  function paintCritterWork(nearCamp, age) {
    const status = $("critterWorkStatus");
    const visible = nearCamp && critterWork.nextAt !== undefined;
    status.hidden = !visible;
    if (!visible) return;
    const chore = critterWork.chore;
    let text = `Camp helpers · Next chore in ${Math.max(0, Math.ceil(critterWork.nextAt - age))} s`;
    if (chore) {
      const name =
        campCritters[chore.worker].kind === "fox" ? "Fox" : "Squirrel";
      const held = carriedCritterItem(critterWork, chore.worker);
      const action = held
        ? held === "wood"
          ? "carrying a twig"
          : "carrying berries"
        : (choreActionLabels[chore.plan.kind] ?? "gathering fallen supplies");
      text = `${name} · ${action}`;
    }
    setIfChanged(status, "textContent", text);
  }

  function updateCampCritters(dt) {
    const { survival, player, weatherMods, plantRegistry } = getState();
    const center = point(camp.x, camp.y);
    const nearCamp = distance(player, center) <= nearCampRadius;
    const helpers = campHelpersUnlocked(survival.campProjects);
    if (!nearCamp && !helpers) return;
    const radius = hearthRadiusPx(
      true,
      campProjectComplete(survival.campProjects, "windHearth"),
      weatherMods.lightRadiusMult,
    );
    const ring = { center, radius, bounds: critterBounds };
    const age = survival.age;
    const seed = survival.seed ?? 0;
    if (!campCritters.length && age >= nextCritterCheck) {
      nextCritterCheck = age + 1;
      const ripe =
        Object.values(survival.plots).some(ripeCrop) ||
        hasRipePlant(plantRegistry);
      // A camp that has welcomed critters keeps them after the crops are harvested.
      if (
        helpers ||
        survival.critterGiftSlot !== undefined ||
        campTier(survival.campProjects) >= 2 ||
        ripe
      ) {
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
            const east = point(camp.x + 1, camp.y + 1);
            if (critterWalkable(east)) return east;
            const west = point(camp.x - 1, camp.y + 1);
            return critterWalkable(west) ? west : center;
          },
        }
      : null;
    const steer = site
      ? steerCampCritterWork(critterWork, campCritters, site)
      : undefined;
    campCritters = stepCampCritters(
      campCritters,
      dt,
      ring,
      player,
      player.campSpeed ?? 0,
      steer,
    );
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
      const { x, y } = worldCell(a);
      const ground = point(x, y);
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

  function fishingSpotInReach(spot) {
    if (!spot) return false;
    const { player } = getState();
    const at = point(spot.x, spot.y);
    const reach = distance(player, at);
    return reach <= FISHING_REACH && clearCombatPath(player, at, reach);
  }

  function nearIceFishingSpot() {
    if (fishingSpotInReach(fishingSpot)) return fishingSpot;
    return fishingSpots.find(fishingSpotInReach);
  }

  function paintFishingAction() {
    const button = $("iceFishingAction");
    const spot = nearIceFishingSpot();
    button.hidden = !spot;
    if (!spot) return;
    const state = spot === fishingSpot ? fishing.phase : "idle";
    if (button.dataset.phase === state) return;
    button.dataset.phase = state;
    button.textContent = fishingPhaseLabels[state];
  }

  function changeFishingSpot(spot) {
    cancelIceFishing(fishing);
    fishingSpot = spot;
  }

  function fishAt(spot) {
    const { phase, survival, player, craftJob } = getState();
    if (phase !== "play" || craftJob) return;
    if (!fishingSpotInReach(spot)) {
      setMessage("Move closer to the ice fishing hole.");
      return;
    }
    if (spot !== fishingSpot) changeFishingSpot(spot);
    const action = pressIceFishing(fishing);
    const at = point(spot.x, spot.y);
    if (action === "cast") {
      actionAt("reach", at, "hand");
      setMessage("Line cast. Reel in when the float dips.");
    } else if (action === "catch") {
      const loot = rollFishingLoot(iceFishingLoot.catches, () =>
        rollRun(fishing),
      );
      const target = () => ({
        x: player.x - 4 * player.dx,
        y: player.y - 6,
      });
      actionAt("reach", at, "hand");
      const note = loot.note
        ? lore.bottleNotes[
            Math.floor(rollRun(fishing) * lore.bottleNotes.length)
          ]
        : null;
      setMessage(`Caught ${stockLabels[loot.item]}.`);
      if (note) campfireToast.show(note.body, note.title);
      survivalViews.queueHarvest(
        at,
        loot.item,
        1,
        target,
        (id) => {
          survival.stock[id]++;
          updatePickupBar([[id, 1]]);
          survivalHud();
          writeSave();
        },
        (arrival) => survivalJuice.emitFishingCatch(arrival),
      );
    }
    if (action) writeSave();
    paintFishingAction();
  }

  function updateIceFishing(dt) {
    if (fishing.phase !== "idle") {
      if (!fishingSpotInReach(fishingSpot)) {
        changeFishingSpot(null);
      } else if (tickIceFishing(fishing, dt)) {
        const { x, y, dx, dy } = fishingSpot;
        const at = point(x, y);
        survivalJuice.emitFishingBite({ x: at.x + dx * 3, y: at.y + dy * 3 });
      }
    }
    paintFishingAction();
  }

  function exchangeFishingFind(id) {
    const { phase, survival, craftJob } = getState();
    const reward = iceFishingLoot.exchanges[id];
    if (phase !== "pack" || craftJob || !reward || survival.stock[id] <= 0) {
      return;
    }
    if (!canReachCell(getSurvivalCamp())) {
      $("packStatus").textContent =
        "Move closer to the campfire to exchange this find.";
      return;
    }
    survival.stock[id]--;
    for (const [item, count] of Object.entries(reward)) {
      survival.stock[item] += count;
    }
    $("packStatus").textContent =
      `Exchanged ${stockLabels[id]} for ${costLabel(reward)}.`;
    sound("seal");
    survivalHud();
    writeSave();
    paintPack();
    (
      $("packStock").querySelector(`[data-exchange="${id}"]`) ?? $("closePack")
    ).focus();
  }

  function nightGuests() {
    const { survival, dailyClock, dayTime } = getState();
    return survival?.peacefulNight &&
      survival.peacefulVisit.day === dailyClock.day &&
      winterPhase(dailyClock, dayTime) === "night"
      ? survival.peacefulVisit.visitors
      : [];
  }

  function nearNightVisitor() {
    const { player } = getState();
    let nearest = null;
    let reach = OFFER_REACH;
    for (const guest of nightGuests()) {
      const d = distance(guest, player);
      if (d <= reach && clearCombatPath(player, guest, d)) {
        nearest = guest;
        reach = d;
      }
    }
    return nearest;
  }

  function guestOffering() {
    const { survival } = getState();
    const held = heldQuickItem()?.key;
    const s = survival.stock;
    if ((held === "berry" || held === "wood") && s[held] > 0) return held;
    return s.berry > 0 ? "berry" : s.wood > 0 ? "wood" : null;
  }

  function paintVisitorOffer() {
    const guest = nearNightVisitor();
    const button = $("visitorOffer");
    button.hidden = !guest;
    if (!guest) return;
    const item = guestOffering();
    const label = item
      ? `E · Offer ${item === "berry" ? "a berry" : "a twig"} to ${NIGHT_VISITOR_NAMES[guest.kind]}`
      : `${NIGHT_VISITOR_NAMES[guest.kind]} · Bring a berry or twig`;
    setIfChanged(button, "textContent", label);
  }

  function feedNightGuest(guest) {
    const { phase, survival, player, craftJob } = getState();
    if (phase !== "play" || craftJob) return;
    if (
      !nightGuests().includes(guest) ||
      distance(guest, player) > OFFER_REACH ||
      !clearCombatPath(player, guest)
    ) {
      setMessage("Move closer to the visitor.");
      return;
    }
    const item = guestOffering();
    if (!item) {
      setMessage("Bring a berry or a twig for the visitor.");
      return;
    }
    const gift = offerNightVisitor(
      survival.peacefulVisit,
      guest.id,
      survival.seed ?? 0,
      player,
      OFFER_REACH,
      survival.stock,
      item,
    );
    if (!gift) return;
    actionAt("reach", guest, "hand");
    updatePickupBar([[gift, 1]]);
    setMessage(
      `${NIGHT_VISITOR_NAMES[guest.kind]} left you ${stockLabels[gift]}.`,
    );
    sparks(guest.x, guest.y - 3, "#efe0ae", 6, "ember");
    paintVisitorOffer();
    survivalHud();
    writeSave();
  }

  function updatePeacefulVisitors(night, fire) {
    const { survival, dailyClock } = getState();
    if (!survival.peacefulNight || !night) {
      $("visitorOffer").hidden = true;
      return;
    }
    const day = dailyClock.day;
    if (
      survival.peacefulVisit.day !== day &&
      fire.radius > 0 &&
      survival.age >= visitorRetryAt
    ) {
      visitorRetryAt = survival.age + 1;
      const guests = peacefulVisitors(
        survival.seed ?? 0,
        day,
        fire,
        SIZE,
        (x, y) => {
          const cell = worldCell({ x, y });
          return validCell(cell.x, cell.y) && clearAt(x, y, 3);
        },
      );
      if (guests.length) {
        survival.peacefulVisit = { day, visitors: guests };
        setMessage(
          "Quiet visitors are watching the fire. Offer them a berry or a twig.",
        );
        writeSave();
      }
    }
    paintVisitorOffer();
  }

  function resetCampCritters(critterWorkClock) {
    campCritters = [];
    critterGiftBubble = null;
    nextCritterCheck = 0;
    critterWork = createCampCritterWork(critterWorkClock);
    $("critterWorkStatus").hidden = true;
  }

  function resetVisitorRetry() {
    visitorRetryAt = 0;
  }

  return {
    iceFishingSpotAt,
    initIceFishing,
    critterWalkable,
    critterWalkableCell,
    critterPath,
    scanCritterWork,
    paintCritterWork,
    updateCampCritters,
    fishingSpotInReach,
    nearIceFishingSpot,
    paintFishingAction,
    fishAt,
    updateIceFishing,
    exchangeFishingFind,
    nightGuests,
    nearNightVisitor,
    guestOffering,
    paintVisitorOffer,
    feedNightGuest,
    updatePeacefulVisitors,
    resetCampCritters,
    resetVisitorRetry,
    getCampCritters: () => campCritters,
    getCritterGiftBubble: () => critterGiftBubble,
    getCritterWork: () => critterWork,
    getFishingState: () => ({ fishing, fishingSpot, fishingSpots }),
  };
}
