import { itemIcon } from "./itemSprites.js";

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
  let survivalUI = "";
  let stockUI = "";
  let ecologyUI;
  let technologyUI = -1;
  function survivalHud() {
    const { mode, survival, player } = getState();
    if (mode !== "survival" || !survival) return;
    const s = survival.stock;
    const day = Math.floor(survival.age / DAY_SECONDS) + 1;
    const hunger = Math.ceil(survival.hunger);
    const { x, y } = worldCell(player);
    const biome = ecologyBiome(x, y);
    const warm = Math.ceil(survival.temperature);
    const shiver = survival.cozyMode && survival.shivering;
    const signature = JSON.stringify([
      day,
      hunger,
      warm,
      shiver,
      survival.cozyMode,
      s,
      ui.activeQuickSlot,
      survival.quickbar,
      ui.chosenPlan,
      biome.name,
      survival.research,
    ]);
    if (survivalUI === signature) return;
    survivalUI = signature;
    $("survivalDay").textContent = `No. No ${day} days`;
    $("hunger").value = hunger;
    $("hungerValue").textContent = `${hunger}%`;
    $("gameMode").textContent = survival.cozyMode ? "Cozy Hearth" : "Survival";
    $("temperatureLine").hidden = !survival.cozyMode;
    $("temperature").value = warm;
    $("temperatureValue").textContent = `${warm}%`;
    $("shiverStatus").hidden = !shiver;
    const stockSignature = JSON.stringify(s);
    if (stockUI !== stockSignature) {
      stockUI = stockSignature;
      $("stock").innerHTML = Object.entries(stockLabels)
        .filter(([id]) => basicStock[id] > 0 || s[id] > 0)
        .map(
          ([id, name]) =>
            `<div class="stock-item"><span class="stock-label">${itemIcon(id)}${name}</span><b>${s[id]}</b></div>`,
        )
        .join("");
    }
    if (ecologyUI !== biome) {
      $("localEcology").textContent =
        `${biome.name} · ${habitatSummary(biome)}`;
      ecologyUI = biome;
    }
    const learned = survival.research.length;
    if (technologyUI !== learned) {
      $("openTech").innerHTML =
        `<kbd>T</kbd> Technology tree ${learned} / ${Object.keys(technologies).length}`;
      technologyUI = learned;
    }
    paintQuickbar();
  }
  function clearSurvivalUiCache() {
    survivalUI = "";
    ecologyUI = undefined;
    technologyUI = -1;
  }
  return { survivalHud, clearSurvivalUiCache };
}
