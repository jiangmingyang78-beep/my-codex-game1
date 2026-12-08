import { drawSurvivalMapMark } from "../game/ui/survivalLandmarkMap.ts";
import { encounterById } from "../systems/survival/encounterPlan.ts";
import {
  CAMP_LANDMARK,
  landmarkBearing,
  landmarkId,
  landmarkKinds,
} from "../systems/survival/landmarks.ts";
import { SIZE } from "./config.js";

const campName = "Campfire Camp";

function targetName(mark) {
  if (mark.kind === "camp") return campName;
  if (mark.kind === "encounter") return encounterById.get(mark.templateId).name;
  return landmarkKinds[mark.kind].name;
}

export function createMinimapLandmarks(deps, campMapMark, drawMini) {
  const { $, mini, getState, writeSave } = deps;
  let paintedSpentCount = 0;

  function encounterMarks() {
    const { survival, seededWorld } = getState();
    return (seededWorld?.encounters ?? []).filter((site) =>
      survival.encounterProgress.discovered.includes(site.id),
    );
  }

  function landmarkRemovalDisabled(survival, id) {
    return (
      id === CAMP_LANDMARK || survival.encounterProgress.discovered.includes(id)
    );
  }

  function paintLandmarkControls() {
    const { survival } = getState();
    const select = $("landmarkTarget");
    const { spent } = survival.encounterProgress;
    const pending = document.createElement("optgroup");
    pending.label = "Unexplored sites";
    const explored = document.createElement("optgroup");
    explored.label = "Explored sites";
    for (const site of encounterMarks()) {
      const option = new Option(
        `${encounterById.get(site.templateId).name} · ${site.x}, ${site.y}`,
        site.id,
      );
      (spent.includes(site.id) ? explored : pending).append(option);
    }
    select.replaceChildren(
      new Option(campName, CAMP_LANDMARK),
      ...survival.landmarks.map(
        (mark) =>
          new Option(
            `${landmarkKinds[mark.kind].name} · ${mark.x}, ${mark.y}`,
            landmarkId(mark),
          ),
      ),
      ...[pending, explored].filter((group) => group.childElementCount),
    );
    select.value = survival.landmarkTarget;
    paintedSpentCount = spent.length;
    $("removeLandmark").disabled = landmarkRemovalDisabled(
      survival,
      survival.landmarkTarget,
    );
  }

  function drawLandmarks(left, top, position) {
    const { survival, player } = getState();
    if (survival.encounterProgress.spent.length !== paintedSpentCount)
      paintLandmarkControls();
    const origin = { x: left, y: top };
    const playerDot = {
      x: (player.x / SIZE - left) * 3,
      y: (player.y / SIZE - top) * 3,
    };
    let target = campMapMark;
    for (const site of encounterMarks()) {
      const mark = {
        kind: "encounter",
        templateId: site.templateId,
        x: site.x,
        y: site.y,
      };
      if (site.id === survival.landmarkTarget) target = mark;
      else drawSurvivalMapMark(mini, mark, origin, playerDot, false);
    }
    for (const mark of survival.landmarks) {
      if (landmarkId(mark) === survival.landmarkTarget) target = mark;
      else drawSurvivalMapMark(mini, mark, origin, playerDot, false);
    }
    if (target !== campMapMark) {
      drawSurvivalMapMark(mini, campMapMark, origin, playerDot, false);
    }
    drawSurvivalMapMark(mini, target, origin, playerDot, true);
    const { distance, direction } = landmarkBearing(position, target);
    const label = distance
      ? `${direction} · ${distance} ${distance === 1 ? "tile" : "tiles"}`
      : `At ${targetName(target)}`;
    const bearing = $("landmarkBearing");
    if (bearing.textContent !== label) bearing.textContent = label;
  }

  function saveLandmarkTarget(id) {
    const { survival } = getState();
    survival.landmarkTarget = id;
    $("removeLandmark").disabled = landmarkRemovalDisabled(survival, id);
    drawMini();
    return writeSave();
  }

  return {
    encounterMarks,
    paintLandmarkControls,
    drawLandmarks,
    saveLandmarkTarget,
  };
}
