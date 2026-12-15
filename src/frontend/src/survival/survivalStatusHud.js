import { survivalReadout } from "../core/survivalCouplingSystem.ts";
import { itemIcon } from "./itemSprites.js";
import { survivalPressureHud } from "./survivalPressure.js";

const lastPressure = new WeakMap();
function paintSurvivalPressure($, survival, day) {
  const node = $("survivalCondition");
  const data = survivalReadout(survival.survivalCondition, survival.stock);
  const previous = lastPressure.get(node);
  const { raid, peacefulNight } = survival;
  const tierChanged = previous?.tier !== data.tier;
  const forecastChanged =
    previous?.day !== day ||
    previous.raid !== raid.day ||
    previous.peaceful !== peacefulNight;
  const vitalsChanged =
    previous?.wetness !== data.wetness ||
    previous?.temperature !== data.temperature ||
    previous?.sanity !== data.sanity;
  const chargesChanged =
    previous?.warmCharge !== data.warmCharge ||
    previous?.coldCharge !== data.coldCharge;
  if (!(tierChanged || forecastChanged || vitalsChanged || chargesChanged))
    return;

  if (tierChanged) $("survivalMindLayer").dataset.sanityTier = data.tier;
  if (forecastChanged) {
    const pressure = survivalPressureHud(survival, day);
    $("survivalSeason").textContent = pressure.season;
    $("survivalForecast").textContent = pressure.text;
  }
  if (vitalsChanged) {
    $("survivalVitals").textContent =
      `Wetness ${data.wetness}% · Temperature ${data.temperature}% · Sanity ${data.sanity}%`;
  }
  if (chargesChanged) {
    $("thermalItems").textContent = [
      data.warmCharge !== null && `Warm Stone ${data.warmCharge}%`,
      data.coldCharge !== null && `Frost Crystal ${data.coldCharge}%`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  lastPressure.set(node, {
    ...data,
    day,
    raid: raid.day,
    peaceful: peacefulNight,
  });
}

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

  function isShown(stock, id) {
    return basicStock[id] > 0 || stock[id] > 0;
  }

  function stockRowsMatch(stock) {
    let index = 0;
    for (const id of stockIds) {
      if (!isShown(stock, id)) continue;
      if (shownStock[index] !== id) return false;
      index++;
    }
    return index === shownStock.length;
  }

  function syncStock(stock) {
    const list = $("stock");
    if (!stockRowsMatch(stock)) {
      const shown = stockIds.filter((id) => isShown(stock, id));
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
    const sameQuickbar =
      previous !== null && sameItems(previous.quickbar, quickbar);
    const sameResearch =
      previous !== null && sameItems(previous.research, research);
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
      sameQuickbar &&
      sameResearch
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
      quickbar: sameQuickbar ? previous.quickbar : quickbar.slice(),
      research: sameResearch ? previous.research : research.slice(),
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
