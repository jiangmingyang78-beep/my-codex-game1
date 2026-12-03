import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";

export function bundleLookupRows(run, id, mode) {
  if (mode !== "uses" || !run.survival) return [];
  const progress = run.survival.bundleProgress;
  return bundleMilestones
    .needs(progress, id)
    .map(({ bundle, group, count }) => ({
      kind: "Bundle needed",
      label: `${group.name} / ${bundle.name}`,
      amount: count,
    }));
}

export function bindBundleHints(run) {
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
    const rows = bundleLookupRows(run, item.dataset.lookupItem, "uses");
    if (!rows.length) return;
    target = item;
    target.dataset.bundleNeeded = "";
    (item.closest("dialog") ?? document.body).append(tip);
    tip.textContent = "Bundle needed";
    tip.hidden = false;
    const rect = item.getBoundingClientRect();
    tip.style.left = `${Math.max(4, Math.min(rect.left, innerWidth - tip.offsetWidth - 4))}px`;
    tip.style.top = `${Math.max(4, rect.top - tip.offsetHeight - 3)}px`;
  }

  function leave(event) {
    if (target?.contains(event.relatedTarget)) return;
    hide();
  }

  document.addEventListener("pointerover", show);
  document.addEventListener("pointerout", leave);
  document.addEventListener("focusin", show);
  document.addEventListener("focusout", leave);
}
