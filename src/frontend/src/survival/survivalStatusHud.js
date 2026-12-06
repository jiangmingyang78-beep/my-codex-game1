import { itemIcon } from "./itemSprites.js";
import { paintSurvivalPressure } from "./survivalPressureView.js";

function sameItems(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function createSurvivalStatusHud(deps, ui, paintQuickbar) {
  const {
    $,
    basicStock,
    stockLabels,
    technologies,
    DAY_SECONDS,
    getState,
    worldCell,
    ecologyBiome,
    habitatSummary,
  } = deps;
  let stockIds;
  let previous = null;
  let stockCounts = null;
  let shownStock = [];
  let ecologyUI;
  let technologyUI = -1;

  function changedStock(stock) {
    if (stockCounts === null) return true;
    for (const id of stockIds) {
      if (stock[id] !== stockCounts[id]) return true;
    }
    return false;
  }

  function syncStock(stock) {
    const list = $("stock");
    const shown = stockIds.filter((id) => basicStock[id] > 0 || stock[id] > 0);
    if (!sameItems(shownStock, shown)) {
      list.innerHTML = shown
        .map(
          (id) =>
            `<div class="stock-item" data-lookup-item="${id}"><span class="stock-label">${itemIcon(id)}${stockLabels[id]}</span><b>${stock[id]}</b></div>`,
        )
        .join("");
      shownStock = shown;
    } else {
      for (let i = 0; i < shownStock.length; i++) {
        const id = shownStock[i];
        if (stock[id] !== stockCounts?.[id])
          list.children[i].lastElementChild.textContent = String(stock[id]);
      }
    }
    stockCounts ??= {};
    for (const id of stockIds) stockCounts[id] = stock[id];
  }

  function survivalHud() {
    const { mode, survival, player } = getState();
    if (mode !== "survival" || !survival) return;
    stockIds ??= Object.keys(stockLabels);
    const { stock, cozyMode, quickbar, research } = survival;
    const day = Math.floor(survival.age / DAY_SECONDS) + 1;
    if (survival.survivalCondition) paintSurvivalPressure($, survival, day);
    const hunger = Math.ceil(survival.hunger);
    const { x, y } = worldCell(player);
    const biome = ecologyBiome(x, y);
    const warm = Math.ceil(survival.temperature);
    const shiver = cozyMode && survival.shivering;
    const { activeQuickSlot, chosenPlan } = ui;
    const stockChanged = changedStock(stock);
    if (
      !stockChanged &&
      previous !== null &&
      previous.day === day &&
      previous.hunger === hunger &&
      previous.warm === warm &&
      previous.shiver === shiver &&
      previous.cozyMode === cozyMode &&
      previous.activeQuickSlot === activeQuickSlot &&
      previous.chosenPlan === chosenPlan &&
      previous.biomeName === biome.name &&
      sameItems(previous.quickbar, quickbar) &&
      sameItems(previous.research, research)
    )
      return;

    if (previous?.day !== day) $("survivalDay").textContent = `Day ${day}`;
    if (previous?.hunger !== hunger) {
      $("hunger").value = hunger;
      $("hungerValue").textContent = `${hunger}%`;
    }
    if (previous?.cozyMode !== cozyMode) {
      $("gameMode").textContent = cozyMode ? "Cozy Hearth" : "Survival";
      $("temperatureLine").hidden = !cozyMode;
    }
    if (previous?.warm !== warm) {
      $("temperature").value = warm;
      $("temperatureValue").textContent = `${warm}%`;
    }
    if (previous?.shiver !== shiver) $("shiverStatus").hidden = !shiver;
    previous = {
      day,
      hunger,
      warm,
      shiver,
      cozyMode,
      activeQuickSlot,
      chosenPlan,
      biomeName: biome.name,
      quickbar: quickbar.slice(),
      research: research.slice(),
    };
    if (stockChanged) syncStock(stock);
    if (ecologyUI !== biome) {
      $("localEcology").textContent =
        `${biome.name} · ${habitatSummary(biome)}`;
      ecologyUI = biome;
    }
    const learned = research.length;
    if (technologyUI !== learned) {
      $("openTech").innerHTML =
        `<kbd>T</kbd> Camp · Technology tree ${learned} / ${Object.keys(technologies).length}`;
      technologyUI = learned;
    }
    paintQuickbar();
  }
  function clearSurvivalUiCache() {
    previous = null;
    ecologyUI = undefined;
    technologyUI = -1;
  }
  return { survivalHud, clearSurvivalUiCache };
}
