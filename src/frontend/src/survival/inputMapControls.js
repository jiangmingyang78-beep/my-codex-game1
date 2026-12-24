import {
  CAMP_LANDMARK,
  landmarkId,
  landmarkKinds,
} from "../systems/survival/landmarks.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";
import { withSaveWarning } from "./saveWarning.js";

export function bindInputMapControls(deps) {
  const {
    $,
    terrainContent,
    oreTypes,
    getState,
    worldCell,
    invalidateMiniLayer,
    setSelectedOre,
    drawMini,
    saveLandmarkTarget,
    setMessage,
    paintLandmarkControls,
  } = deps;

  const oreFilter = $("oreFilter");
  for (const [id, def] of Object.entries(oreTypes))
    oreFilter.add(new Option(def.name, id));
  oreFilter.add(new Option(terrainContent[COAL_VEIN].name, "coal"));
  oreFilter.addEventListener("change", () => {
    setSelectedOre(oreFilter.value);
    invalidateMiniLayer();
    drawMini();
  });

  const landmarkKind = $("landmarkKind");
  const landmarkTarget = $("landmarkTarget");
  for (const [kind, def] of Object.entries(landmarkKinds))
    landmarkKind.add(new Option(def.name, kind));
  landmarkTarget.addEventListener("change", () => {
    const { phase, survival } = getState();
    if (phase !== "play") {
      landmarkTarget.value = survival.landmarkTarget;
      return;
    }
    const saved = saveLandmarkTarget(landmarkTarget.value);
    const label = landmarkTarget.selectedOptions[0]?.label;
    if (label) setMessage(withSaveWarning(`Tracking ${label}.`, saved));
  });
  $("addLandmark").addEventListener("click", () => {
    const { phase, player, survival } = getState();
    if (phase !== "play") return;
    const mark = { ...worldCell(player), kind: landmarkKind.value };
    const id = landmarkId(mark);
    const existing = survival.landmarks.find(
      (entry) => landmarkId(entry) === id,
    );
    const name = landmarkKinds[mark.kind].name;
    const location = `${mark.x}, ${mark.y}`;
    const previous = existing ? landmarkKinds[existing.kind].name : "";
    if (existing) existing.kind = mark.kind;
    else survival.landmarks.push(mark);
    const saved = saveLandmarkTarget(id);
    paintLandmarkControls();
    const message = previous
      ? previous === name
        ? `Already marked ${name} at ${location}.`
        : `Changed ${previous} to ${name} at ${location}.`
      : `Added ${name} at ${location}.`;
    setMessage(withSaveWarning(message, saved));
  });
  $("removeLandmark").addEventListener("click", () => {
    const { phase, survival } = getState();
    if (phase !== "play" || survival.landmarkTarget === CAMP_LANDMARK) return;
    const removed = survival.landmarks.find(
      (mark) => landmarkId(mark) === survival.landmarkTarget,
    );
    survival.landmarks = survival.landmarks.filter(
      (mark) => landmarkId(mark) !== survival.landmarkTarget,
    );
    const saved = saveLandmarkTarget(CAMP_LANDMARK);
    paintLandmarkControls();
    landmarkTarget.focus();
    if (removed)
      setMessage(
        withSaveWarning(
          `Removed ${landmarkKinds[removed.kind].name}. Tracking Campfire Camp.`,
          saved,
        ),
      );
  });
}
