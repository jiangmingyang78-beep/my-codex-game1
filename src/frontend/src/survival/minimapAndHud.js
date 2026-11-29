import { breadcrumb } from "../game/diagnostics/report.ts";
import { drawSurvivalMapMark } from "../game/ui/survivalLandmarkMap.ts";
import { encounterById } from "../systems/survival/encounterCatalog.ts";
import {
  CAMP_LANDMARK,
  landmarkBearing,
  landmarkId,
  landmarkKinds,
} from "../systems/survival/landmarks.ts";
import {
  getFertilizerDef,
  getPlantBySeed,
} from "../systems/survival/plantSystem.ts";
import {
  COAL_VEIN,
  WORLD_MAX,
  WORLD_MIN,
  survivalCellKey as cellKey,
} from "../systems/survival/survivalBiomes.ts";
import { HEIGHT, SIZE, WIDTH, clamp } from "./config.js";
import { itemIcon } from "./itemSprites.js";
import { makeCanvas } from "./terrainSprites.js";

const miniColors = [
  "#101e28",
  "#3d674f",
  "#7f835b",
  "#6a6257",
  "#3c7080",
  "#20435c",
  "#423943",
  "#69536e",
];

export function createMinimapAndHud(deps) {
  const {
    $,
    mini,
    camp,
    getWell,
    altars,
    gate,
    wateringCanId,
    basicStock,
    stockLabels,
    oreTypes,
    plans,
    technologies,
    itemValue,
    DAY_SECONDS,
    getState,
    setPhase,
    clearGameplayInput,
    cancelCraft,
    clearPointer,
    writeSave,
    sound,
    loadout,
    maxHealth,
    updateGearHud,
    renderAdventureQuests,
    adventureMini,
    paintNightForecast,
    worldCell,
    terrainTile,
    biomeAt,
    veinAt,
    ecologyBiome,
    habitatSummary,
    unlockProblem,
    availablePlanCost,
    costLabel,
    stockCanPay,
    quickItem,
    getFishingSpots,
  } = deps;

  const miniLayer = makeCanvas(WIDTH * 3, HEIGHT * 3);
  const miniLayerCtx = miniLayer.getContext("2d");
  const campMapMark = { ...camp, kind: "camp" };
  let miniOrigin = null;
  let selectedOre = "";
  let activeQuickSlot = 0;
  let chosenPlan = "floor";
  let survivalUI = "";
  let stockUI = "";
  let quickbarUI = "";

  function renderHud() {
    const { player, lit } = getState();
    const hearts = $("hearts");
    const max = maxHealth();
    const hp = Math.max(0, player.hp);
    hearts.setAttribute("aria-label", `${itemValue("health", hp)} / ${max}`);
    hearts.innerHTML = Array.from(
      { length: max },
      (_, i) =>
        `<span class="heart" style="--fill:${Math.round(clamp(hp - i, 0, 1) * 100)}%" aria-hidden="true">♥<span>♥</span></span>`,
    ).join("");
    updateGearHud();
    renderAdventureQuests();
    $("count").textContent = `${lit.size} / 3`;
    const children = Array.from($("seals").children);
    for (let i = 0; i < children.length; i++) {
      children[i].classList.toggle("on", lit.has(altars[i].sealId));
    }
  }

  function setMessage(message) {
    if ($("message").textContent !== message)
      $("message").textContent = message;
  }

  function show(eyebrow, title, text, button) {
    $("eyebrow").textContent = eyebrow;
    $("overlayTitle").textContent = title;
    $("survivalStart").hidden = true;
    $("overlayText").textContent = text;
    $("primary").textContent = button;
    $("overlay").hidden = false;
  }

  function resumeFromOverlay() {
    const { phase, keys } = getState();
    breadcrumb(`Survival view ${phase} → play`);
    setPhase("play");
    $("overlay").hidden = true;
    $("pause").disabled = false;
    $("pause").textContent = "Pause";
    keys.clear();
  }

  function togglePause() {
    const { phase } = getState();
    if (phase === "play") {
      breadcrumb("Survival view: play → paused");
      setPhase("paused");
      clearGameplayInput();
      $("pause").textContent = "Resume";
      show(
        "PAUSE",
        "Paused",
        "Take a break. Your camp will be here when you return.",
        "Resume Survival",
      );
    } else if (phase === "paused") {
      resumeFromOverlay();
    }
  }

  function finish(won) {
    const { mode, keys, defeated, elapsed } = getState();
    cancelCraft();
    clearPointer();
    const survivalRun = mode === "survival";
    setPhase(survivalRun || !won ? "lost" : "win");
    keys.clear();
    $("pause").disabled = true;
    if (survivalRun) {
      show(
        "SURVIVAL",
        "The Campfire Fades",
        "You fell in the woods. Your crops and buildings will still be there when you return to camp.",
        "Return to camp",
      );
      writeSave();
      return;
    }
    $("pause").textContent = "Pause";
    if (won) {
      loadout().quests.recovered = true;
      renderAdventureQuests();
    }
    show(
      won ? "DAWN" : "FALLEN",
      won ? "The Ember Returns" : "The Ember Goes Dark",
      won
        ? `Three altars are lit again. You're defeated ${defeated} Name enemy, time ${Math.floor(elapsed)} s.`
        : "Try to stretch the distance while guarding the strength or return to the camp to fill the living.",
      won ? "Play again" : "Start over",
    );
    sound(won ? "win" : "hurt");
  }

  function heldQuickItem() {
    const { survival } = getState();
    return quickItem(survival?.quickbar[activeQuickSlot]);
  }

  function heldTool() {
    const item = heldQuickItem();
    if (item?.id === wateringCanId) return "water";
    if (item?.key === "seed") return "seed";
    if (getPlantBySeed(item?.key)) return "plant";
    return getFertilizerDef(item?.key) ? "fertilize" : "hand";
  }

  function placementOptions(material) {
    return material
      ? Object.entries(plans).filter(
          ([, plan]) => plan.cost[material] || plan.alternative?.[material],
        )
      : [];
  }

  function heldMaterial() {
    const item = heldQuickItem();
    return item && placementOptions(item.key).length ? item.key : null;
  }

  function selectQuickSlot(index) {
    const { mode, phase, survival } = getState();
    if (
      mode !== "survival" ||
      phase !== "play" ||
      !survival ||
      index < 0 ||
      index >= survival.quickbar.length
    ) {
      return;
    }
    deps.cancelPointerAction();
    activeQuickSlot = index;
    survivalHud();
  }

  const quickItemStockKey = (entry) =>
    entry.id === wateringCanId ? "water" : entry.key;

  function quickItemCount(entry) {
    const { survival } = getState();
    return survival.stock[quickItemStockKey(entry)];
  }

  function quickSlotMarkup(selected, editing = false) {
    const { survival } = getState();
    return survival.quickbar
      .map((id, index) => {
        const entry = quickItem(id);
        const count = entry ? quickItemCount(entry) : null;
        const isHand = index === 0;
        const slotNumber = index + 1;
        const hasCount = count !== null;
        const name = isHand ? "Hand" : (entry?.name ?? "Space");
        const icon = isHand
          ? itemIcon("hand")
          : entry
            ? itemIcon(quickItemStockKey(entry))
            : '<span class="empty-slot" aria-hidden="true">·</span>';
        const label = `${slotNumber} · ${name}${!hasCount ? "" : ` ×${count}`}`;
        const emptyClass = count === 0 ? " is-empty-stock" : "";
        const editAttrs = editing
          ? isHand
            ? " disabled"
            : id
              ? ' draggable="true"'
              : ""
          : "";
        return `<button type="button" class="quick-slot${emptyClass}" data-quick-slot="${index}" aria-pressed="${index === selected}" aria-label="${label}" title="${label}"${editAttrs}><kbd aria-hidden="true">${slotNumber}</kbd>${icon}${!hasCount ? "" : `<span class="slot-count" aria-hidden="true">${count}</span>`}</button>`;
      })
      .join("");
  }

  function paintQuickbar() {
    const { survival } = getState();
    const counts = survival.quickbar.map((id) => {
      const entry = quickItem(id);
      return entry ? quickItemCount(entry) : null;
    });
    const signature = JSON.stringify([
      activeQuickSlot,
      survival.quickbar,
      counts,
    ]);
    if (signature !== quickbarUI) {
      const slots = $("quickSlots");
      const focused = document.activeElement;
      const focusedIndex =
        focused?.parentElement === slots
          ? focused.dataset.quickSlot
          : undefined;
      quickbarUI = signature;
      slots.innerHTML = quickSlotMarkup(activeQuickSlot);
      if (focusedIndex !== undefined) {
        slots
          .querySelector(`[data-quick-slot="${focusedIndex}"]`)
          ?.focus({ preventScroll: true });
      }
    }
    const material = heldMaterial();
    const options = placementOptions(material);
    const blueprint = $("blueprint");
    $("buildControls").hidden = !material;
    if (!material) {
      closeBlueprintMenu();
      return;
    }
    if (!options.some(([key]) => key === chosenPlan)) {
      chosenPlan = options[0][0];
    }
    if (blueprint.dataset.material !== material) {
      blueprint.dataset.material = material;
      blueprint.innerHTML = options
        .map(([key, plan]) => `<option value="${key}">${plan.name}</option>`)
        .join("");
    }
    blueprint.value = chosenPlan;
    const plan = plans[chosenPlan];
    const cost = availablePlanCost(plan, material);
    $("buildCost").textContent =
      unlockProblem(plan.tech, plan.metaUnlock) ||
      `${costLabel(cost)}${stockCanPay(cost) ? "" : "  ·  Not enough"}`;
    syncBlueprintMenu();
  }

  function closeBlueprintMenu() {
    $("blueprintList").hidden = true;
    $("blueprintBtn").setAttribute("aria-expanded", "false");
  }

  function syncBlueprintMenu() {
    const select = $("blueprint");
    const list = $("blueprintList");
    $("blueprintBtn").textContent =
      select.selectedOptions[0]?.textContent ?? "";
    list.innerHTML = Array.from(
      select.options,
      (option) =>
        `<li role="option" data-plan="${option.value}" aria-selected="${option.value === select.value}">${option.textContent}</li>`,
    ).join("");
  }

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
      activeQuickSlot,
      survival.quickbar,
      chosenPlan,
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
    $("localEcology").textContent = `${biome.name} · ${habitatSummary(biome)}`;
    $("openTech").innerHTML =
      `<kbd>T</kbd> Technology tree ${survival.research.length} / ${Object.keys(technologies).length}`;
    paintQuickbar();
  }

  function encounterMarks() {
    const { survival, seededWorld } = getState();
    return (seededWorld?.encounters ?? []).filter((site) =>
      survival.encounterProgress.discovered.includes(site.id),
    );
  }

  function landmarkRemovalDisabled(survival, id) {
    return (
      id === CAMP_LANDMARK || survival.encounterProgress.discovered.includes(id)
    );
  }

  function paintLandmarkControls() {
    const { survival } = getState();
    const select = $("landmarkTarget");
    select.replaceChildren(
      new Option("Campfire Camp", CAMP_LANDMARK),
      ...survival.landmarks.map(
        (mark) =>
          new Option(
            `${landmarkKinds[mark.kind].name} · ${mark.x}, ${mark.y}`,
            landmarkId(mark),
          ),
      ),
      ...encounterMarks().map(
        (site) =>
          new Option(
            `${encounterById.get(site.templateId).name} · ${site.x}, ${site.y}`,
            site.id,
          ),
      ),
    );
    select.value = survival.landmarkTarget;
    $("removeLandmark").disabled = landmarkRemovalDisabled(
      survival,
      survival.landmarkTarget,
    );
  }

  function drawLandmarks(left, top, position) {
    const { survival, player } = getState();
    const origin = { x: left, y: top };
    const playerDot = {
      x: (player.x / SIZE - left) * 3,
      y: (player.y / SIZE - top) * 3,
    };
    let target = campMapMark;
    for (const site of encounterMarks()) {
      const mark = {
        kind: "encounter",
        templateId: site.templateId,
        x: site.x,
        y: site.y,
      };
      if (site.id === survival.landmarkTarget) target = mark;
      else drawSurvivalMapMark(mini, mark, origin, playerDot, false);
    }
    for (const mark of survival.landmarks) {
      if (landmarkId(mark) === survival.landmarkTarget) target = mark;
      else drawSurvivalMapMark(mini, mark, origin, playerDot, false);
    }
    if (target !== campMapMark) {
      drawSurvivalMapMark(mini, campMapMark, origin, playerDot, false);
    }
    drawSurvivalMapMark(mini, target, origin, playerDot, true);
    const { distance, direction } = landmarkBearing(position, target);
    const label = distance ? `${direction} · ${distance} tiles` : "Arrival";
    const bearing = $("landmarkBearing");
    if (bearing.textContent !== label) bearing.textContent = label;
  }

  function updateMiniLayer(left, top) {
    const { mode, survival } = getState();
    const well = getWell();
    if (miniOrigin?.left === left && miniOrigin.top === top) return;
    const offsetX = miniOrigin ? miniOrigin.left - left : WIDTH;
    const offsetY = miniOrigin ? miniOrigin.top - top : HEIGHT;
    const overlap = Math.abs(offsetX) < WIDTH && Math.abs(offsetY) < HEIGHT;
    if (overlap) miniLayerCtx.drawImage(miniLayer, offsetX * 3, offsetY * 3);
    const skipStart = Math.max(0, offsetX);
    const skipEnd = overlap
      ? Math.min(WIDTH, miniOrigin.left + WIDTH - left)
      : 0;
    const sharedTop = miniOrigin ? miniOrigin.top : top;
    const sharedBottom = sharedTop + HEIGHT;
    for (let y = 0; y < HEIGHT; y++) {
      const ty = top + y;
      const pixelY = y * 3;
      const sharedRow = overlap && ty >= sharedTop && ty < sharedBottom;
      for (let x = 0; x < WIDTH; x++) {
        if (sharedRow && x === skipStart) {
          x = skipEnd;
          if (x >= WIDTH) break;
        }
        const tx = left + x;
        const pixelX = x * 3;
        const type = terrainTile(tx, ty);
        const biome = biomeAt(tx, ty);
        miniLayerCtx.fillStyle =
          type === 5
            ? miniColors[5]
            : type === COAL_VEIN
              ? "#423648"
              : (biome?.map ?? miniColors[type]);
        miniLayerCtx.fillRect(pixelX, pixelY, 3, 3);
        const ore =
          type === COAL_VEIN
            ? "coal"
            : type === 6
              ? veinAt(tx, ty, type, biome)
              : null;
        if (ore && selectedOre) {
          const match = ore === selectedOre;
          miniLayerCtx.fillStyle = match ? "#fff0a8" : "#625c60";
          miniLayerCtx.fillRect(pixelX, pixelY, 3, 3);
          miniLayerCtx.fillStyle = match ? "#493822" : "#575559";
          miniLayerCtx.fillRect(pixelX + 1, pixelY + 1, 1, 1);
        } else if (type === 6 || (biome && type === 0)) {
          miniLayerCtx.fillStyle = ore
            ? oreTypes[ore].color
            : type === 0
              ? "#263f35"
              : "#6b5954";
          miniLayerCtx.fillRect(pixelX + 1, pixelY + 1, 2, 2);
        }
        if (mode === "survival" && survival) {
          const id = cellKey(tx, ty);
          const kind = survival.builds[id];
          const marker =
            tx === camp.x && ty === camp.y
              ? "#f1b46d"
              : tx === well.x && ty === well.y
                ? "#78b0b7"
                : survival.plots[id]
                  ? "#c59f63"
                  : kind === "emberBrazier"
                    ? "#ffc268"
                    : kind === "miniBeacon"
                      ? "#ff714d"
                      : kind === "torch" || kind === "brazier"
                        ? "#e5a964"
                        : kind === "researchDesk"
                          ? "#a6e0c3"
                          : kind
                            ? "#a28261"
                            : null;
          if (marker) {
            miniLayerCtx.fillStyle = marker;
            miniLayerCtx.fillRect(pixelX, pixelY, 3, 3);
          }
        }
      }
    }
    miniOrigin = { left, top };
  }

  function drawMini() {
    const { mode, survival, player, lit } = getState();
    const { x: playerX, y: playerY } = worldCell(player);
    const left =
      mode === "survival"
        ? clamp(playerX - Math.floor(WIDTH / 2), WORLD_MIN, WORLD_MAX - WIDTH)
        : 0;
    const top =
      mode === "survival"
        ? clamp(playerY - Math.floor(HEIGHT / 2), WORLD_MIN, WORLD_MAX - HEIGHT)
        : 0;
    updateMiniLayer(left, top);
    mini.drawImage(miniLayer, 0, 0);
    if (mode === "survival" && survival) {
      $("mapCoordinates").textContent = `${playerX}, ${playerY}`;
      drawLandmarks(left, top, { x: playerX, y: playerY });
      mini.fillStyle = "#b2f1ff";
      for (const spot of getFishingSpots()) {
        mini.fillRect((spot.x - left) * 3, (spot.y - top) * 3, 3, 3);
      }
      paintNightForecast();
    } else {
      for (let i = 0; i < altars.length; i++) {
        const a = altars[i];
        mini.fillStyle = lit.has(a.sealId) ? a.color : "#d1a987";
        mini.fillRect(a.x * 3, a.y * 3, 4, 4);
      }
      mini.fillStyle = lit.size === 3 ? "#8bdfaa" : "#ac7dcd";
      mini.fillRect(gate.x * 3, gate.y * 3 - 2, 2, 7);
      adventureMini();
    }
    mini.fillStyle = "#fff2c2";
    mini.fillRect(
      Math.floor((player.x / SIZE - left) * 3) - 1,
      Math.floor((player.y / SIZE - top) * 3) - 1,
      4,
      4,
    );
  }

  function saveLandmarkTarget(id) {
    const { survival } = getState();
    survival.landmarkTarget = id;
    $("removeLandmark").disabled = landmarkRemovalDisabled(survival, id);
    drawMini();
    writeSave();
  }

  return {
    renderHud,
    setMessage,
    show,
    resumeFromOverlay,
    togglePause,
    finish,
    heldQuickItem,
    heldTool,
    placementOptions,
    heldMaterial,
    selectQuickSlot,
    quickItemCount,
    quickSlotMarkup,
    paintQuickbar,
    closeBlueprintMenu,
    syncBlueprintMenu,
    survivalHud,
    encounterMarks,
    paintLandmarkControls,
    drawLandmarks,
    updateMiniLayer,
    drawMini,
    saveLandmarkTarget,
    invalidateMiniLayer: () => {
      miniOrigin = null;
    },
    setSelectedOre: (ore) => {
      selectedOre = ore;
    },
    getActiveQuickSlot: () => activeQuickSlot,
    setActiveQuickSlot: (slot) => {
      activeQuickSlot = slot;
    },
    getChosenPlan: () => chosenPlan,
    setChosenPlan: (plan) => {
      chosenPlan = plan;
    },
    resetHudState: () => {
      activeQuickSlot = 0;
      chosenPlan = "floor";
      quickbarUI = "";
    },
    clearSurvivalUiCache: () => {
      survivalUI = "";
    },
  };
}
