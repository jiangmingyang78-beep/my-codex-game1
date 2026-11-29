import { useHotProvision as applyHotProvision } from "../systems/survival.ts";
import {
  campProjectEffects,
  tickHearth,
} from "../systems/survival/campProjects.ts";
import { FenceMasks } from "../systems/survival/fenceMasks.ts";
import {
  chopPlantAt,
  fertilizePlantAt,
  getFertilizerDef,
  getPlantBySeed,
  getPlantDef,
  harvestCropChain,
  plantFromSeed,
  waterFarmPlot,
  waterPlantAt,
} from "../systems/survival/plantSystem.ts";
import {
  survivalCellKey as cellKey,
  inOriginalMap,
  insideSurvivalCamp as insideCamp,
} from "../systems/survival/survivalBiomes.ts";
import {
  getWeatherModifiers,
  tickWeather,
} from "../systems/survival/weatherSystem.ts";
import { animalFeedTime } from "./characterSprites.js";
import {
  HARVEST_INTERVAL,
  HOLD_DELAY,
  INTERACT_REACH,
  MAX_HP,
  PLACE_INTERVAL,
  SIZE,
  TILL_INTERVAL,
  WATER_CAPACITY,
  buildLightRadius,
  distance,
  hash,
  point,
} from "./config.js";

const solidBuildKinds = new Set([
  "wall",
  "fence",
  "coop",
  "researchDesk",
  "brazier",
  "emberBrazier",
  "miniBeacon",
]);
const buildableTiles = [1, 2, 3, 4, 7];
const warmFood = [
  "pineTea",
  "hotBerrySoup",
  "roastSweetPotato",
  "roastIcefish",
];
const shiveringFood = [...warmFood, "driedHerb"];
const hungerFood = [
  "egg",
  "bread",
  "boiled",
  "berry",
  "frostBerry",
  "sandFruit",
  "honey",
  "trailmix",
  ...warmFood,
];

