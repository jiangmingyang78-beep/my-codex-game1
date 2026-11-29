import { getUnlockDef } from "../shared/metaUnlocks.js";
import {
  campProjectAtHearth,
  campProjectComplete,
  campProjectContribution,
  campProjects,
  campTier,
  donateCampMaterials,
  fireDrainRate,
  hearth,
  hearthRadiusPx,
  missingCampProjects,
} from "../systems/survival/campProjects.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { INTERACT_REACH, MAX_HP, SIZE, distance, point } from "./config.js";
import { itemArt, itemIcon } from "./itemSprites.js";
import { tilePoint } from "./worldMap.js";

export const hearthFixtures = ["windHearth", "kiln", "dryingRack", "stoker"];
export const craftDuration = 0.9;
export const craftFrames = [
  [-7, 7, 0],
  [-4, 4, 0],
  [-1, 1, 1],
  [0, 0, 2],
  [0, 0, 3],
];

const projectOffsets = {
  kiln: -15,
  dryingRack: 20,
  stoker: -7,
  feedingTrough: 6,
};
const techArrow = '<div class="tech-arrow" aria-hidden="true">↓</div>';

export function createCampTechAndCraft(deps) {
  const {
    $,
    camp,
    getWell,
    getSurvivalCamp,
    stockLabels,
    basicStock,
    provisions,
    recipes,
    technologies,
    technologyBranches,
    wateringCanId,
    iceFishingLoot,
    tuning,
    contentId,
    getState,
    setPhase,
    clearGameplayInput,
    canReachCell,
    drawBuildBounce,
    survivalViews,
    invalidateHeatSources,
    setMessage,
    say,
    survivalHud,
    writeSave,
    quickSlotMarkup,
    quickItem,
    quickItemCount,
    startAction,
    sound,
    sparks,
  } = deps;

  const craftContext = $("craftCanvas").getContext("2d");
  let packQuickSlot = 1;
  let craftJob = null;
  let craftResult = null;

  function stockCanPay(cost) {
    const { survival } = getState();
    return Object.entries(cost).every(([id, n]) => survival.stock[id] >= n);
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
    return Object.entries(cost)
      .map(([id, n]) => `${stockLabels[id]} ×${n}`)
      .join(" · ");
  }

  function unlockProblem(techKey, metaUnlockId) {
    const { survival, crossModeUnlocks } = getState();
    if (metaUnlockId && !crossModeUnlocks.has(metaUnlockId)) {
      return (
        getUnlockDef(metaUnlockId)?.hint ?? "Need to unlock the cross-module"
      );
    }
    if (
      techKey &&
      !survival.research.includes(technologies[techKey].contentId)
    ) {
      return `Research required: ${technologies[techKey].name}`;
    }
    return "";
  }

  function nearResearchDesk() {
    const { survival, player } = getState();
    return Object.entries(survival.builds).some(
      ([id, kind]) =>
        kind === "researchDesk" &&
        distance(player, tilePoint(id)) <= INTERACT_REACH,
    );
  }

  function techProblem(tech, nearDesk) {
    const { survival } = getState();
    if (survival.research.includes(tech.contentId)) return "Researched";
    return (
      unlockProblem(tech.requires) ||
      (!nearDesk
        ? "Move closer to the research table"
        : !stockCanPay(tech.cost)
          ? "Insufficient material"
          : "")
    );
  }

  function campProjectDone(id) {
    const { survival } = getState();
    return campProjectComplete(survival.campProjects, id);
  }

  function campProjectPoint(id) {
    if (id === "wellhead") {
      const well = getWell();
      return point(well.x, well.y);
    }
    if (id === "watchPyre") {
      return point(
        camp.x + hearth.beaconOffsetTiles[0],
        camp.y + hearth.beaconOffsetTiles[1],
      );
    }
    const at = point(camp.x, camp.y);
    if (id === "berryFeeder") return { x: at.x + 16, y: at.y + 13 };
    at.x += projectOffsets[id] ?? 0;
    return at;
  }

  function drawCampProject(id, paint) {
    drawBuildBounce(`project:${id}`, campProjectPoint(id), paint);
  }

  function paintCampProjects(nearDesk = nearResearchDesk()) {
    const { survival, weatherMods, dailyClock, dayTime } = getState();
    const progress = survival.campProjects;
    const atFire = canReachCell(getSurvivalCamp());
    const lit = survival.fuel > 0;
    const hasWindHearth = campProjectDone("windHearth");
    const drain = fireDrainRate(
      weatherMods.fireDrainMult,
      hasWindHearth,
      tuning.fuelConsumptionMultiplier,
    );
    const radius = hearthRadiusPx(
      lit,
      hasWindHearth,
      weatherMods.lightRadiusMult,
    );
    $("campProjectSummary").textContent =
      `Camp facility T${campTier(progress)}`;
    const auras = [];
    if (hasWindHearth) {
      auras.push(
        `Wind guard off ${Math.round((1 - hearth.windPenaltyFraction) * 100)}% extra wind consumption`,
      );
    }
    if (campProjectDone("watchPyre")) {
      auras.push(
        lit
          ? `The post is lit ${(hearth.beaconRadiusTiles * weatherMods.lightRadiusMult).toFixed(1)} G, block it ${hearth.guardHalfAngleDeg * 2}°`
          : "The post is on fire",
      );
    }
    if (campProjectDone("stakes")) {
      auras.push(
        `The no-seat belt ${hearth.stakeInnerTiles}–${hearth.stakeOuterTiles} G, move speed x${hearth.stakeSpeedMult}`,
      );
    }
    if (campProjectDone("stoker")) {
      auras.push(
        `The heart of the oven${winterPhase(dailyClock, dayTime) === "night" ? "Watch out" : "Stay the night"}, Fuel jer${hearth.autoFeedThreshold} to add firewood`,
      );
    }
    $("hearthControls").innerHTML =
      `<p>- The fire-dam fuel ${Math.ceil(survival.fuel)} / ${hearth.capacity}  ·  Fire consumption ${drain.toFixed(2)} / Second · Main light circle ${(radius / SIZE).toFixed(1)} tiles</p>${auras.length ? `<p>${auras.join(" · ")}</p>` : ""}${Object.entries(
        hearth.fuelValues,
      )
        .map(
          ([item, value]) =>
            `<button data-fuel="${item}" ${!atFire || survival.stock[item] < 1 || survival.fuel >= hearth.capacity ? "disabled" : ""}> Input${stockLabels[item]} (+${value})</button>`,
        )
        .join("")}`;
    $("campProjectList").innerHTML = Object.entries(campProjects)
      .map(([id, project]) => {
        const done = campProjectDone(id);
        const atHearth = campProjectAtHearth(id);
        const nearby = atHearth ? atFire : nearDesk;
        const missing = missingCampProjects(progress, id);
        const canDonate =
          nearby &&
          !done &&
          Object.keys(campProjectContribution(progress, id, survival.stock))
            .length > 0;
        const label = done
          ? id === "watchPyre" && !lit
            ? "- It's already been built. - I'll light it"
            : "Completed"
          : missing.length
            ? `Prerequisite  ·  ${missing.map((key) => campProjects[key].name).join(", ")}`
            : !nearby
              ? atHearth
                ? "Move closer to the campfire"
                : "Move closer to the research table"
              : canDonate
                ? "Contribute available materials"
                : "Required materials missing";
        const materials = Object.entries(project.cost)
          .map(([item, needed]) => {
            const count = progress[id]?.[item] ?? 0;
            return `<li data-complete="${count === needed}"><span>${stockLabels[item]}</span><span>${count} / ${needed}</span><progress max="${needed}" value="${count}" aria-label="${stockLabels[item]}Progress in delivery"></progress></li>`;
          })
          .join("");
        return `<article class="tech-node" data-learned="${done}" data-project="${id}" tabindex="-1"><h4>${project.tier ? `T${project.tier} · ` : ""}${project.name}</h4><p>${project.detail}</p><ul class="camp-materials">${materials}</ul><button type="button" data-donate="${id}"${canDonate ? "" : " disabled"}>${label}</button></article>`;
      })
      .join("");
  }

  function saveAndRefreshTech() {
    survivalHud();
    writeSave();
    paintTechTree();
  }

  function contributeCampProject(id) {
    const { phase, survival } = getState();
    if (
      phase !== "tech" ||
      !Object.hasOwn(campProjects, id) ||
      !(campProjectAtHearth(id)
        ? canReachCell(getSurvivalCamp())
        : nearResearchDesk())
    ) {
      return;
    }
    if (
      !donateCampMaterials(survival.campProjects, id, survival.stock, (key) => {
        survivalViews.buildCompleted(`project:${key}`, campProjectPoint(key));
      })
    ) {
      return;
    }
    invalidateHeatSources();
    const done = campProjectDone(id);
    const name = campProjects[id].name;
    const message = done
      ? `Completed ${name}. ${campProjects[id].detail}`
      : `Contributed materials to ${name}.`;
    $("techStatus").textContent = message;
    if (done) setMessage(message);
    else say(message, "stone");
    saveAndRefreshTech();
    $("campProjectList")
      .querySelector(`[data-project="${id}"]`)
      .focus({ preventScroll: true });
  }

  function paintTechTree() {
    const { survival } = getState();
    const nearDesk = nearResearchDesk();
    const node = (key) => {
      const tech = technologies[key];
      const problem = techProblem(tech, nearDesk);
      const learned = survival.research.includes(tech.contentId);
      return `<article class="tech-node" data-learned="${learned}"><h4>${tech.name}</h4><p>${tech.detail}</p><small>${tech.requires ? `Prerequisite  ·  ${technologies[tech.requires].name}<br>` : ""}${costLabel(tech.cost)}</small><button type="button" data-research="${key}"${problem ? " disabled" : ""}>${problem || "Research"}</button></article>`;
    };
    const branches = technologyBranches
      .map(
        (branch) =>
          `<section class="tech-branch" style="--branch:${branch.color}"><h3>${branch.name}</h3>${branch.nodes.map(node).join(techArrow)}</section>`,
      )
      .join("");
    $("techTree").innerHTML =
      `${node("workshop")}${techArrow}<div class="tech-branches">${branches}</div>`;
    paintCampProjects(nearDesk);
  }

  function enterCampDialog(mode, currentPhase, nextPhase) {
    if (mode !== "survival" || currentPhase !== "play" || craftJob)
      return false;
    setPhase(nextPhase);
    clearGameplayInput();
    return true;
  }

  function openTechTree() {
    const { mode, phase } = getState();
    if (!enterCampDialog(mode, phase, "tech")) return;
    $("techStatus").textContent =
      "The fire is close to the camp, which can feed firewood, build camp installations, research technology close to the research stations and repair old facilities. —.";
    paintTechTree();
    $("techDialog").showModal();
  }

  function closeTechTree() {
    const { phase } = getState();
    const dialog = $("techDialog");
    if (dialog.open) dialog.close();
    if (phase === "tech") {
      setPhase("play");
      $("openTech").focus();
    }
  }

  function researchTechnology(key) {
    const { mode, phase, survival } = getState();
    const tech = technologies[key];
    if (
      mode !== "survival" ||
      phase !== "tech" ||
      !Object.hasOwn(technologies, key)
    ) {
      return false;
    }
    const problem = techProblem(tech, nearResearchDesk());
    if (problem) {
      $("techStatus").textContent = problem;
      return false;
    }
    stockPay(tech.cost);
    survival.research.push(tech.contentId);
    const message = `Researched ${tech.name}. ${tech.detail}`;
    $("techStatus").textContent = message;
    say(message, "seal");
    saveAndRefreshTech();
    return true;
  }

  function recipeProblem(id) {
    const { survival } = getState();
    const recipe = recipes[id];
    const locked = unlockProblem(recipe.tech, recipe.metaUnlock);
    if (locked) return locked;
    if (recipe.project && !campProjectDone(recipe.project)) {
      return `Yes${campProjects[recipe.project].name}`;
    }
    if (recipe.camp && survival.fuel <= 0) {
      return "Go to camp and press T for firewood";
    }
    if (recipe.unique && survival.stock[id] > 0) return "Equipped";
    if (recipe.camp && !canReachCell(getSurvivalCamp())) {
      return "Move closer to the campfire";
    }
    if (!stockCanPay(recipe.cost)) return "Insufficient material";
    return "";
  }

  function paintPackQuickbar() {
    const { survival } = getState();
    $("packQuickSlots").innerHTML = quickSlotMarkup(packQuickSlot, true);
    $("packQuickLabel").textContent = `No. No ${packQuickSlot + 1} tiles`;
    const options = ['<option value="">Space</option>'];
    const appendChoice = (id) => {
      const entry = quickItem(id);
      const count = quickItemCount(entry);
      if (
        entry.id === wateringCanId ||
        count > 0 ||
        survival.quickbar.includes(entry.id)
      ) {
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
    if (
      id &&
      (!entry ||
        (id !== wateringCanId &&
          !bar.includes(id) &&
          quickItemCount(entry) <= 0))
    ) {
      return;
    }
    const previous = bar[index];
    const source = id ? bar.indexOf(id) : -1;
    if (source > 0) bar[source] = previous;
    bar[index] = id || null;
    packQuickSlot = index;
    $("packStatus").textContent = entry
      ? `No. No ${index + 1} tiles  ·  ${entry.name}`
      : `Cleared ${index + 1} tiles.`;
    paintPackQuickbar();
    survivalHud();
    writeSave();
  }

  function paintPack() {
    const { survival, player } = getState();
    const { stock, hunger } = survival;
    paintPackQuickbar();
    $("packStock").innerHTML = Object.entries(stockLabels)
      .filter(([id]) => Object.hasOwn(basicStock, id) || stock[id] > 0)
      .map(([id, name]) => {
        const drag =
          stock[id] > 0
            ? ` draggable="true" data-quick-item="${contentId("stock", id)}"`
            : "";
        const label = `<span class="stock-label"${drag}>${itemIcon(id)}${name}</span><b class="count">${stock[id]}</b>`;
        const exchange = iceFishingLoot.exchanges[id];
        if (exchange) {
          const tradeLabel = `Exchange ${name} for ${costLabel(exchange)} at camp`;
          return `<button type="button" class="stock-item" data-exchange="${id}" title="${tradeLabel}" aria-label="${tradeLabel}">${label}</button>`;
        }
        if (!provisions[id]) return `<div class="stock-item">${label}</div>`;
        const effect = provisions[id];
        const ready =
          stock[id] > 0 &&
          !craftJob &&
          ((effect.health && player.hp < MAX_HP) ||
            (effect.hunger && hunger < 100) ||
            effect.warmth);
        const verb = effect.health ? "Use" : "Eat";
        const value = [
          effect.warmth && `Cold resistance ${effect.warmth} s`,
          effect.health && `Heal ${effect.health} Health`,
          effect.hunger && `Restore ${effect.hunger} Fullness`,
        ]
          .filter(Boolean)
          .join(" · ");
        return `<button type="button" class="stock-item" data-use="${id}" title="${value}" aria-label="${verb}${name}，${value}" aria-disabled="${!ready}">${label}</button>`;
      })
      .join("");
    $("recipeList").innerHTML = Object.entries(recipes)
      .map(([id, recipe]) => {
        const problem = recipeProblem(id);
        return `<li><span class="gear-item">${itemIcon(id)}<span><b>${stockLabels[id]} ×${recipe.count}</b><small>${costLabel(recipe.cost)}${recipe.camp ? "  ·  Campfire" : ""}</small></span></span><button type="button" data-craft="${id}"${craftJob || problem ? " disabled" : ""}>${problem || "Craft"}</button></li>`;
      })
      .join("");
  }

  function drawCraftPreview(id, index) {
    const painter = craftContext;
    painter.clearRect(0, 0, 48, 28);
    painter.fillStyle = "#27363e";
    painter.fillRect(4, 21, 40, 3);
    painter.fillStyle = "#6a5241";
    painter.fillRect(8, 19, 32, 3);
    if (!id) {
      painter.fillStyle = "#88725c";
      painter.fillRect(17, 11, 14, 2);
      painter.fillRect(23, 8, 2, 8);
      return;
    }
    if (index >= craftFrames.length) {
      painter.drawImage(itemArt[id].image, 18, 5);
      painter.fillStyle = "#f4cb84";
      painter.fillRect(13, 10, 2, 1);
      painter.fillRect(33, 8, 1, 2);
      return;
    }
    const [left, right, burst] = craftFrames[index];
    const recipe = recipes[id];
    const [[first, count], [second] = []] = Object.entries(recipe.cost);
    painter.drawImage(
      itemArt[first].image,
      (second || count > 1 ? 16 : 18) + left,
      8 - (burst % 2),
    );
    if (second || count > 1) {
      painter.drawImage(
        itemArt[second ?? first].image,
        21 + right,
        7 + (burst % 2),
      );
    }
    if (recipe.camp) {
      painter.fillStyle = "#52646a";
      painter.fillRect(15, 17, 17, 2);
      painter.fillRect(31, 15, 6, 1);
      painter.fillStyle = "#de8c58";
      painter.fillRect(21, 20, 7, 2);
      painter.fillStyle = "#f8ca82";
      painter.fillRect(24 - (index % 2), 19, 3, 2);
    } else {
      painter.fillStyle = "#9f7955";
      painter.fillRect(22 + left, 5 - burst, 7, 2);
      painter.fillStyle = "#d5c1a3";
      painter.fillRect(28 + left, 3 - burst, 3, 5);
    }
    if (burst) {
      painter.fillStyle = burst === 2 ? "#ffe3a5" : "#b8926b";
      painter.fillRect(14 - burst, 14 - burst * 2, 2, 1);
      painter.fillRect(31 + burst, 12 - burst, 2, 1);
      painter.fillRect(24, 14 - burst * 3, 1, 2);
    }
    painter.fillStyle = "#daac68";
    painter.fillRect(
      8,
      25,
      Math.round((32 * (index + 1)) / craftFrames.length),
      1,
    );
  }

  function openPack() {
    const { mode, phase, activeQuickSlot } = getState();
    if (!enterCampDialog(mode, phase, "pack")) return;
    packQuickSlot = Math.max(1, activeQuickSlot);
    craftResult = null;
    $("packStatus").textContent =
      "Select the formula to be used, or click on the object.";
    paintPack();
    drawCraftPreview();
    $("packDialog").showModal();
  }

  const survivalCampPoint = () => {
    const survivalCamp = getSurvivalCamp();
    return point(survivalCamp.x, survivalCamp.y);
  };

  function beginCraft(id) {
    const { mode, phase, player } = getState();
    const recipe = recipes[id];
    if (
      mode !== "survival" ||
      !recipe ||
      craftJob ||
      (phase !== "play" && phase !== "pack") ||
      recipeProblem(id)
    ) {
      return false;
    }
    craftJob = { id, elapsed: 0, frame: -1 };
    craftResult = null;
    const message = `Crafting${stockLabels[id]}…`;
    if (phase === "pack") {
      $("packStatus").textContent = message;
      paintPack();
      $("closePack").focus();
      drawCraftPreview(id, 0);
    } else {
      const at = survivalCampPoint();
      const dx = at.x - player.x;
      const dy = at.y - player.y;
      const d = Math.hypot(dx, dy);
      startAction(
        "craft",
        craftDuration,
        d ? dx / d : player.dx,
        d ? dy / d : player.dy,
        recipe.camp ? "pan" : "hammer",
      );
      setMessage(message);
    }
    sound("cue");
    return true;
  }

  function cancelCraft() {
    const { player } = getState();
    craftJob = null;
    if (player?.action?.kind === "craft") player.action = null;
  }

  function advanceCraft(dt) {
    const { phase, survival, player } = getState();
    const job = craftJob;
    const recipe = recipes[job.id];
    job.elapsed += dt;
    const frame = Math.min(
      craftFrames.length - 1,
      Math.floor((job.elapsed / craftDuration) * craftFrames.length),
    );
    if (job.frame !== frame) {
      job.frame = frame;
      if (phase === "pack") drawCraftPreview(job.id, frame);
      else if (frame === 2 || frame === 4) {
        const at = survivalCampPoint();
        sparks(at.x, at.y - 4, "#ffbc73", 6, "ember");
      }
    }
    if (job.elapsed < craftDuration) return;
    cancelCraft();
    const problem = recipeProblem(job.id);
    const message =
      problem || `Crafted ${recipe.count} ${stockLabels[job.id]}.`;
    if (!problem) {
      stockPay(recipe.cost);
      survival.stock[job.id] += recipe.count;
      craftResult = job.id;
      sparks(player.x, player.y - 4, "#ffd898", 12, "magic");
      survivalHud();
      writeSave();
    }
    say(message, problem ? "denied" : "seal");
    if (phase === "pack") {
      $("packStatus").textContent = message;
      paintPack();
      drawCraftPreview(craftResult, craftFrames.length);
      $("recipeList")
        .querySelector(`[data-craft="${job.id}"]:enabled`)
        ?.focus();
    }
  }

  return {
    stockCanPay,
    stockPay,
    availablePlanCost,
    costLabel,
    unlockProblem,
    nearResearchDesk,
    techProblem,
    campProjectDone,
    campProjectPoint,
    drawCampProject,
    paintCampProjects,
    contributeCampProject,
    paintTechTree,
    openTechTree,
    closeTechTree,
    researchTechnology,
    recipeProblem,
    paintPackQuickbar,
    editableQuickSlot,
    assignQuickSlot,
    paintPack,
    drawCraftPreview,
    openPack,
    beginCraft,
    cancelCraft,
    advanceCraft,
    getCraftJob: () => craftJob,
    resetCraftJob: () => {
      craftJob = null;
    },
    getPackQuickSlot: () => packQuickSlot,
    setPackQuickSlot: (index) => {
      packQuickSlot = index;
    },
  };
}
