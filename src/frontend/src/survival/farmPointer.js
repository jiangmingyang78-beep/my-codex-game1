import { isMythTool } from "../systems/myth/mythEquipment.ts";
import { ripeCrop } from "../systems/survival/plantSystem.ts";
import { getPlantDef } from "../systems/survival/plantSystem.ts";
import {
  survivalCellKey as cellKey,
  solidSurvivalTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { HOLD_DELAY } from "./config.js";

export function createFarmPointer(deps, actionState, links) {
  const {
    provisions,
    getState,
    terrainTile,
    iceFishingSpotAt,
    attack,
    attackable,
    cultivatedAt,
    wildPlantAt,
    harvestable,
    getWildlife,
    heldQuickItem,
    heldTool,
    heldMaterial,
  } = deps;
  function tapTerrain(cell, tool = heldTool()) {
    const { survival } = getState();
    const plot = cell && survival.plots[cellKey(cell.x, cell.y)];
    const sow =
      tool === "hand" && plot && !plot.crop && !cultivatedAt(cell.x, cell.y);
    links.actSurvival(cell, sow ? "seed" : tool);
  }

  function secondaryTerrainAction() {
    if (isMythTool(heldQuickItem()?.key)) return "mythUse";
    if (heldMaterial()) return "build";
    const tool = heldTool();
    const item = heldQuickItem();
    if (tool !== "hand") return tool;
    if (item?.key === "shimenawa" || item?.key === "xirang_silt") return "hand";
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
      !links.featureAt(cell) &&
      !solidSurvivalTerrain(terrainTile(cell.x, cell.y))
    ) {
      return "build";
    }
    return press.tool;
  }

  function pointedEnemy(position) {
    const mouse = actionState.mousePosition;
    const at = position ?? (mouse && links.canvasWorldPoint(mouse.x, mouse.y));
    if (!at) return null;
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

  function tillingProblem(cell) {
    const { survival } = getState();
    const { x, y } = cell;
    const id = cellKey(x, y);
    if (!links.farmable(x, y))
      return "This ground cannot be tilled. Look for fertile grass.";
    if (survival.plots[id])
      return "Plot already tilled. Tap it or press E with Hand to tend it.";
    if (
      survival.builds[id] ||
      links.featureAt(cell) ||
      cultivatedAt(x, y) ||
      wildPlantAt(x, y) ||
      getWildlife().some((animal) => animal.id === id)
    ) {
      return "This tile is occupied. Look for an empty patch of fertile grass.";
    }
    return null;
  }

  function tillable(cell) {
    return tillingProblem(cell) === null;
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
    if (!links.canReachCell(cell)) {
      press.toolDenial = null;
      return;
    }
    const action = heldTerrainAction(press, cell, id);
    if (!action || (press.terrainAction && press.terrainAction !== action)) {
      press.toolDenial = null;
      return;
    }
    // Keep the action on this cell through the gesture even when it changes the tile.
    press.terrainAction = action;
    if (tick < actionState.nextWork) return;
    const oncePerPress =
      action === "provision" ||
      action === "mythUse" ||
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
    // Only synchronous feedback from this held action can reuse its denial.
    actionState.heldWork = { previous: press.toolDenial, press };
    press.toolDenial = null;
    try {
      links.actSurvival(cell, action);
    } finally {
      actionState.heldWork = null;
    }
  }

  function holdPointer() {
    const { mode, tick, enemies } = getState();
    const press = actionState.pointerPress;
    if (tick - press.start < HOLD_DELAY) return;
    press.held = true;
    const at = links.canvasWorldPoint(press.position.x, press.position.y);
    if (!at || mode === "adventure") press.toolDenial = null;
    if (!at) return;
    if (mode === "adventure") {
      attackToward(pointedEnemy(at) ?? at);
      return;
    }
    const cell = links.worldCell(at);
    const id = cellKey(cell.x, cell.y);
    if (id !== press.cell) {
      press.cell = id;
      press.toolDenial = null;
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
        press.toolDenial = null;
        if (enemies.includes(press.enemy) && attackable(press.enemy)) {
          attackToward(press.enemy);
        }
        return;
      }
    }
    holdTerrain(press, cell, id);
  }

  return {
    tapTerrain,
    secondaryTerrainAction,
    tappedTerrainAction,
    pointedEnemy,
    attackToward,
    tillable,
    tillingProblem,
    ripeCrop,
    heldTerrainAction,
    holdTerrain,
    holdPointer,
  };
}
