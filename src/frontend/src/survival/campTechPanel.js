import { getUnlockDef } from "../shared/metaUnlocks.js";
import {
  settleSupplyOrder,
  supplyOffers,
} from "../systems/survival/supplyRoutes.ts";
import { createBundlePanel } from "./bundlePanel.js";
import {
  createCampProjectsPanel,
  hearthFixtures,
} from "./campProjectsPanel.js";
import { INTERACT_REACH, distance } from "./config.js";
import { itemIcon } from "./itemSprites.js";
import { materialShortfall } from "./materialShortfall.js";
import { withSaveWarning } from "./saveWarning.js";
import { canAcceptTrade } from "./tradeCapacity.js";
import { tilePoint } from "./worldMap.js";

export { hearthFixtures };
const techArrow = '<div class="tech-arrow" aria-hidden="true">↓</div>';

function createSupplyBoard(deps, saveAndRefreshTech) {
  const { $, getState, costLabel, stockLabels, canReachCell, getSurvivalCamp } =
    deps;
  const materials = (stock) =>
    Object.entries(stock)
      .map(([id, n]) => `<span>${itemIcon(id)} ${stockLabels[id]} ×${n}</span>`)
      .join(" · ");
  function paint() {
    const { survival, dailyClock } = getState();
    const ledger = survival.supplyLedger;
    const today = dailyClock.day;
    const filled = ledger.lastDay >= today;
    const day = filled ? today + 1 : today;
    const near = canReachCell(getSurvivalCamp());
    $("supplyStatus").textContent = filled
      ? `Today's delivery is complete. Tomorrow’s orders (day ${day}).`
      : `Day ${day} · Choose one delivery at the campfire. Both caravans return tomorrow.`;
    $("supplyOrders").innerHTML = supplyOffers(survival.seed ?? 0, day, ledger)
      .map((offer) => {
        const { order } = offer;
        const missing = materialShortfall(
          order.cost,
          survival.stock,
          stockLabels,
        );
        const locked = filled || !near || !!missing;
        const label = filled
          ? "Tomorrow"
          : !near
            ? "Return to camp"
            : missing || "Deliver";
        const standing = offer.nextRankAt
          ? `${offer.deliveries} / ${offer.nextRankAt} deliveries to next rank`
          : `${offer.deliveries} deliveries · highest rank`;
        const id = `supply-${offer.id}`;
        return `<article class="tech-node">
          <h4 id="${id}-route">${offer.route} · Rank ${offer.rank}</h4>
          <small>${standing}</small>
          <p id="${id}-order">${order.name}</p>
          <p>Bring ${materials(order.cost)}<br>Receive ${materials(order.reward)}</p>
          <button type="button" id="${id}-action"
            aria-labelledby="${id}-action ${id}-route"
            aria-describedby="${id}-order"
            data-route="${offer.id}" data-day="${day}" ${locked ? "disabled" : ""}>${label}</button>
        </article>`;
      })
      .join("");
  }
  function deliver(route, postedDay) {
    const { mode, phase, survival, dailyClock } = getState();
    if (
      mode !== "survival" ||
      phase !== "tech" ||
      dailyClock.day !== postedDay ||
      !canReachCell(getSurvivalCamp())
    )
      return;
    const { stock, supplyLedger } = survival;
    const nextStock = { ...stock };
    const nextLedger = {
      ...supplyLedger,
      deliveries: { ...supplyLedger.deliveries },
    };
    const offer = settleSupplyOrder(
      survival.seed ?? 0,
      postedDay,
      nextLedger,
      nextStock,
      route,
    );
    if (!offer) return;
    if (!canAcceptTrade(survival, nextStock)) {
      $("techStatus").textContent =
        "Make room in your pack for the delivery rewards.";
      return;
    }
    Object.assign(stock, nextStock);
    Object.assign(supplyLedger, nextLedger);
    $("techStatus").textContent =
      `${offer.route} received ${offer.order.name}. You received ${costLabel(offer.order.reward)}.`;
    saveAndRefreshTech();
    $("supplyStatus").focus({ preventScroll: true });
  }
  return { paint, deliver };
}

