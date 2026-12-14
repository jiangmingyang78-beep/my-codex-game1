import { createCampCrafting } from "./campCrafting.js";
import { createCampPackUi } from "./campPackUi.js";
import { createCampTechPanel, hearthFixtures } from "./campTechPanel.js";

export { hearthFixtures };

export function createCampTechAndCraft(deps) {
  const { stockLabels, getState, setPhase, clearGameplayInput } = deps;

  function stockCanPay(cost) {
    const { survival } = getState();
    if (cost == null)
      throw new TypeError("Cannot convert undefined or null to object");
    for (const id in cost) {
      if (Object.hasOwn(cost, id) && !(survival.stock[id] >= cost[id]))
        return false;
    }
    return true;
  }

  function stockPay(cost) {
    const { survival } = getState();
    for (const [id, n] of Object.entries(cost)) {
      survival.stock[id] -= n;
    }
  }

  function availablePlanCost(plan, material = null) {
    const primary = !material || plan.cost[material] ? plan.cost : null;
    const alternate =
      !material || plan.alternative?.[material] ? plan.alternative : null;
    return alternate && (!primary || stockCanPay(alternate))
      ? alternate
      : primary;
  }

  function costLabel(cost) {
    let label = "";
    let separator = "";
    for (const [id, amount] of Object.entries(cost)) {
      label += `${separator}${stockLabels[id]} ×${amount}`;
      separator = " · ";
    }
    return label;
  }

  let crafting;
  let packUi;
  const enterCampDialog = (mode, currentPhase, nextPhase) => {
    if (
      mode !== "survival" ||
      currentPhase !== "play" ||
      crafting.getCraftJob()
    ) {
      return false;
    }
    setPhase(nextPhase);
    clearGameplayInput();
    return true;
  };

  const techPanel = createCampTechPanel({
    ...deps,
    stockCanPay,
    stockPay,
    costLabel,
    enterCampDialog,
  });

  crafting = createCampCrafting({
    ...deps,
    stockCanPay,
    stockPay,
    unlockProblem: techPanel.unlockProblem,
    campProjectDone: techPanel.campProjectDone,
    paintPack: () => packUi.paintPack(),
    showCraftSlots: (id) => packUi.showCraftSlots(id),
  });
  const { clearCraftResult, ...craftingApi } = crafting;

  packUi = createCampPackUi({
    ...deps,
    costLabel,
    recipeProblem: crafting.recipeProblem,
    getCraftJob: crafting.getCraftJob,
    drawCraftPreview: crafting.drawCraftPreview,
    clearCraftResult,
    enterCampDialog,
  });

  return {
    stockCanPay,
    stockPay,
    availablePlanCost,
    costLabel,
    ...techPanel,
    ...craftingApi,
    ...packUi,
  };
}
