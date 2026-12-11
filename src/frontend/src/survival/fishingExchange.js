import { saveRetryHelp } from "./saveWarning.js";
import { tradeSlotShortfall } from "./tradeCapacity.js";

export function planFishingExchange(survival, id, reward) {
  const { stock } = survival;
  const after = { ...stock, [id]: stock[id] - 1 };
  for (const [item, count] of Object.entries(reward)) after[item] += count;
  const missing = tradeSlotShortfall(survival, after);
  return {
    after,
    spaceNeeded:
      missing > 0
        ? `Trade needs ${missing} more pack ${missing === 1 ? "slot" : "slots"}.`
        : "",
  };
}

export function createFishingExchange(deps) {
  const { $, getState, writeSave } = deps;
  return function exchangeFishingFind(id) {
    const { phase, survival, craftJob } = getState();
    const reward = deps.iceFishingLoot.exchanges[id];
    if (phase !== "pack" || craftJob || !reward || survival.stock[id] <= 0)
      return;
    if (!deps.canReachCell(deps.getSurvivalCamp())) {
      $("packStatus").textContent =
        "Move closer to the campfire to exchange this find.";
      return;
    }
    const { after, spaceNeeded } = planFishingExchange(survival, id, reward);
    if (spaceNeeded) {
      $("packStatus").textContent = spaceNeeded;
      return;
    }
    Object.assign(survival.stock, after);
    $("packStatus").textContent =
      `Exchanged ${deps.stockLabels[id]} for ${deps.costLabel(reward)}.`;
    deps.sound("seal");
    deps.survivalHud();
    if (writeSave() === false)
      $("packStatus").textContent += ` ${saveRetryHelp}`;
    deps.paintPack();
    (
      $("packStock").querySelector(`[data-exchange="${id}"]`) ??
      $("packStock").querySelector("[data-exchange]") ??
      $("closePack")
    ).focus();
  };
}
