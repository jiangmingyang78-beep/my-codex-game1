import { feedHearth } from "../systems/survival/campProjects.ts";

/**
 * @typedef {{ x: number, y: number }} CampCell
 * @typedef {{ getSurvivalCamp: () => CampCell, canReachCell: (cell: CampCell) => boolean | null }} CampReach
 */

/** @param {CampReach} campReach */
export function bindInputCampPanels(deps, { getSurvivalCamp, canReachCell }) {
  const {
    $,
    getState,
    setPhase,
    openTechTree,
    closeTechTree,
    paintTechTree,
    researchTechnology,
    contributeCampProject,
    openPack,
    beginCraft,
    cancelCraft,
    consumeProvision,
    exchangeFishingFind,
    eat,
    writeSave,
    survivalHud,
    invalidateHeatSources,
  } = deps;

  $("eat").addEventListener("click", eat);
  $("saveFarm").addEventListener("click", () => writeSave(true));
  $("openPack").addEventListener("click", () => openPack());
  $("openTech").addEventListener("click", openTechTree);
  $("closeTech").addEventListener("click", closeTechTree);
  $("techDialog").addEventListener("close", () => {
    if (!$("techDialog").open) closeTechTree();
  });
  $("techTree").addEventListener("click", (event) => {
    const key = event.target.closest("button[data-research]")?.dataset.research;
    if (key && researchTechnology(key)) {
      ($("techTree").querySelector("button:enabled") ?? $("closeTech")).focus();
    }
  });
  $("hearthControls").addEventListener("click", (event) => {
    const { phase, survival } = getState();
    const item = event.target.closest("button[data-fuel]")?.dataset.fuel;
    if (
      phase === "tech" &&
      item &&
      canReachCell(getSurvivalCamp()) &&
      feedHearth(survival, item)
    ) {
      invalidateHeatSources();
      paintTechTree();
      survivalHud();
      writeSave();
    }
  });
  $("supplyOrders").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-route]");
    if (button)
      deps.deliverSupplyOrder(button.dataset.route, Number(button.dataset.day));
  });
  $("campProjectList").addEventListener("click", (event) => {
    const id = event.target.closest("button[data-donate]")?.dataset.donate;
    if (id) contributeCampProject(id);
  });
  $("closePack").addEventListener("click", () => $("packDialog").close());
  $("packDialog").addEventListener("close", () => {
    if (getState().phase !== "pack") return;
    cancelCraft();
    setPhase("play");
    $("openPack").focus();
  });
  $("recipeList").addEventListener("click", (event) => {
    const id = event.target.closest("[data-recipe]")?.dataset.recipe;
    if (id)
      beginCraft(
        id,
        event.shiftKey || Boolean(event.target.closest("[data-craft-batch]")),
      );
  });
  $("packStock").addEventListener("click", (event) => {
    const id = event.target.closest(
      "button[data-use],button[data-exchange]",
    )?.dataset;
    if (id?.use) consumeProvision(id.use);
    if (id?.exchange) exchangeFishingFind(id.exchange);
  });
}
