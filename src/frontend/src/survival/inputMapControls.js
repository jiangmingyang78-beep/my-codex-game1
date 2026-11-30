import {
  CAMP_LANDMARK,
  landmarkId,
  landmarkKinds,
} from "../systems/survival/landmarks.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";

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
    paintLandmarkControls,
  } = deps;

  const oreFilter = $("oreFilter");
  for (const [id, def] of Object.entries(oreTypes)) {
    oreFilter.add(new Option(def.name, id));
  }
  oreFilter.add(new Option(terrainContent[COAL_VEIN].name, "coal"));
  oreFilter.addEventListener("change", () => {
    setSelectedOre(oreFilter.value);
    invalidateMiniLayer();
    drawMini();
  });

  const landmarkKind = $("landmarkKind");
  const landmarkTarget = $("landmarkTarget");
  for (const [kind, def] of Object.entries(landmarkKinds)) {
    landmarkKind.add(new Option(def.name, kind));
  }
  landmarkTarget.addEventListener("change", () => {
    const { phase, survival } = getState();
    if (phase !== "play") {
      landmarkTarget.value = survival.landmarkTarget;
      return;
    }
    saveLandmarkTarget(landmarkTarget.value);
  });
  $("addLandmark").addEventListener("click", () => {
    const { phase, player, survival } = getState();
    if (phase !== "play") return;
    const mark = { ...worldCell(player), kind: landmarkKind.value };
    const id = landmarkId(mark);
    const existing = survival.landmarks.find(
      (entry) => landmarkId(entry) === id,
    );
    if (existing) existing.kind = mark.kind;
    else survival.landmarks.push(mark);
    saveLandmarkTarget(id);
    paintLandmarkControls();
  });
  $("removeLandmark").addEventListener("click", () => {
    const { phase, survival } = getState();
    if (phase !== "play" || survival.landmarkTarget === CAMP_LANDMARK) return;
    survival.landmarks = survival.landmarks.filter(
      (mark) => landmarkId(mark) !== survival.landmarkTarget,
    );
    saveLandmarkTarget(CAMP_LANDMARK);
    paintLandmarkControls();
    landmarkTarget.focus();
  });
}
