import { harvestCropChain } from "../systems/survival/plantSystem.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { point } from "./config.js";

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
    links.say(`Pick it up${stockLabels[plant]}, Close to pick up.`, "grass");
    return true;
  }

  return { dropCultivatedItems, harvestCrops, harvestPlant };
}
