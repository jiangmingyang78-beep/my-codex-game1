import { saveRetryHelp } from "./saveWarning.js";

export function createFishingExchange(deps) {
  const { $, getState, writeSave } = deps;
  function exchangeFishingFind(id) {
    const { phase, survival, craftJob } = getState();
    const reward = deps.iceFishingLoot.exchanges[id];
    if (phase !== "pack" || craftJob || !reward || survival.stock[id] <= 0)
      return;
    if (!deps.canReachCell(deps.getSurvivalCamp())) {
      $("packStatus").textContent =
        "Move closer to the campfire to exchange this find.";
      return;
    }
    survival.stock[id]--;
    for (const [item, count] of Object.entries(reward)) {
      survival.stock[item] += count;
    }
    $("packStatus").textContent =
      `Exchanged ${deps.stockLabels[id]} for ${deps.costLabel(reward)}.`;
    deps.sound("seal");
    deps.survivalHud();
    if (writeSave() === false)
      $("packStatus").textContent += ` ${saveRetryHelp}`;
    deps.paintPack();
    (
      $("packStock").querySelector(`[data-exchange="${id}"]`) ?? $("closePack")
    ).focus();
  }
  return exchangeFishingFind;
}
