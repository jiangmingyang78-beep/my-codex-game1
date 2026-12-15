import { gearEffect } from "../systems/myth/mythEquipment.ts";
import { packRules } from "../systems/survival/facilities.ts";
import { craftQuantity } from "../systems/survival/packStorage.ts";
import { createInventoryCraftUX, lookupAttr } from "./InventoryCraftUX.js";
import { planFishingExchange } from "./fishingExchange.js";
import { survivalInkMaxHp } from "./survivalInkHealth.js";

import { itemIcon } from "./itemSprites.js";
import { paintPackMarkup } from "./paintPackMarkup.js";
import { provisionAction, provisionProblem } from "./provisionEffects.js";
import { previewFoodSanity } from "./provisionSanityPreview.js";
import { saveRetryHelp } from "./saveWarning.js";

const yubuDryingBonus = Math.round(
  (gearEffect("yubu_sandals").dryingMultiplier - 1) * 100,
);

export function createCampPackUi(deps) {
  const {
    $,
    stockLabels,
    basicStock,
    provisions,
    recipes,
    wateringCanId,
    iceFishingLoot,
    contentId,
    getState,
    survivalHud,
    writeSave,
    quickSlotMarkup,
    quickItem,
    quickItemCount,
    costLabel,
    recipeProblem,
    getCraftJob,
    drawCraftPreview,
    clearCraftResult,
    enterCampDialog,
  } = deps;
  let organizer;
  function inventoryUX() {
    organizer ??= createInventoryCraftUX({ ...deps, repaint: paintPack });
    return organizer;
  }

  let packQuickSlot = 1;
  const previewCopper =
    import.meta.env.DEV &&
    new URLSearchParams(globalThis.location?.search).get("copperIcon") ===
      "study";

  function canEquipQuickItem(entry, bar, count) {
    return (
      !!entry &&
      (entry.id === wateringCanId ||
        bar.includes(entry.id) ||
        (count ?? quickItemCount(entry)) > 0)
    );
  }

  function paintPackQuickbar() {
    const { survival } = getState();
    $("packQuickSlots").innerHTML = quickSlotMarkup(packQuickSlot, true);
    $("packQuickLabel").textContent = `Slot ${packQuickSlot + 1}`;
    const options = ['<option value="">Space</option>'];
    const appendChoice = (id) => {
      const entry = quickItem(id);
      const count = entry ? quickItemCount(entry) : 0;
      if (canEquipQuickItem(entry, survival.quickbar, count)) {
        options.push(
          `<option value="${entry.id}">${entry.name} ×${count}</option>`,
        );
      }
    };
    appendChoice(wateringCanId);
    for (const key of Object.keys(stockLabels)) {
      appendChoice(contentId("stock", key));
    }
    const select = $("packQuickItem");
    select.innerHTML = options.join("");
    select.value = survival.quickbar[packQuickSlot] ?? "";
  }

  function editableQuickSlot(index) {
    const { phase, survival } = getState();
    return (
      phase === "pack" &&
      Number.isInteger(index) &&
      index > 0 &&
      index < survival.quickbar.length
    );
  }

  function assignQuickSlot(index, id) {
    const { survival } = getState();
    if (!editableQuickSlot(index)) return;
    const bar = survival.quickbar;
    const entry = quickItem(id);
    if (id && !canEquipQuickItem(entry, bar)) return;
    const previous = bar[index];
    const source = id ? bar.indexOf(id) : -1;
    if (source > 0) bar[source] = previous;
    bar[index] = id || null;
    packQuickSlot = index;
    const sourceSlot = source > 0 && source !== index ? source + 1 : 0;
    const displaced = sourceSlot && quickItem(previous);
    const status = $("packStatus");
    const assigned = entry ? `Slot ${index + 1} · ${entry.name}` : null;
    status.textContent = displaced
      ? `Swapped: ${assigned}; Slot ${source + 1} · ${displaced.name}.`
      : sourceSlot
        ? `Moved ${entry.name} to slot ${index + 1}. Slot ${sourceSlot} is empty.`
        : (assigned ?? `Cleared slot ${index + 1}.`);
    paintPackQuickbar();
    survivalHud();
    if (writeSave() === false) status.textContent += ` ${saveRetryHelp}`;
  }

  function paintPack() {
    const { survival, player } = getState();
    const { stock } = survival;
    const craftJob = getCraftJob();
    paintPackQuickbar();
    paintPackMarkup(
      $("packStock"),
      Object.entries(stockLabels)
        .filter(([id]) => Object.hasOwn(basicStock, id) || stock[id] > 0)
        .map(([id, name]) => {
          const drag =
            stock[id] > 0
              ? ` draggable="true" data-quick-item="${contentId("stock", id)}"`
              : "";
          const icon =
            previewCopper && id === "copper"
              ? `<img class="item-icon" alt="" width="12" height="12" src="${import.meta.env.BASE_URL}src/assets/survival/copper-pack-candidate.png">`
              : itemIcon(id);
          const label = `<span class="stock-label" ${lookupAttr(id)}${drag}>${icon}${name}</span><b class="count">${stock[id]}</b>`;
          const exchange = iceFishingLoot.exchanges[id];
          if (exchange) {
            const tradeLabel = `Exchange ${name} for ${costLabel(exchange)} at camp`;
            const { spaceNeeded } = planFishingExchange(survival, id, exchange);
            const accessible = spaceNeeded
              ? `${tradeLabel}. ${spaceNeeded}`
              : tradeLabel;
            return `<button type="button" class="stock-item${spaceNeeded ? " stock-trade-short" : ""}" data-exchange="${id}" title="${accessible}" aria-label="${accessible}">${label}${spaceNeeded ? `<small>${spaceNeeded}</small>` : ""}</button>`;
          }
          if (!provisions[id]) return `<div class="stock-item">${label}</div>`;
          const effect = provisions[id];
          const problem = provisionProblem(effect, survival, player, id);
          const ready = stock[id] > 0 && !craftJob && !problem;
          const verb = provisionAction(id, effect.health).label;
          const health =
            effect.health &&
            Math.min(effect.health, survivalInkMaxHp(survival) - player.hp);
          const sanity = Math.round(
            previewFoodSanity(survival.survivalCondition, id),
          );
          const value = [
            effect.warmth && `Cold resistance ${effect.warmth} s`,
            health > 0 && `Heal ${health} Health`,
            effect.hunger && `Restore ${effect.hunger} Fullness`,
            sanity > 0 && `Restore ${sanity} Sanity`,
          ]
            .filter(Boolean)
            .join(" · ");
          const title = stock[id] > 0 ? problem || value : `No ${name} left.`;
          const actionLabel = `${verb} ${name}${value ? `, ${value}` : ""}`;
          return `<button type="button" class="stock-item" data-use="${id}" title="${title}" aria-label="${actionLabel}" aria-disabled="${!ready}">${label}</button>`;
        })
        .join(""),
    );
    paintPackMarkup(
      $("recipeList"),
      Object.entries(recipes)
        .filter(([, recipe]) => !recipe.machineOnly)
        .map(([id, recipe]) => {
          const problem = recipeProblem(id);
          const fits = (batch) =>
            craftQuantity(
              stock,
              survival.packSlots,
              recipe,
              id,
              batch,
              packRules.slots,
              packRules.stackSize,
            ) > 0;
          const canCraft = !problem && !craftJob && fits(false);
          const canBatch =
            !problem && !craftJob && !recipe.unique && (canCraft || fits(true));
          const action =
            craftJob?.id === id
              ? "Crafting…"
              : problem ||
                (craftJob
                  ? "Wait for current craft"
                  : canCraft
                    ? "Craft"
                    : "Pack is full.");
          const detail =
            id === "yubu_sandals"
              ? `<small>While carried: +${yubuDryingBonus}% base drying rate. Reduces slowdown on mud.</small>`
              : "";
          return `<li data-recipe="${id}"><span class="gear-item" ${lookupAttr(id)}>${itemIcon(id)}<span><b>${stockLabels[id]} ×${recipe.count}</b><small>${costLabel(recipe.cost)}${recipe.camp ? "  ·  Campfire" : ""}</small>${detail}</span></span><button type="button" data-craft="${id}"${!canCraft ? " disabled" : ""}>${action}</button>${canBatch ? `<button type="button" class="craft-batch-button" aria-label="Craft batch: ${stockLabels[id]}" data-craft-batch>Craft batch</button>` : ""}${problem && !craftJob ? `<button class="recipe-inspect" type="button" aria-label="Preview ${stockLabels[id]} ingredients">Preview</button>` : ""}</li>`;
        })
        .join(""),
    );
    inventoryUX().paintSlots();
  }

  /** @param {string | null} storageId */
  function openPack(storageId = null) {
    const { mode, phase, activeQuickSlot } = getState();
    if (!enterCampDialog(mode, phase, "pack")) return;
    inventoryUX().reset(storageId);
    packQuickSlot = Math.max(1, activeQuickSlot);
    clearCraftResult();
    $("packStatus").textContent =
      "Choose Craft for one recipe or Craft batch for as many as will fit.";
    paintPack();
    drawCraftPreview();
    $("packDialog").showModal();
  }

  return {
    paintPackQuickbar,
    editableQuickSlot,
    assignQuickSlot,
    paintPack,
    openPack,
    showCraftSlots: (id) => inventoryUX().craftSlots(id),
    getPackQuickSlot: () => packQuickSlot,
    setPackQuickSlot: (index) => {
      packQuickSlot = index;
    },
  };
}