export function createFarmingAndActions(deps) {
  const {
    $,
    canvas,
    getSurvivalCamp,
    getWell,
    world,
    removedResources,
    tuning,
    rates,
    contentById,
    henId,
    plotId,
    wheatCropId,
    stockLabels,
    provisions,
    plans,
    recipes,
    wildPlants,
    survivalStockKey,
    DAY_SECONDS,
    getState,
    setWeatherMods,
    setDayTime,
    setEmberBrazierTime,
    incrementObstacleVersion,
    clearWildlifeSector,
    clearRaidPaths,
    invalidateHeatSources,
    invalidateMiniLayer,
    clearVisibleCells,
    invalidateEdge,
    containsTile,
    clearAt,
    terrainTile,
    biomeAt,
    groundTile,
    isSurvivalNearWater,
    getSurvivalTerrainTag,
    survivalElementStep,
    igniteBesideTorch,
    updateTime,
    beginWinterDay,
    renderHud,
    survivalHud,
    paintPack,
    writeSave,
    setMessage,
    sound,
    sparks,
    impact,
    actionAt,
    openTechTree,
    beginCraft,
    stockCanPay,
    stockPay,
    availablePlanCost,
    unlockProblem,
    campProjectDone,
    survivalViews,
    iceFishingSpotAt,
    fishAt,
    layRaidIce,
    nightGuests,
    feedNightGuest,
    examineSite,
    attack,
    attackable,
    cultivatedAt,
    wildPlantAt,
    rockMaterial,
    oreTypes,
    rockArt,
    harvestResource,
    harvestable,
    dropGroundItems,
    collectGroundItems,
    tendWildAnimal,
    getWildlife,
    getCraftJob,
    getChosenPlan,
    heldQuickItem,
    heldTool,
    heldMaterial,
    clearAttackBuffer,
  } = deps;

  const naturalHits = new Map();
  const fenceMasks = new FenceMasks();
  let pointerCell = null;
  let pointerTool = null;
  let mousePosition = null;
  let pointerPress = null;
  let nextWork = 0;

  function canReachCell(cell) {
    const { player } = getState();
    return (
      cell &&
      containsTile(cell.x, cell.y) &&
      distance(player, point(cell.x, cell.y)) <= INTERACT_REACH
    );
  }

  function canvasWorldPoint(clientX, clientY) {
    const { camera } = getState();
    const bounds = canvas.getBoundingClientRect();
    const x = (clientX - bounds.left) / bounds.width;
    const y = (clientY - bounds.top) / bounds.height;
    if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return null;
    return { x: x * canvas.width + camera.x, y: y * canvas.height + camera.y };
  }

  function worldCell(at) {
    return { x: Math.floor(at.x / SIZE), y: Math.floor(at.y / SIZE) };
  }

  function canvasTile(clientX, clientY) {
    const at = canvasWorldPoint(clientX, clientY);
    return at && worldCell(at);
  }

  function hoverCell() {
    return mousePosition && canvasTile(mousePosition.x, mousePosition.y);
  }

  function facingCell() {
    const { player } = getState();
    const horizontal = Math.abs(player.dx) >= Math.abs(player.dy);
    const dx = horizontal ? Math.sign(player.dx) : 0;
    const dy = horizontal ? 0 : Math.sign(player.dy);
    const cell = worldCell(player);
    cell.x += dx;
    cell.y += dy;
    return cell;
  }

  function interactCell() {
    const cell = pointerCell ?? hoverCell() ?? facingCell();
    pointerCell = null;
    return cell;
  }

  function cancelPointerAction() {
    pointerCell = null;
    pointerTool = null;
    pointerPress = null;
  }

  function clearPointer() {
    mousePosition = null;
    cancelPointerAction();
  }

  function clearGameplayInput() {
    const { keys } = getState();
    keys.clear();
    clearAttackBuffer();
    clearPointer();
  }

  function sameTile(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function say(text, cue = "cue") {
    setMessage(text);
    sound(cue);
  }

  function onGrass(tile) {
    return tile === 1 || tile === 2 || tile === 4;
  }

  function farmable(x, y) {
    return onGrass(terrainTile(x, y)) && (biomeAt(x, y)?.fertile ?? true);
  }

  function buildingBlocks(x, y) {
    const { survival } = getState();
    const id = cellKey(x, y);
    const b = survival?.builds[id];
    return b === "gate" ? !survival.open[id] : solidBuildKinds.has(b);
  }

  function featureAt(cell) {
    const { seededWorld } = getState();
    return Boolean(
      sameTile(cell, getSurvivalCamp()) ||
        sameTile(cell, getWell()) ||
        iceFishingSpotAt(cell) ||
        seededWorld?.encounters.some((site) =>
          site.props.some((p) => sameTile(cell, p)),
        ),
    );
  }

  function cellOverlaps(entity, at) {
    return Math.abs(entity.x - at.x) < 12 && Math.abs(entity.y - at.y) < 12;
  }

  function checkBuildPlacement(cell, type, material) {
    const { survival, player, enemies } = getState();
    const plan = plans[getChosenPlan()];
    const locked = unlockProblem(plan.tech, plan.metaUnlock);
    if (locked) return { problem: locked };
    const { x, y } = cell;
    const id = cellKey(x, y);
    const at = point(x, y);
    if (
      !buildableTiles.includes(type) ||
      survival.plots[id] ||
      survival.builds[id] ||
      cultivatedAt(x, y) ||
      featureAt(cell) ||
      getWildlife().some((animal) => animal.id === id) ||
      cellOverlaps(player, at) ||
      survival.animals.some((animal) => cellOverlaps(animal, at)) ||
      enemies.some((enemy) => enemy.hp > 0 && cellOverlaps(enemy, at))
    ) {
      return { problem: "Select an unoccupied empty space." };
    }
    const cost = availablePlanCost(plan, material);
    if (!cost || !stockCanPay(cost)) {
      return {
        problem:
          "Insufficient materials or formulations do not match hand-held materials.",
      };
    }
    return { cost };
  }

  function tapTerrain(cell, tool = heldTool()) {
    const { survival } = getState();
    const plot = cell && survival.plots[cellKey(cell.x, cell.y)];
    const sow =
      tool === "hand" && plot && !plot.crop && !cultivatedAt(cell.x, cell.y);
    actSurvival(cell, sow ? "seed" : tool);
  }

  function secondaryTerrainAction() {
    if (heldMaterial()) return "build";
    const tool = heldTool();
    const item = heldQuickItem();
    if (tool !== "hand") return tool;
    if (!item) return "hoe";
    return provisions[item.key] ? "provision" : null;
  }

  function tappedTerrainAction(press, cell) {
    const { survival } = getState();
    if (press.button === 2) return secondaryTerrainAction();
    if (iceFishingSpotAt(cell)) return "fish";
    if (press.tool === "plant" || press.tool === "fertilize") {
      return press.touch ? press.tool : "hand";
    }
    const id = cellKey(cell.x, cell.y);
    if (
      press.touch &&
      heldMaterial() &&
      !survival.builds[id] &&
      !survival.plots[id] &&
      !featureAt(cell) &&
      !solidTerrain(terrainTile(cell.x, cell.y))
    ) {
      return "build";
    }
    return press.tool;
  }

  function pointedEnemy(at) {
    const { enemies } = getState();
    let nearest = null;
    let best = Number.POSITIVE_INFINITY;
    for (const enemy of enemies) {
      if (!attackable(enemy)) continue;
      const dx = at.x - enemy.x;
      const dy = at.y - enemy.y;
      if (
        Math.abs(dx) > (enemy.id === "keeper" ? 12 : 9) ||
        dy < -18 ||
        dy > 5
      ) {
        continue;
      }
      const centerDy = dy + 6;
      const d = dx * dx + centerDy * centerDy;
      if (d < best) {
        nearest = enemy;
        best = d;
      }
    }
    return nearest;
  }

  function attackToward(at) {
    const { player } = getState();
    const dx = at.x - player.x;
    const dy = at.y - player.y;
    const length = Math.hypot(dx, dy);
    if (length > 0) attack(dx / length, dy / length);
    else attack();
  }

  function tillable(cell) {
    const { survival } = getState();
    const { x, y } = cell;
    const id = cellKey(x, y);
    return (
      farmable(x, y) &&
      !survival.plots[id] &&
      !survival.builds[id] &&
      !featureAt(cell) &&
      !cultivatedAt(x, y) &&
      !wildPlantAt(x, y) &&
      !getWildlife().some((animal) => animal.id === id)
    );
  }

  function ripeCrop(plot) {
    return plot?.crop && plot.growth >= 24;
  }

  function heldTerrainAction(press, cell, id) {
    const { survival, keys } = getState();
    if (press.button === 2) {
      const action = secondaryTerrainAction();
      return action === "hoe" && !tillable(cell) ? null : action;
    }
    if (iceFishingSpotAt(cell)) return null;
    if (press.tool === "water" && !press.touch) return "water";
    const { x, y } = cell;
    const plant = cultivatedAt(x, y);
    if (plant) {
      if (press.tool === "water") return "water";
      if (
        getPlantDef(plant.plantId).harvestMode === "fell" ||
        plant.stump ||
        keys.has("shift") ||
        press.touch ||
        plant.stage < 2
      ) {
        return "chopPlant";
      }
      return "gather";
    }
    if (survival.builds[id]) return "salvage";
    if (
      press.tool !== "hand" &&
      press.tool !== "plant" &&
      press.tool !== "fertilize"
    ) {
      return press.tool;
    }
    if (harvestable(terrainTile(x, y))) return "axe";
    if (ripeCrop(survival.plots[id]) || wildPlantAt(x, y)) return "gather";
    if (survival.groundItems[id]) return "pickup";
    return press.touch && !heldQuickItem() && tillable(cell) ? "hoe" : null;
  }

  function holdTerrain(press, cell, id) {
    const { tick } = getState();
    if (!canReachCell(cell)) return;
    const action = heldTerrainAction(press, cell, id);
    if (!action || (press.terrainAction && press.terrainAction !== action)) {
      return;
    }
    // Keep the action on this cell through the gesture even when it changes the tile.
    press.terrainAction = action;
    if (tick < nextWork) return;
    const oncePerPress =
      action === "provision" ||
      action === "fertilize" ||
      (action === "water" && (press.button !== 0 || press.touch)) ||
      (action === "seed" && press.button !== 2);
    if (oncePerPress) {
      if (press.acted) return;
      press.acted = true;
    } else if (action !== "axe" && action !== "pickup") {
      if (press.workedCell) return;
      if (action !== "chopPlant") press.workedCell = true;
    }
    actSurvival(cell, action);
  }

  function holdPointer() {
    const { mode, tick, enemies } = getState();
    const press = pointerPress;
    if (tick - press.start < HOLD_DELAY) return;
    press.held = true;
    const at = canvasWorldPoint(press.position.x, press.position.y);
    if (!at) return;
    if (mode === "adventure") {
      attackToward(pointedEnemy(at) ?? at);
      return;
    }
    const cell = worldCell(at);
    const id = cellKey(cell.x, cell.y);
    if (id !== press.cell) {
      press.cell = id;
      press.terrainAction = null;
      press.workedCell = false;
      if (press.aim !== press.position) press.enemy = null;
    }
    if (press.button === 0) {
      const enemy = pointedEnemy(at);
      if (enemy) {
        press.enemy = enemy;
        press.aim = press.position;
      }
      if (press.enemy) {
        if (enemies.includes(press.enemy) && attackable(press.enemy)) {
          attackToward(press.enemy);
        }
        return;
      }
    }
    holdTerrain(press, cell, id);
  }

  function actSurvival(cell = interactCell(), tool = heldTool()) {
    const { survival, tick, plantRegistry } = getState();
    if (getCraftJob()) return;
    if (tool === "fish") {
      const spot = iceFishingSpotAt(cell);
      if (spot) fishAt(spot);
      return;
    }
    if (cell && tool === "hand") {
      const guest = nightGuests().find((a) => sameTile(worldCell(a), cell));
      if (guest) {
        feedNightGuest(guest);
        return;
      }
    }
    if (examineSite(cell)) return;
    if (!canReachCell(cell)) {
      say("Move closer.", "denied");
      return;
    }
    const { x, y } = cell;
    const id = cellKey(x, y);
    const at = point(x, y);
    const type = terrainTile(x, y);
    const s = survival.stock;
    const plot = survival.plots[id];
    const build = survival.builds[id];
    const plant = cultivatedAt(x, y);
    switch (tool) {
      case "plant": {
        const itemId = heldQuickItem()?.key;
        if (!itemId || !s[itemId]) {
          say("The seedlings in hand are exhausted.", "denied");
          return;
        }
        if (
          build ||
          plot?.crop ||
          featureAt(cell) ||
          getWildlife().some((animal) => animal.id === id)
        ) {
          say("Find a blank ground plantation.", "denied");
          return;
        }
        const nearWater = isSurvivalNearWater(x, y);
        const planted = plantFromSeed(
          plantRegistry,
          x,
          y,
          itemId,
          getSurvivalTerrainTag(x, y, nearWater),
          nearWater,
        );
        if (!planted) {
          const def = getPlantBySeed(itemId);
          say(
            def?.requiresNearWater
              ? "The raspberry must be planted in a swamp or shore with water in two grids."
              : "The terrain is not suitable for this seedling or for plants already present.",
            "denied",
          );
          return;
        }
        s[itemId]--;
        nextWork = tick + PLACE_INTERVAL;
        actionAt("dig", at, "hoe");
        sparks(at.x, at.y, "#9cc694", 7, "wood");
        say(
          `Planted${getPlantDef(planted.plantId).name}.Water and fertilizer can accelerate growth.`,
          "grass",
        );
        break;
      }
      case "fertilize": {
        const itemId = heldQuickItem()?.key;
        const fertilizer = getFertilizerDef(itemId);
        if (!fertilizer || !s[itemId]) {
          say("The fertilizer in your hands is exhausted.", "denied");
          return;
        }
        if (
          plant &&
          getPlantDef(plant.plantId).solid &&
          !deps.canMatureSurvivalPlant(plant)
        ) {
          say("Please leave the tree seedlings in the grid.", "denied");
          return;
        }
        incrementObstacleVersion();
        if (!fertilizePlantAt(plantRegistry, x, y, itemId)) {
          say(
            "Fertilizer is only used in the form of plants that are not yet mature.",
            "denied",
          );
          return;
        }
        s[itemId]--;
        nextWork = tick + PLACE_INTERVAL;
        actionAt("reach", at, "hand");
        sparks(at.x, at.y - 3, "#ffc887", 10, "ember");
        say(
          fertilizer.advanceFullStage
            ? "The rest of the remains are warm and fattening up one step and fighting against the snow  seconds."
            : "Ash compost drives 45 seconds to grow and accelerates the next 180 seconds.",
          "heal",
        );
        break;
      }
      case "chopPlant": {
        incrementObstacleVersion();
        const result = chopPlantAt(plantRegistry, x, y);
        if (!result) {
          say("This category has no vegetation to clear.", "denied");
          return;
        }
        const def = getPlantDef(result.plant.plantId);
        nextWork = tick + HARVEST_INTERVAL;
        actionAt("chop", at, def.harvestMode === "fell" ? "axe" : "hoe");
        sparks(
          at.x,
          at.y - 4,
          "#c8a67e",
          result.action === "hit" ? 6 : 12,
          "wood",
        );
        if (result.action === "hit") {
          const max = result.plant.stump ? def.stumpHp : def.chopHp;
          say(
            `${def.name}${result.plant.stump ? "Tree stump" : ""} · ${result.plant.hp} / ${max}`,
            "hit",
          );
        } else {
          if (pointerPress) pointerPress.workedCell = true;
          if (
            result.action === "removed" &&
            result.plant.wild &&
            !removedResources.has(String(id))
          ) {
            removedResources.add(String(id));
            survival.removed.push(id);
          }
          const dropped = dropCultivatedItems(at, result.drops);
          if (
            survival.cozyMode &&
            result.action === "felled" &&
            def.id === "frost_pine"
          ) {
            dropGroundItems(at, { pineNeedles: 1 });
          }
          say(
            result.action === "felled"
              ? `${def.name}Cut down and left a tree stake that could continue to be cleared.`
              : `${def.name}Cleaned up.${dropped ? "Dropped things on the foot." : ""}`,
            "hit",
          );
        }
        break;
      }
      case "gather":
        if (!harvestPlant(cell)) return;
        nextWork = tick + HARVEST_INTERVAL;
        break;
      case "pickup":
        if (!collectGroundItems(id)) return;
        break;
      case "provision":
        consumeProvision(heldQuickItem()?.key);
        return;
      case "axe": {
        const resource = harvestResource(type);
        if (!resource) {
          say(
            "There are no trees, rocks or mineral veins to collect.",
            "denied",
          );
          return;
        }
        const isPick = resource.tool === "pick";
        const material = isPick ? rockMaterial(x, y, type) : null;
        const ore = material && oreTypes[material];
        const upgraded = isPick && s.copperPick > 0;
        const need = resource.hits;
        const hits = Math.min(
          need,
          (naturalHits.get(id) || 0) + (upgraded ? 2 : 1),
        );
        nextWork = tick + HARVEST_INTERVAL;
        actionAt("chop", at, upgraded ? "copperPick" : resource.tool);
        const completed = hits === need;
        const chips = material
          ? rockArt.chipColor(completed ? material : "stone")
          : "#d4a776";
        sparks(
          at.x,
          at.y - 2,
          chips,
          completed ? 15 : 8,
          material ? "stone" : "wood",
        );
        sound(type === 0 ? "hit" : "stone");
        impact("strike", at.x, at.y, 0, 0);
        if (hits < need) {
          naturalHits.set(id, hits);
          setMessage(`${ore ? ore.name : resource.action} ${hits} / ${need}`);
          break;
        }
        incrementObstacleVersion();
        if (inOriginalMap(x, y)) world[y][x] = groundTile(x, y);
        else removedResources.add(String(id));
        invalidateMiniLayer();
        invalidateEdge(x, y);
        survival.removed.push(id);
        naturalHits.delete(id);
        const loot = { [resource.product]: resource.count };
        if (type === 0 && hash(x, y, survival.seed ?? 0) > 0.5) loot.seed = 1;
        if (type === 0 && survival.cozyMode) loot.pineNeedles = 1;
        if (ore) loot[material] = 1;
        dropGroundItems(at, loot);
        setMessage(
          `${Object.keys(loot)
            .map((key) => stockLabels[key])
            .join(", ")} dropped nearby. Move closer to pick it up.`,
        );
        break;
      }
      case "hoe":
        if (!tillable(cell)) {
          say("Find an unoccupied fertile ground to reclaim.", "denied");
          return;
        }
        nextWork = tick + TILL_INTERVAL;
        actionAt("dig", at, "hoe");
        sparks(at.x, at.y, "#a48364", 7, "dust");
        survival.plots[id] = {
          contentId: plotId,
          crop: null,
          growth: 0,
          water: 0,
        };
        invalidateMiniLayer();
        clearVisibleCells();
        say(
          "The cropland is cultivated. the cropland is planted on a short scale.",
          "grass",
        );
        break;
      case "seed":
        if (!plot || plot.crop || plant || s.seed <= 0) {
          say(
            s.seed <= 0
              ? "Seeds are out. Seeds are available for wheat harvest."
              : "Seeds are to be planted in empty land.",
            "denied",
          );
          return;
        }
        actionAt("reach", at, "hand");
        sparks(at.x, at.y - 1, "#bd8d5d", 4, "wood");
        s.seed--;
        plot.crop = wheatCropId;
        say("Sowing. Watering starts growing.", "grass");
        break;
      case "water":
        if (type === 5 || sameTile(cell, getWell())) {
          actionAt("reach", at, "can");
          s.water = WATER_CAPACITY;
          say("The canteen is full.", "heal");
          break;
        }
        if (plant) {
          if (s.water <= 0) {
            say(
              "The kettle is empty. Water is loaded at wells or by the pool.",
              "denied",
            );
            return;
          }
          if (!waterPlantAt(plantRegistry, x, y)) {
            say(
              plant.stage === 2
                ? "This plant does not need water."
                : "The soil is already wet.",
              "denied",
            );
            return;
          }
          s.water--;
          actionAt("pour", at, "can");
          sparks(at.x, at.y - 2, "#87cbd3", 8, "water");
          say(
            "Water has been poured, and the plant will keep the radiance.",
            "frost",
          );
          break;
        }
        if (!plot && s.water > 0 && layRaidIce(cell)) {
          s.water--;
          actionAt("pour", at, "can");
          sparks(at.x, at.y - 2, "#a6e2f2", 8, "water");
          say(
            "Thin ice laid. The approach will stay slippery through tonight.",
            "frost",
          );
          break;
        }
        if (!plot?.crop || s.water <= 0) {
          say(
            s.water <= 0
              ? "The kettle is empty. Water is loaded at wells or by the pool."
              : "First, we plant in the fields.",
            "denied",
          );
          return;
        }
        if (!waterFarmPlot(plot)) {
          say(
            plot.growth >= 24
              ? "Wheat is mature and harvestable."
              : "The soil is already wet.",
          );
          return;
        }
        actionAt("pour", at, "can");
        s.water--;
        sparks(at.x, at.y - 2, "#87cbd3", 10, "water");
        say(
          "Water is watered. The soil grows when it is sunny and wet.",
          "frost",
        );
        break;
      case "build": {
        const chosenPlan = getChosenPlan();
        const plan = plans[chosenPlan];
        const placement = checkBuildPlacement(cell, type, heldMaterial());
        if (!placement.cost) {
          say(placement.problem, "denied");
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
          say("A single standing ground is needed by the barn.", "denied");
          return;
        }
        stockPay(placement.cost);
        fenceMasks.changed(x, y, build, chosenPlan);
        survival.builds[id] = chosenPlan;
        invalidateHeatSources();
        clearRaidPaths();
        incrementObstacleVersion();
        if (buildLightRadius[chosenPlan]) igniteBesideTorch(x, y);
        invalidateMiniLayer();
        clearVisibleCells();
        nextWork = tick + PLACE_INTERVAL;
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
        break;
      }
      case "salvage":
        if (!build) {
          say("There are no structures to be demolished.", "denied");
          return;
        }
        if (
          build === "coop" &&
          survival.animals.some((animal) => distance(animal.home, at) < 1)
        ) {
          say("The sheds in use cannot be demolished.", "denied");
          return;
        }
        dropGroundItems(at, { wood: Math.ceil(plans[build].cost.wood / 2) });
        fenceMasks.changed(x, y, build);
        Reflect.deleteProperty(survival.builds, id);
        Reflect.deleteProperty(survival.open, id);
        invalidateHeatSources();
        clearRaidPaths();
        incrementObstacleVersion();
        invalidateMiniLayer();
        clearVisibleCells();
        nextWork = tick + HARVEST_INTERVAL;
        clearWildlifeSector();
        actionAt("chop", at, "hammer");
        sparks(at.x, at.y - 3, "#c39b6f", 10, "wood");
        say(
          `Dismantled${plans[build].name}, Wood fell to its original location.`,
          "stone",
        );
        break;
      default:
        if (!interactWithHand(cell, id, at, plot, build)) return;
    }
    survivalHud();
    writeSave();
  }

  function dropCultivatedItems(at, drops) {
    const pile = {};
    for (const [id, count] of Object.entries(drops)) {
      const key = survivalStockKey(id);
      pile[key] = (pile[key] ?? 0) + count;
    }
    if (!Object.keys(pile).length) return false;
    dropGroundItems(at, pile);
    return true;
  }

  function harvestCrops(cell) {
    const { survival, player, plantRegistry } = getState();
    const picked = harvestCropChain(
      plantRegistry,
      cell.x,
      cell.y,
      (x, y) => survival.plots[cellKey(x, y)],
    );
    const pickedCount = picked.length;
    if (!pickedCount) return false;
    const target = () => ({ x: player.x - 4 * player.dx, y: player.y - 6 });
    const receive = (id) => {
      survival.stock[id] = (survival.stock[id] ?? 0) + 1;
      deps.updatePickupBar([[id, 1]]);
    };
    for (const crop of picked) {
      const at = point(crop.x, crop.y);
      sparks(at.x, at.y - 3, "#bfdfab", 4, "wood");
      for (const [id, count] of Object.entries(crop.drops)) {
        survivalViews.queueHarvest(
          at,
          survivalStockKey(id),
          count,
          target,
          receive,
        );
      }
      if (survival.cozyMode) {
        survivalViews.queueHarvest(at, "sweetPotato", 1, target, receive);
      }
    }
    actionAt("reach", point(cell.x, cell.y), "hand");
    setMessage(
      pickedCount === 1
        ? "Harvested a crop."
        : `Harvested ${pickedCount} crops together.`,
    );
    return true;
  }

  function harvestPlant(cell) {
    const { survival } = getState();
    if (harvestCrops(cell)) return true;
    if (cultivatedAt(cell.x, cell.y)) return false;
    const { x, y } = cell;
    const id = cellKey(x, y);
    const at = point(x, y);
    const plant = wildPlantAt(x, y);
    if (!plant) return false;
    survival.wildPlantTimers[id] = survival.age + rates.wildRegrowthSec;
    dropGroundItems(at, { [plant]: 2 });
    actionAt("reach", at, "hand");
    sparks(at.x, at.y - 3, wildPlants[plant].color, 6, "wood");
    say(`Pick it up${stockLabels[plant]}, Close to pick up.`, "grass");
    return true;
  }

  function interactWithHand(cell, id, at, plot, build) {
    const { survival, player, enemies, dailyClock, dayTime, weatherState } =
      getState();
    const cultivated = cultivatedAt(cell.x, cell.y);
    if (cultivated) {
      if (harvestCrops(cell)) return true;
      const def = getPlantDef(cultivated.plantId);
      say(
        def.harvestMode === "fell"
          ? "Left key long press to cut or clear the stake."
          : `${def.name}Still growing.`,
      );
      return false;
    }
    if (sameTile(cell, getSurvivalCamp())) {
      if (survival.fuel <= 0) {
        openTechTree();
        return false;
      }
      if (stockCanPay(recipes.bread.cost)) {
        beginCraft("bread");
      } else if (survival.hunger >= 42 && player.hp < MAX_HP) {
        player.hp = MAX_HP;
        survival.hunger -= 12;
        renderHud();
        say("Life has been restored by the bonfire.", "heal");
      } else {
        say(
          "Press T to view the tank fuel and camp facility.2 may also be used for wheat toast.",
        );
        return false;
      }
      return true;
    }
    if (build === "gate") {
      if (
        survival.open[id] &&
        [player, ...survival.animals, ...enemies.filter((e) => e.hp > 0)].some(
          (e) => cellOverlaps(e, at),
        )
      ) {
        say("The fence is blocked.", "denied");
        return false;
      }
      actionAt("reach", at, "hand");
      survival.open[id] = !survival.open[id];
      clearRaidPaths();
      incrementObstacleVersion();
      say(
        survival.open[id] ? "The gate is open." : "The fence is closed.",
        "stone",
      );
      return true;
    }
    if (build === "researchDesk") {
      openTechTree();
      return false;
    }
    if (build === "bed") {
      if (dayTime < dailyClock.nightStart) {
        say("It's still light. It's not until dark.", "denied");
        return false;
      }
      if (
        !survival.peacefulNight &&
        survival.raid.day === dailyClock.day &&
        ["waiting", "active"].includes(survival.raid.stage)
      ) {
        say(
          "The night of the raid was not able to sleep, but the camp was secured.",
          "denied",
        );
        return false;
      }
      const rest = DAY_SECONDS - dayTime;
      const savedHunger =
        insideCamp(cell.x, cell.y) && campProjectDone("restCorner")
          ? campProjectEffects.restHungerSaved
          : 0;
      // Resolve fuel, weather and the furnace during the skipped night as in play.
      let sleeping = rest;
      let latestMods = getState().weatherMods;
      while (sleeping > 0) {
        const step = Math.min(sleeping, 1);
        tickWeather(weatherState, step, dailyClock.day);
        latestMods = getWeatherModifiers(weatherState);
        setWeatherMods(latestMods);
        survivalElementStep(step, false, true);
        tickHearth(
          survival,
          step,
          latestMods.fireDrainMult,
          tuning.fuelConsumptionMultiplier,
          true,
        );
        sleeping -= step;
      }
      invalidateHeatSources();
      $("weatherLabel").textContent = latestMods.name;
      survival.age = dailyClock.day * DAY_SECONDS;
      setDayTime(0);
      const reward = beginWinterDay();
      setEmberBrazierTime(0);
      player.hp = Math.min(MAX_HP, player.hp + 2);
      survival.hunger = Math.max(1, survival.hunger - (10 - savedHunger));
      for (const animal of survival.animals) progressAnimal(animal, rest);
      updateTime();
      renderHud();
      say(reward || "You slept till the next day at dawn.", "heal");
      return true;
    }
    if (plot?.crop) {
      if (harvestPlant(cell)) return true;
      say(
        `Wheat grows ${Math.floor((plot.growth / 24) * 100)}%${plot.water > 0 ? ", Soil humid." : ", Water needs to be poured."}`,
      );
      return false;
    }
    const animal =
      build === "coop"
        ? survival.animals.find((a) => distance(a.home, at) < 1)
        : survival.animals.find((a) => distance(a, at) < 11);
    if (animal && careFor(animal)) {
      actionAt("reach", animal, "hand");
      return true;
    }
    if (animal) return false;
    const wildAnimal = getWildlife().find((a) => a.id === id);
    if (wildAnimal) {
      if (!tendWildAnimal(wildAnimal)) return false;
      actionAt("reach", wildAnimal, "hand");
      return true;
    }
    if (harvestPlant(cell)) return true;
    say(
      "The harvest of crops, the care of animals or the use of nearby facilities is carried out by hand.",
    );
    return false;
  }

  function careFor(animal) {
    const { survival } = getState();
    const s = survival.stock;
    const name = contentById.get(animal.kind).name;
    const hen = animal.kind === henId;
    if (animal.ready) {
      const home = worldCell(animal.home);
      const bonus =
        hen && insideCamp(home.x, home.y) && campProjectDone("feedingTrough")
          ? campProjectEffects.bonusEggs
          : 0;
      dropGroundItems(animal, hen ? { egg: 2 + bonus } : { wool: 1 });
      animal.ready = false;
      say(
        hen
          ? "Eggs have fallen, near pick."
          : "The wool has fallen, near to pick it up.",
        "seal",
      );
      return true;
    }
    if (animal.feed > 0) {
      say(
        `${name}We've been fed and we need to make an appointment ${Math.ceil(animal.feed)} s.`,
      );
      return false;
    }
    if (s.wheat <= 0) {
      say(`You need Wheat to feed ${name}.`, "denied");
      return false;
    }
    s.wheat--;
    animal.feed = animalFeedTime[hen ? "hen" : "sheep"];
    sparks(animal.x, animal.y - 5, "#eab399", 8);
    say(`Fed ${name}.`, "heal");
    return true;
  }

  function consumeProvision(id) {
    const { mode, phase, survival, player } = getState();
    if (
      mode !== "survival" ||
      getCraftJob() ||
      (phase !== "play" && phase !== "pack")
    ) {
      return;
    }
    const s = survival.stock;
    const provision = provisions[id];
    if (!provision || s[id] <= 0) return;
    const healed = provision.health && player.hp < MAX_HP;
    const fed = provision.hunger && survival.hunger < 100;
    if (!healed && !fed && !provision.warmth) return;
    if (provision.warmth) {
      const until = survival.age + provision.warmth;
      survival.warmUntil = survival.cozyMode
        ? Math.max(survival.warmUntil, until)
        : until;
      applyHotProvision(survival, survival.cozyMode);
    }
    s[id]--;
    if (healed) {
      player.hp = Math.min(MAX_HP, player.hp + provision.health);
      renderHud();
    }
    if (fed)
      survival.hunger = Math.min(100, survival.hunger + provision.hunger);
    const message = `${provision.health ? "Used " : "Ate "}${stockLabels[id]}${provision.warmth ? `, Cold resistance ${provision.warmth} s.` : "."}`;
    say(message, "heal");
    sparks(player.x, player.y - 2, healed ? "#a6dfba" : "#f0cd93", 8, "magic");
    survivalHud();
    writeSave();
    if (phase === "pack") {
      $("packStatus").textContent = message;
      paintPack();
      const next =
        $("packStock").querySelector(
          `[data-use="${id}"][aria-disabled="false"]`,
        ) ?? $("closePack");
      next.focus();
    }
  }

  function eat() {
    const { mode, phase, survival } = getState();
    if (mode !== "survival" || phase !== "play" || getCraftJob()) return;
    if (survival.cozyMode && survival.shivering) {
      const hot = shiveringFood.find((id) => survival.stock[id] > 0);
      if (hot) {
        consumeProvision(hot);
        return;
      }
      if (survival.hunger >= 100) {
        say("Rest by a lit campfire or find something hot.");
        return;
      }
    }
    if (survival.hunger >= 100) {
      say("You're not hungry now.");
      return;
    }
    const food = hungerFood.find((id) => survival.stock[id] > 0);
    if (food) consumeProvision(food);
    else {
      say(
        "No food. You can collect eggs or bake bread with wheat on a bonfire.",
        "denied",
      );
    }
  }

  function progressAnimal(a, dt) {
    if (a.feed <= 0) return;
    a.feed = Math.max(0, a.feed - dt);
    if (a.feed === 0) a.ready = true;
  }

  function fenceNeighbors(tx, ty, useCache = true) {
    const { survival } = getState();
    return fenceMasks.get(survival.builds, tx, ty, useCache);
  }

  return {
    canReachCell,
    canvasWorldPoint,
    worldCell,
    canvasTile,
    hoverCell,
    facingCell,
    interactCell,
    clearPointer,
    clearGameplayInput,
    sameTile,
    say,
    onGrass,
    farmable,
    buildingBlocks,
    featureAt,
    cellOverlaps,
    checkBuildPlacement,
    tapTerrain,
    secondaryTerrainAction,
    tappedTerrainAction,
    pointedEnemy,
    attackToward,
    tillable,
    ripeCrop,
    heldTerrainAction,
    holdTerrain,
    holdPointer,
    actSurvival,
    dropCultivatedItems,
    harvestCrops,
    harvestPlant,
    interactWithHand,
    careFor,
    consumeProvision,
    eat,
    progressAnimal,
    fenceNeighbors,
    cancelPointerAction,
    getPointerPress: () => pointerPress,
    setPointerPress: (nextPress) => {
      pointerPress = nextPress;
    },
    setMousePosition: (pos) => {
      mousePosition = pos;
    },
    setPointerSelection: (cell, tool) => {
      pointerCell = cell;
      pointerTool = tool;
    },
    consumePointerTool: () => {
      const tool = pointerTool;
      pointerTool = null;
      return tool;
    },
    clearPointerCell: () => {
      pointerCell = null;
    },
    resetNextWork: () => {
      nextWork = 0;
    },
    clearNaturalHits: () => naturalHits.clear(),
    getNaturalHits: () => naturalHits,
  };
}
