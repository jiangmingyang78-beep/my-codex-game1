import "../shared/transparency.css";
import "../shared/survivalPressure.css";
import "./bundleMilestones.css";
import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { createWorldLookupOverlay } from "../shared/WorldLookupOverlay.js";
import { bindItemLookup } from "../shared/lookupDialog.js";
import { createCoverageDataLayer } from "./CoverageDataLayer.js";
import {
  createSurvivalLookupIndex,
  survivalLookupName,
} from "./survivalLookupIndex.js";
import { survivalWorldDetails } from "./survivalWorldDetails.js";

function bundleLookupRows(run, id, mode) {
  if (mode !== "uses" || !run.survival) return [];
  return bundleMilestones
    .needs(run.survival.bundleProgress, id)
    .map(({ bundle, group, count }) => ({
      kind: "Bundle needed",
      label: `${group.name} / ${bundle.name}`,
      amount: count,
    }));
}

function bindBundleHints(run) {
  const tip = document.createElement("div");
  tip.className = "bundle-needed-tip";
  tip.role = "tooltip";
  tip.hidden = true;
  let target = null;
  function hide() {
    if (!target) return;
    delete target.dataset.bundleNeeded;
    target = null;
    tip.hidden = true;
  }
  function show(event) {
    const item = event.target.closest?.("[data-lookup-item]");
    if (item === target) return;
    hide();
    if (!item || run.mode !== "survival") return;
    if (!bundleLookupRows(run, item.dataset.lookupItem, "uses").length) return;
    target = item;
    target.dataset.bundleNeeded = "";
    (item.closest("dialog") ?? document.body).append(tip);
    tip.textContent = "Bundle needed";
    tip.hidden = false;
    const rect = item.getBoundingClientRect();
    tip.style.left = `${Math.max(4, Math.min(rect.left, innerWidth - tip.offsetWidth - 4))}px`;
    tip.style.top = `${Math.max(4, rect.top - tip.offsetHeight - 3)}px`;
  }
  const leave = (event) => {
    if (!target?.contains(event.relatedTarget)) hide();
  };
  document.addEventListener("pointerover", show);
  document.addEventListener("pointerout", leave);
  document.addEventListener("focusin", show);
  document.addEventListener("focusout", leave);
}

export function wireSurvivalTransparency(run) {
  let cached;
  const current = () => {
    cached ??= createSurvivalLookupIndex(run);
    return cached;
  };
  const index = {
    get: (id, mode) => current().get(id, mode),
    enemyDrops: (id) => current().enemyDrops(id),
  };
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
