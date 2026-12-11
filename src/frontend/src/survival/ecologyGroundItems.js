import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import {
  DROP_TIME,
  INTERACT_REACH,
  PICKUP_REACH,
  SIZE,
  distance,
  point,
} from "./config.js";
import { invalidateGroundPileItemKinds } from "./groundPileKinds.js";
import { itemIcon } from "./itemSprites.js";
import { tilePoint } from "./worldMap.js";

export function createEcologyGroundItems(deps, terrainResources) {
  const {
    terrainContent,
    getState,
    clearVisibleCells,
    $,
    stockLabels,
    worldCell,
    sparks,
    sound,
  } = deps;
  const dropMotion = new WeakMap();
  const pickupNotices = new Map();

  function harvestResource(type) {
    return terrainResources[terrainContent[type]?.id];
  }

  function harvestable(type) {
    return Boolean(harvestResource(type));
  }

  function dropGroundItems(at, items) {
    const { survival } = getState();
    const id = cellKey(Math.floor(at.x / SIZE), Math.floor(at.y / SIZE));
    if (!survival.groundItems[id]) {
      clearVisibleCells();
      survival.groundItems[id] ||= { items: {}, landsAt: 0 };
    }
    const pile = survival.groundItems[id];
    for (const [item, count] of Object.entries(items)) {
      if (!Object.hasOwn(pile.items, item))
        invalidateGroundPileItemKinds(pile.items);
      pile.items[item] = (pile.items[item] ?? 0) + count;
    }
    pile.landsAt = survival.age + DROP_TIME;
    dropMotion.set(pile, { x: at.x, y: at.y - 8, age: survival.age });
  }

  function paintPickupBar() {
    $("pickupBar").hidden = pickupNotices.size === 0;
    let markup = "";
    for (const [id, { count }] of pickupNotices) {
      markup += `<li data-lookup-item="${id}">${itemIcon(id)}${stockLabels[id]} <b>×${count}</b></li>`;
    }
    $("pickupList").innerHTML = markup;
  }

  function updatePickupBar(receipts) {
    const { tick } = getState();
    let changed = false;
    for (const [id, notice] of pickupNotices) {
      if (notice.until <= tick) {
        pickupNotices.delete(id);
        changed = true;
      }
    }
    for (const [id, count] of receipts) {
      const total = count + (pickupNotices.get(id)?.count ?? 0);
      pickupNotices.delete(id);
      pickupNotices.set(id, { count: total, until: tick + 4 });
      changed = true;
    }
    if (changed) paintPickupBar();
  }

  function collectGroundItems(targetId) {
    const { survival, player } = getState();
    const piles = survival.groundItems;
    const received = {};
    function collect(key, pile, at, reach) {
      if (survival.age < pile.landsAt || distance(player, at) > reach) return;
      for (const [id, count] of Object.entries(pile.items)) {
        survival.stock[id] += count;
        received[id] = (received[id] ?? 0) + count;
      }
      Reflect.deleteProperty(piles, key);
    }
    if (targetId === undefined) {
      const { x, y } = worldCell(player);
      const radius = PICKUP_REACH / SIZE;
      const left = x - radius;
      const right = x + radius;
      const bottom = y + radius;
      for (let ty = y - radius; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          const id = cellKey(tx, ty);
          const pile = piles[id];
          if (pile) collect(id, pile, point(tx, ty), PICKUP_REACH);
        }
      }
    } else {
      const pile = piles[targetId];
      if (pile) collect(targetId, pile, tilePoint(targetId), INTERACT_REACH);
    }
    const receipts = Object.entries(received);
    updatePickupBar(receipts);
    if (!receipts.length) return false;
    clearVisibleCells();
    sparks(player.x, player.y - 4, "#dfd69d", 5, "magic");
    sound("cue");
    return true;
  }

  function getDropMotion() {
    return dropMotion;
  }
  function clearPickupNotices() {
    pickupNotices.clear();
    paintPickupBar();
  }

  return {
    harvestResource,
    harvestable,
    dropGroundItems,
    paintPickupBar,
    updatePickupBar,
    collectGroundItems,
    getDropMotion,
    clearPickupNotices,
  };
}
