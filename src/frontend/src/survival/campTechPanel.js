import { getUnlockDef } from "../shared/metaUnlocks.js";
import { createBundlePanel } from "./bundlePanel.js";
import {
  createCampProjectsPanel,
  hearthFixtures,
} from "./campProjectsPanel.js";
import { createSupplyBoard } from "./campSupplyBoard.js";
import { INTERACT_REACH, distance } from "./config.js";
import { materialShortfall } from "./materialShortfall.js";
import { withSaveWarning } from "./saveWarning.js";
import { tilePoint } from "./worldMap.js";

export { hearthFixtures };
const techArrow = '<div class="tech-arrow" aria-hidden="true">↓</div>';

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
    const { survival } = getState();
    if (survival.research.includes(tech.contentId)) return "Researched";
    const prereq = unlockProblem(tech.requires);
    if (prereq) return prereq;
    if (!nearDesk)
      return (hasDesk ?? hasResearchDesk())
        ? "Move closer to the Research Table"
        : "Build a Research Table first";
    if (stockCanPay(tech.cost)) return "";
    return (
      materialShortfall(tech.cost, survival.stock, deps.stockLabels) ||
      "Insufficient material"
    );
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
      "Build and repair at camp. Stand near a Research Table to research new technology.";
    paintTechTree();
    $("techDialog").showModal();
  }

  function closeTechTree() {
    const dialog = $("techDialog");
    if (dialog.open) dialog.close();
    if (getState().phase === "tech") {
      deps.setPhase("play");
      $("openTech").focus({ preventScroll: true });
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
