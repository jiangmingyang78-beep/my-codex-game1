import { rollRun } from "../core/rng.ts";
import { currentFolklore } from "../systems/myth/folkloreWeather.ts";
import {
  cancelIceFishing,
  createIceFishing,
  fishingPondOffsets,
  placeIceFishing,
  pressIceFishing,
  rollFishingLoot,
  tickIceFishing,
} from "../systems/survival/iceFishing.ts";
import { isPlantSolidAt, tileKey } from "../systems/survival/plantSystem.ts";
import {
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
import { updateFishingButton } from "./fishingActionButton.js";
import { createFishingExchange } from "./fishingExchange.js";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";

export function createIceFishingActivity(deps) {
  const { $, world, getState, sameTile, writeSave, setMessage } = deps;

  const touchPointer = globalThis.matchMedia?.("(any-pointer: coarse)");
  let fishing = createIceFishing(0);
  let fishingSpot = null;
  let fishingSpots = [];
  let spotCenters = new WeakMap();
  let shortcutShown;

  const iceFishingSpotAt = (cell) =>
    cell && fishingSpots.find((spot) => sameTile(spot, cell));

  function initIceFishing(savedHero) {
    const { survival, plantRegistry } = getState();
    const seed = survival.seed ?? 0;
    const survivalRoads = deps.getSurvivalRoads();
    fishing = createIceFishing(
      Number.isInteger(survival.iceFishingRng)
        ? survival.iceFishingRng
        : seed ^ 0x73ed14b5,
    );
    fishingSpot = null;
    fishingSpots = [];
    const actionButton = $("iceFishingAction");
    actionButton.hidden = true;
    actionButton.ariaKeyShortcuts = "E";
    const heroCell = savedHero ? deps.worldCell(savedHero) : null;
    const walkable = (x, y) =>
      !solidTerrain(world[y][x]) &&
      !deps.buildingBlocks(x, y) &&
      !isPlantSolidAt(plantRegistry, x, y);
    const available = (x, y) => {
      const id = cellKey(x, y);
      return (
        !deps.featureAt({ x, y }) &&
        !survival.plots[id] &&
        !survival.builds[id] &&
        !plantRegistry.has(tileKey(x, y)) &&
        !survival.groundItems[id] &&
        !deps.removedResources.has(String(id))
      );
    };
    if (!survival.iceFishingLayout?.spots?.length) {
      survival.iceFishingLayout = placeIceFishing(seed, deps.camp, {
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
    spotCenters = new WeakMap();
    for (const spot of fishingSpots) {
      const { x, y } = spot;
      spotCenters.set(spot, point(x, y));
      world[y][x] = 4;
    }
  }

  function fishingSpotInReach(spot) {
    if (!spot) return false;
    const { player } = getState();
    const at = spotCenters.get(spot) ?? point(spot.x, spot.y);
    if (
      Math.abs(player.x - at.x) > FISHING_REACH ||
      Math.abs(player.y - at.y) > FISHING_REACH
    )
      return false;
    const reach = distance(player, at);
    return reach <= FISHING_REACH && deps.clearCombatPath(player, at, reach);
  }

  const nearIceFishingSpot = () =>
    fishingSpotInReach(fishingSpot)
      ? fishingSpot
      : fishingSpots.find(fishingSpotInReach);

  function paintFishingAction() {
    paintFishingSpot(nearIceFishingSpot());
  }

  function paintFishingSpot(spot) {
    const button = $("iceFishingAction");
    if (button.hidden === Boolean(spot)) button.hidden = !spot;
    if (!spot) return;
    const state = spot === fishingSpot ? fishing.phase : "idle";
    shortcutShown = updateFishingButton(
      button,
      state,
      Boolean(getState().craftJob),
      !touchPointer?.matches,
      shortcutShown,
    );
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
    if (!action) {
      setMessage("Wait for the float to dip before reeling in.");
      return;
    }
    const at = point(spot.x, spot.y);
    if (action === "cast") {
      deps.actionAt("reach", at, "hand");
      setMessage("Line cast. Reel in when the float dips.");
      writeSave();
    } else if (action === "catch") {
      const loot = rollFishingLoot(deps.iceFishingLoot.catches, () =>
        rollRun(fishing),
      );
      const target = () => ({ x: player.x - 4 * player.dx, y: player.y - 6 });
      deps.actionAt("reach", at, "hand");
      const note = loot.note
        ? deps.lore.bottleNotes[
            Math.floor(rollRun(fishing) * deps.lore.bottleNotes.length)
          ]
        : null;
      const receipt = `Caught ${deps.stockLabels[loot.item]}.`;
      let pendingReceipt;
      setMessage(receipt);
      if (note) deps.campfireToast.show(note.body, note.title);
      deps.survivalViews.queueHarvest(
        at,
        loot.item,
        1,
        target,
        (id) => {
          survival.stock[id]++;
          deps.updatePickupBar([[id, 1]]);
          deps.survivalHud();
          const saved = writeSave();
          if (saved && pendingReceipt === $("message").textContent) {
            setMessage(receipt);
          }
        },
        (arrival) => deps.survivalJuice.emitFishingCatch(arrival),
      );
      // The first checkpoint includes the item while its pickup is in flight.
      if (writeSave() === false) {
        pendingReceipt = withSaveWarning(receipt, false);
        setMessage(pendingReceipt);
      }
    }
    paintFishingAction();
  }

  function updateIceFishing(dt) {
    let reachable;
    if (fishing.phase !== "idle") {
      if (!fishingSpotInReach(fishingSpot)) {
        changeFishingSpot(null);
        setMessage("Fishing canceled: you moved out of reach.");
      } else {
        reachable = fishingSpot;
        const wasBiting = fishing.phase === "bite";
        const { survival } = getState();
        const folklore = currentFolklore(survival.myth, survival.age);
        if (tickIceFishing(fishing, dt * (folklore?.effect.fishingRate ?? 1))) {
          const { x, y, dx, dy } = fishingSpot;
          const at = point(x, y);
          deps.survivalJuice.emitFishingBite({
            x: at.x + dx * 3,
            y: at.y + dy * 3,
          });
        } else if (wasBiting && fishing.phase === "waiting") {
          setMessage("The fish got away. Your line is still cast.");
        }
      }
    }
    paintFishingSpot(reachable ?? nearIceFishingSpot());
  }

  const exchangeFishingFind = createFishingExchange(deps);

  return {
    iceFishingSpotAt,
    initIceFishing,
    fishingSpotInReach,
    nearIceFishingSpot,
    paintFishingAction,
    fishAt,
    updateIceFishing,
    exchangeFishingFind,
    getFishingState: () => ({ fishing, fishingSpot, fishingSpots }),
  };
}
