import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { packRules } from "../systems/survival/facilities.ts";
import { syncPack } from "../systems/survival/packStorage.ts";
import { itemIcon } from "./itemSprites.js";

export function createBundlePanel(deps, refresh) {
  const {
    $,
    getState,
    canReachCell,
    getSurvivalCamp,
    plans,
    stockLabels,
    costLabel,
  } = deps;
  const board = $("bundleBoard");
  const status = $("bundleStatus");

  function unlockLabel(unlock) {
    if (unlock.kind === "plan") return `${plans[unlock.plan].name} blueprint`;
    if (unlock.kind === "repair")
      return `Camp facilities recover ${unlock.amount} durability at dawn`;
    const percent = Math.round((unlock.multiplier - 1) * 100);
    return `+${percent}% ${unlock.kind === "move" ? "movement speed" : "gathering speed"}`;
  }

  function paint() {
    const { survival } = getState();
    const { bundleProgress, stock } = survival;
    const near = canReachCell(getSurvivalCamp());
    $("bundleReach").textContent = near
      ? ""
      : "Move closer to the campfire to donate.";
    board.innerHTML = bundleMilestones.groups
      .map((group) => {
        const unlocked = bundleProgress.unlocked.includes(group.id);
        const open = bundleMilestones.available(bundleProgress, group);
        const gate = bundleMilestones.groups.find(
          ({ id }) => id === group.requires,
        );
        const cards = group.bundles
          .map((bundle) => {
            const submitted = bundleProgress.submitted[bundle.id] ?? [];
            const done = bundleProgress.completed.includes(bundle.id);
            const ready = near && open && !done;
            const canSubmit = (item, count) =>
              ready && !submitted.includes(item) && stock[item] >= count;
            const options = Object.entries(bundle.items);
            const rows = options
              .map(([item, count]) => {
                const delivered = submitted.includes(item);
                const available = canSubmit(item, count);
                const held = stock[item] ?? 0;
                const label = delivered
                  ? "Donated"
                  : done
                    ? "Optional"
                    : available
                      ? `Donate ${count}`
                      : !open
                        ? "Locked"
                        : held < count
                          ? `Have ${held} / ${count}`
                          : "Too far";
                return `<li data-lookup-item="${item}"><span>${itemIcon(item)} ${stockLabels[item]} ×${count}</span><button type="button" data-bundle="${bundle.id}" data-donation="${item}" aria-label="${label}: ${stockLabels[item]} for ${bundle.name}" ${available ? "" : "disabled"}>${label}</button></li>`;
              })
              .join("");
            const blueprints =
              bundle.plans?.map((id) => `${plans[id].name} blueprint`) ?? [];
            const reward = [costLabel(bundle.reward), ...blueprints].join(
              " · ",
            );
            return `<article class="bundle-card"><h4>${bundle.name}</h4><p>${done ? "Complete" : `Choose ${bundle.choose} of ${options.length} · ${submitted.length} / ${bundle.choose} donated`}</p><ul>${rows}</ul><p>Reward · ${reward}</p><button type="button" data-bundle="${bundle.id}" aria-label="Donate available items to ${bundle.name}" ${options.some(([id, count]) => canSubmit(id, count)) ? "" : "disabled"}>Donate available</button></article>`;
          })
          .join("");
        const gateLabel = !open ? `Complete ${gate.name} first.` : "";
        const perkLabel = unlocked ? "Unlocked" : "Group unlock";
        return `<section class="bundle-group"><h3>${group.name}</h3><p>${perkLabel} · ${group.unlocks.map(unlockLabel).join(" · ")}</p>${gateLabel ? `<p>${gateLabel}</p>` : ""}<div class="bundle-cards">${cards}</div></section>`;
      })
      .join("");
  }

  board.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bundle]");
    const { phase, survival } = getState();
    if (
      !button ||
      button.disabled ||
      phase !== "tech" ||
      !canReachCell(getSurvivalCamp())
    )
      return;
    const { slots, stackSize } = packRules;
    const limit = syncPack(
      survival.packSlots,
      survival.stock,
      slots,
      stackSize,
    ).length;
    const receipt = bundleMilestones.donate(
      survival.bundleProgress,
      survival.stock,
      button.dataset.bundle,
      button.dataset.donation,
      (stock) =>
        syncPack(survival.packSlots, stock, slots, stackSize).length <= limit,
    );
    if (!receipt.ok) {
      status.textContent =
        receipt.reason === "capacity"
          ? "Make room for the reward, then try again. Nothing was donated."
          : "This donation is no longer available.";
      return;
    }
    Object.assign(survival.stock, receipt.stock);
    survival.bundleProgress = receipt.progress;
    status.textContent = receipt.unlocked
      ? "Group complete. Permanent unlock earned."
      : receipt.finished
        ? "Bundle complete. Reward added to your pack."
        : `Donated ${receipt.added.length} ${receipt.added.length === 1 ? "item type" : "item types"}.`;
    const selectedBundle = CSS.escape(button.dataset.bundle);
    refresh();
    const available = receipt.finished
      ? null
      : board.querySelector(
          `button[data-bundle="${selectedBundle}"][data-donation]:enabled`,
        );
    (available ?? $("bundleBoardSummary")).focus();
  });
  return { paint };
}
