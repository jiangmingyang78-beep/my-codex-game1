import { insideFireCircle } from "../systems/campCircle.ts";
import { CampRouteCache } from "../systems/survival/campApproach.ts";
import {
  feedHearthWithTwig,
  helperHearthNeedsTwig,
} from "../systems/survival/campProjects.ts";
import {
  needsFarmWater,
  needsPlantWater,
  waterFarmPlot,
  waterPlantAt,
} from "../systems/survival/plantSystem.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE, distance, point } from "./config.js";
import { invalidateGroundPileItemKinds } from "./groundPileKinds.js";

const CRITTER_WORK_TILES = 7;

const routeCellKey = (cell) => `${cell.x},${cell.y}`;
const fireDropRadius = SIZE * 2;

export function createCampCritterSite({
  camp,
  getState,
  validCell,
  clearAt,
  worldCell,
  sameTile,
  cultivatedAt,
  clearVisibleCells,
  dropGroundItems,
}) {
  const critterRouteCache = new CampRouteCache(6);

  const critterWalkable = (at) =>
    validCell(Math.floor(at.x / SIZE), Math.floor(at.y / SIZE)) &&
    clearAt(at.x, at.y, 2);
  const critterWalkableCell = (x, y) => critterWalkable(point(x, y));

  function critterPath(from, to) {
    if (!critterWalkable(to)) return;
    const start = worldCell(from);
    const end = worldCell(to);
    const routes = critterRouteCache.get(
      start,
      getState().obstacleVersion,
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
    let rangeByPoint;
    const rangeFromCenter = (at) => {
      rangeByPoint ??= new Map();
      let range = rangeByPoint.get(at);
      if (range === undefined) {
        range = distance(at, center);
        rangeByPoint.set(at, range);
      }
      return range;
    };
    const r = CRITTER_WORK_TILES;
    const circle = { ...center, radius: r * SIZE };
    for (let y = camp.y - r; y <= camp.y + r; y++) {
      for (let x = camp.x - r; x <= camp.x + r; x++) {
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
            byFire: rangeFromCenter(at) < fireDropRadius,
          });
        }
      }
    }
    const nearer = (a, b) => rangeFromCenter(a.at) - rangeFromCenter(b.at);
    return { crops: crops.sort(nearer), piles: piles.sort(nearer) };
  }

  const critterWorkActions = {
    scan: scanCritterWork,
    path: critterPath,
    walkable: critterWalkable,
    lowFuel: () => helperHearthNeedsTwig(getState().survival.fuel),
    water: (t) => {
      const { survival, plantRegistry } = getState();
      return t.kind === "plot"
        ? waterFarmPlot(survival.plots[cellKey(t.x, t.y)])
        : waterPlantAt(plantRegistry, t.x, t.y);
    },
    take: (target, item) => {
      const { survival } = getState();
      const pile = survival.groundItems[target.id];
      if (!pile || pile.landsAt > survival.age || !(pile.items[item] > 0)) {
        return false;
      }
      const remaining = pile.items[item] - 1;
      pile.items[item] = remaining;
      if (remaining === 0) {
        Reflect.deleteProperty(pile.items, item);
        invalidateGroundPileItemKinds(pile.items);
      }
      if (!Object.keys(pile.items).length) {
        Reflect.deleteProperty(survival.groundItems, target.id);
      }
      clearVisibleCells();
      return true;
    },
    drop: (at, item) => dropGroundItems(at, { [item]: 1 }),
    feedTwig: () => feedHearthWithTwig(getState().survival),
  };

  function critterDepot(center) {
    const east = point(camp.x + 1, camp.y + 1);
    if (critterWalkable(east)) return east;
    const west = point(camp.x - 1, camp.y + 1);
    return critterWalkable(west) ? west : center;
  }

  return {
    critterWalkable,
    critterWalkableCell,
    critterPath,
    scanCritterWork,
    critterWorkActions,
    critterDepot,
  };
}