export function createCampTechPanel(deps) {
  const { $, technologies, getState, stockCanPay, stockPay, costLabel } = deps;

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
    const { builds } = survival;
    for (const id in builds) {
      if (
        Object.hasOwn(builds, id) &&
        builds[id] === "researchDesk" &&
        distance(player, tilePoint(id)) <= INTERACT_REACH
      ) {
        return true;
      }
    }
    return false;
  }

  function hasResearchDesk() {
    return Object.values(getState().survival.builds).includes("researchDesk");
  }

  function techProblem(tech, nearDesk, hasDesk) {
    if (getState().survival.research.includes(tech.contentId))
      return "Researched";
    const prereq = unlockProblem(tech.requires);
    if (prereq) return prereq;
    if (!nearDesk)
      return (hasDesk ?? hasResearchDesk())
        ? "Move closer to the Research Table"
        : "Build a Research Table first";
    return stockCanPay(tech.cost) ? "" : "Insufficient material";
  }

  const board = createSupplyBoard(deps, saveAndRefreshTech);
  let projects;
  let bundles;
  function paintTechTree() {
    const { survival } = getState();
    const nearDesk = nearResearchDesk();
    const hasDesk = nearDesk || hasResearchDesk();
    const node = (key) => {
      const tech = technologies[key];
      const problem = techProblem(tech, nearDesk, hasDesk);
      const learned = survival.research.includes(tech.contentId);
      const req = tech.requires
        ? `Prerequisite  ·  ${technologies[tech.requires].name}<br>`
        : "";
      return `<article class="tech-node" data-learned="${learned}" data-tech="${key}" tabindex="-1"><h4>${tech.name}</h4><p>${tech.detail}</p><small>${req}${costLabel(tech.cost)}</small><button type="button" data-research="${key}"${problem ? " disabled" : ""}>${problem || "Research"}</button></article>`;
    };
    const branches = deps.technologyBranches
      .map(
        (b) =>
          `<section class="tech-branch" style="--branch:${b.color}"><h3>${b.name}</h3>${b.nodes.map(node).join(techArrow)}</section>`,
      )
      .join("");
    $("techTree").innerHTML =
      `${node("workshop")}${techArrow}<div class="tech-branches">${branches}</div>`;
    projects.paintCampProjects(nearDesk);
    board.paint();
    bundles ??= createBundlePanel(deps, () =>
      saveAndRefreshTech("bundleStatus"),
    );
    bundles.paint();
  }

  function saveAndRefreshTech(statusId = "techStatus") {
    deps.survivalHud();
    if (deps.writeSave() === false) {
      const status = $(statusId);
      status.textContent = withSaveWarning(status.textContent, false);
    }
    paintTechTree();
  }

  projects = createCampProjectsPanel({
    ...deps,
    nearResearchDesk,
    saveAndRefreshTech,
  });

  function openTechTree() {
    const { mode, phase } = getState();
    if (!deps.enterCampDialog(mode, phase, "tech")) return;
    $("techStatus").textContent =
      "The fire is close to the camp, which can feed firewood, build camp installations, research technology close to the research stations and repair old facilities. —.";
    paintTechTree();
    $("techDialog").showModal();
  }

  function closeTechTree() {
    const dialog = $("techDialog");
    if (dialog.open) dialog.close();
    if (getState().phase === "tech") {
      deps.setPhase("play");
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
    )
      return false;
    const problem = techProblem(tech, nearResearchDesk());
    if (problem) {
      $("techStatus").textContent = problem;
      return false;
    }
    stockPay(tech.cost);
    survival.research.push(tech.contentId);
    const message = `Researched ${tech.name}. ${tech.detail}`;
    $("techStatus").textContent = message;
    deps.say(message, "seal");
    saveAndRefreshTech();
    $("techTree")
      .querySelector(`[data-tech="${key}"]`)
      .focus({ preventScroll: true });
    return true;
  }

  return {
    unlockProblem,
    nearResearchDesk,
    techProblem,
    ...projects,
    deliverSupplyOrder: board.deliver,
    paintTechTree,
    openTechTree,
    closeTechTree,
    researchTechnology,
  };
}
