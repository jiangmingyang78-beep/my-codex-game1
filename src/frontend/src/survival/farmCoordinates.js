import { drawIsolatedStream } from "../core/rngStreams.ts";
import { harvestCropChain } from "../systems/survival/plantSystem.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import {
  INTERACT_REACH,
  SIZE,
  distance,
  point,
  wildForageYield,
} from "./config.js";

export function createFarmCoordinates(deps, actionState) {
  const {
    canvas,
    getState,
    containsTile,
    setMessage,
    sound,
    clearAttackBuffer,
  } = deps;
  /** @param {{ x: number, y: number } | null} cell @returns {boolean | null} */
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
    return (
      actionState.mousePosition &&
      canvasTile(actionState.mousePosition.x, actionState.mousePosition.y)
    );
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
    const cell = actionState.pointerCell ?? hoverCell() ?? facingCell();
    actionState.pointerCell = null;
    return cell;
  }

  function cancelPointerAction() {
    actionState.pointerCell = null;
    actionState.pointerTool = null;
    actionState.pointerPress = null;
  }

  function clearPointer() {
    actionState.mousePosition = null;
    cancelPointerAction();
  }

  function clearGameplayInput() {
    const { keys } = getState();
    deps.eatReceipt?.cancel();
    keys.clear();
    clearAttackBuffer();
    clearPointer();
  }

  function sameTile(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function say(text, cue = "cue") {
    setMessage(text);
    if (!deps.eatReceipt?.capture(cue)) sound(cue);
  }

  return {
    canReachCell,
    canvasWorldPoint,
    worldCell,
    canvasTile,
    hoverCell,
    facingCell,
    interactCell,
    cancelPointerAction,
    clearPointer,
    clearGameplayInput,
    sameTile,
    say,
  };
}

export function createFarmHarvest(deps, links, rawDeps) {
  const {
    rates,
    stockLabels,
    wildPlants,
    survivalStockKey,
    getState,
    setMessage,
    sparks,
    actionAt,
    survivalViews,
    cultivatedAt,
    wildPlantAt,
    dropGroundItems,
  } = deps;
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
      () => drawIsolatedStream(survival.plantLoot),
    );
    const pickedCount = picked.length;
    if (!pickedCount) return false;
    const target = () => ({ x: player.x - 4 * player.dx, y: player.y - 6 });
    const receive = (id) => {
      survival.stock[id] = (survival.stock[id] ?? 0) + 1;
      rawDeps.updatePickupBar([[id, 1]]);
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
      if (survival.cozyMode)
        survivalViews.queueHarvest(at, "sweetPotato", 1, target, receive);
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
    dropGroundItems(at, { [plant]: wildForageYield });
    actionAt("reach", at, "hand");
    sparks(at.x, at.y - 3, wildPlants[plant].color, 6, "wood");
    links.say(
      `${stockLabels[plant]} ×${wildForageYield} dropped nearby. Move closer to collect.`,
      "grass",
    );
    return true;
  }

  return { dropCultivatedItems, harvestCrops, harvestPlant };
}
