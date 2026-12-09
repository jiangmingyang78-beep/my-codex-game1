import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { treatXirang } from "../systems/myth/ritualFacilities.ts";
import {
  consecrateTree,
  gatherSacredTree,
  invalidateSacredTrees,
  offerAtBanyan,
  sacredTree,
} from "../systems/myth/sacredTrees.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { HARVEST_INTERVAL, point } from "./config.js";
import { interactFolklore } from "./folkloreRuntime.js";
import { saveRetryHelp, withSaveWarning } from "./saveWarning.js";

export function createFarmActionDispatch(deps, actionState, links) {
  const {
    getState,
    terrainTile,
    survivalHud,
    writeSave,
    dropGroundItems,
    incrementObstacleVersion,
    iceFishingSpotAt,
    fishAt,
    nightGuests,
    feedNightGuest,
    examineSite,
    cultivatedAt,
    collectGroundItems,
    getCraftJob,
    heldQuickItem,
    heldTool,
    activateMythTool,
  } = deps;
  function actSurvival(cell = links.interactCell(), tool = heldTool()) {
    const { survival, tick, plantRegistry, dailyClock, seededWorld } =
      getState();
    if (getCraftJob()) return;
    if (tool === "fish") {
      const spot = iceFishingSpotAt(cell);
      if (spot) fishAt(spot);
      return;
    }
    if (cell && tool === "hand") {
      const guest = nightGuests().find((a) =>
        links.sameTile(links.worldCell(a), cell),
      );
      if (guest) {
        feedNightGuest(guest);
        return;
      }
    }
    if (examineSite(cell)) return;
    if (!links.canReachCell(cell)) {
      links.say("Move closer.", "denied");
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
    if (tool === "hand" && interactFolklore(deps, links, cell, at)) return;
    if (tool === "hand" && heldQuickItem()?.key === "xirang_silt") {
      const eligible =
        Boolean(plot) || seededWorld?.getTileMeta(x, y).material === "mud";
      if (!treatXirang(survival.myth, s, x, y, eligible)) {
        links.say(
          "Use Xirang Silt once on a muddy bank or tilled plot.",
          "denied",
        );
        return;
      }
      survivalHud();
      links.say(
        withSaveWarning("Xirang Silt has stabilized the ground.", writeSave()),
        "grass",
      );
      return;
    }
    if (plant && (tool === "hand" || tool === "gather")) {
      const item = heldQuickItem()?.key;
      const tree = sacredTree(plant.plantId);
      if (item === "shimenawa" && consecrateTree(survival, plant)) {
        invalidateSacredTrees(plantRegistry);
        incrementObstacleVersion(x, y);
        const { name, effect } = sacredTree(plant.plantId);
        links.say(
          `Used 1 ${deps.stockLabels[item]}. ${name} wards a ${effect.wardRadius}-tile radius.`,
          "cue",
        );
        survivalHud();
        writeSave();
        return;
      }
      if (tree) {
        const banyan = plant.plantId === "ashvattha_banyan";
        const kodamaMist =
          plant.plantId === "kodama_cedar" &&
          plant.stage === 2 &&
          !plant.stump &&
          (survival.myth.treesByTile?.[plant.key]?.mistUntilDay ?? 0) >
            dailyClock.day;
        const wish = banyan
          ? offerAtBanyan(survival, plant, dailyClock.day)
          : null;
        const drops = banyan
          ? wish?.drops
          : gatherSacredTree(survival, plant, dailyClock.day);
        if (!drops) {
          if (
            plant.plantId === "ashvattha_banyan" &&
            plant.stage === 2 &&
            !plant.stump
          ) {
            const answered =
              survival.myth.treesByTile?.[plant.key]?.lastWishDay ===
              dailyClock.day;
            links.say(
              answered
                ? `${tree.name} has answered today. Return tomorrow.`
                : `Bring Wood, Stone or Wheat to ${tree.name}.`,
            );
          } else {
            links.say(
              kodamaMist
                ? "Offer 1 Wild Berry to clear the Kodama mist."
                : `${tree.name} has no offering to exchange right now.`,
            );
          }
          return;
        }
        const rewardKeys = Object.keys(drops);
        if (rewardKeys.length) dropGroundItems(at, drops);
        const reward = rewardKeys[0];
        links.say(
          wish
            ? `Offered 1 ${deps.stockLabels[wish.offering]}. ${deps.stockLabels[reward]} ×${drops[reward]} dropped at the tree.`
            : kodamaMist
              ? "Offered 1 Wild Berry. The Kodama mist has cleared."
              : `${tree.name} accepted your visit.`,
          "cue",
        );
        survivalHud();
        writeSave();
        return;
      }
    }
    switch (tool) {
      case "mythUse":
        activateMythTool(heldQuickItem()?.key, cell);
        return;
      case "plant":
        if (
          !links.actPlant(
            cell,
            tick,
            plantRegistry,
            x,
            y,
            id,
            at,
            s,
            plot,
            build,
          )
        )
          return;
        break;
      case "fertilize":
        if (!links.actFertilize(tick, plantRegistry, x, y, at, s, plant, plot))
          return;
        break;
      case "chopPlant":
        if (!links.actChopPlant(survival, tick, plantRegistry, x, y, id, at))
          return;
        break;
      case "gather":
        if (!links.harvestPlant(cell)) return;
        actionState.nextWork =
          tick +
          HARVEST_INTERVAL /
            bundleMilestones.perks(survival.bundleProgress).gather;
        break;
      case "pickup":
        if (!collectGroundItems(id)) return;
        break;
      case "provision":
        links.consumeProvision(heldQuickItem()?.key);
        return;
      case "axe":
        if (!links.actAxe(survival, tick, x, y, id, at, type, s)) return;
        break;
      case "hoe":
        if (!links.actHoe(cell, survival, tick, id, at)) return;
        break;
      case "seed":
        if (!links.actSeed(at, s, plot, plant)) return;
        break;
      case "water":
        if (
          !links.actWater(cell, plantRegistry, x, y, at, type, s, plot, plant)
        )
          return;
        break;
      case "build":
        if (!links.actBuild(cell, survival, tick, x, y, id, at, type, build))
          return;
        break;
      case "salvage":
        if (!links.actSalvage(survival, tick, x, y, id, at, build)) return;
        break;
      default:
        if (!links.interactWithHand(cell, id, at, plot, build)) return;
    }
    survivalHud();
    if (writeSave() === false) links.say(saveRetryHelp, "denied");
  }

  return { actSurvival };
}
