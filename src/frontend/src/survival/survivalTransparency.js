import "../shared/transparency.css";
import "../shared/survivalPressure.css";
import "./bundleMilestones.css";
import { createWorldLookupOverlay } from "../shared/WorldLookupOverlay.js";
import { bindItemLookup } from "../shared/lookupDialog.js";
import { createCoverageDataLayer } from "./CoverageDataLayer.js";
import { bindBundleHints, bundleLookupRows } from "./bundleHints.js";
import {
  createSurvivalLookupIndex,
  survivalLookupName,
} from "./survivalLookupIndex.js";
import { survivalWorldDetails } from "./survivalWorldDetails.js";

export function wireSurvivalTransparency(run) {
  const index = createSurvivalLookupIndex(run);
  bindBundleHints(run);
  bindItemLookup({
    index,
    extraRows: (id, mode) => bundleLookupRows(run, id, mode),
    name: (id) => survivalLookupName(run, id),
    beforeOpen: () => run.clearGameplayInput(),
    allowed: () =>
      run.mode === "survival" &&
      (run.phase === "play" || run.phase === "pack" || run.phase === "tech"),
  });
  const overlay = createWorldLookupOverlay(
    run.canvas.parentElement,
    survivalWorldDetails(run, index),
  );
  run.updateWorldLookup = overlay.update;
  run.drawCoverage = createCoverageDataLayer(run).draw;
}
