import { omenHearthMultiplier } from "../systems/omens/traditions.js";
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
import { SIZE, point } from "./config.js";
import { materialShortfall } from "./materialShortfall.js";

export const hearthFixtures = ["windHearth", "kiln", "dryingRack", "stoker"];
const projectOffsets = {
  kiln: -15,
  dryingRack: 20,
  stoker: -7,
  feedingTrough: 6,
};

export function createCampProjectsPanel(deps) {
  const {
    $,
    camp,
    stockLabels,
    getState,
    canReachCell,
    nearResearchDesk,
    saveAndRefreshTech,
  } = deps;

  const campProjectDone = (id) =>
    campProjectComplete(getState().survival.campProjects, id);

  function campProjectPoint(id) {
    if (id === "wellhead") {
      const well = deps.getWell();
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

  const drawCampProject = (id, paint) =>
    deps.drawBuildBounce(`project:${id}`, campProjectPoint(id), paint);

  function paintCampProjects(nearDesk = nearResearchDesk()) {
    const { survival, weatherMods, dailyClock, dayTime } = getState();
    const progress = survival.campProjects;
    const atFire = canReachCell(deps.getSurvivalCamp());
    const lit = survival.fuel > 0;
    const doneProject = (id) => campProjectComplete(progress, id);
    const windHearth = doneProject("windHearth");
    const drain = fireDrainRate(
      weatherMods.fireDrainMult,
      windHearth,
      deps.tuning.fuelConsumptionMultiplier *
        omenHearthMultiplier(survival.omens),
    );
    const radius = hearthRadiusPx(lit, windHearth, weatherMods.lightRadiusMult);
    $("campProjectSummary").textContent =
      `Camp facility T${campTier(progress)}`;
    const auras = [
      windHearth &&
        `Windbreak: cuts only the extra fuel burn from wind by ${Math.round((1 - hearth.windPenaltyFraction) * 100)}%.`,
      doneProject("watchPyre") &&
        (lit
          ? `Watch Beacon lit ${(hearth.beaconRadiusTiles * weatherMods.lightRadiusMult).toFixed(1)} tiles, guards ${hearth.guardHalfAngleDeg * 2}°`
          : "Watch Beacon unlit"),
      doneProject("stakes") &&
        `Stake Trap: slows and damages enemies ${hearth.stakeInnerTiles}–${hearth.stakeOuterTiles} tiles from the campfire`,
      doneProject("stoker") &&
        `The heart of the oven${winterPhase(dailyClock, dayTime) === "night" ? "Watch out" : "Stay the night"}, Fuel jer${hearth.autoFeedThreshold} to add firewood`,
    ].filter(Boolean);
    const fuelBtns = Object.entries(hearth.fuelValues)
      .map(
        ([item, value]) =>
          `<button data-fuel="${item}" ${!atFire || survival.stock[item] < 1 || survival.fuel >= hearth.capacity ? "disabled" : ""}> Input${stockLabels[item]} (+${value})</button>`,
      )
      .join("");
    $("hearthControls").innerHTML =
      `<p>- The fire-dam fuel ${Math.ceil(survival.fuel)} / ${hearth.capacity}  ·  Fire consumption ${drain.toFixed(2)} / Second · Main light circle ${(radius / SIZE).toFixed(1)} tiles</p>${auras.length ? `<p>${auras.join(" · ")}</p>` : ""}${fuelBtns}`;
    $("campProjectList").innerHTML = Object.entries(campProjects)
      .map(([id, project]) => {
        const done = doneProject(id);
        const atHearth = campProjectAtHearth(id);
        const nearby = atHearth ? atFire : nearDesk;
        const missing = done ? [] : missingCampProjects(progress, id);
        const canDonate =
          nearby &&
          !done &&
          missing.length === 0 &&
          Object.keys(campProjectContribution(progress, id, survival.stock))
            .length > 0;
        const label = done
          ? id === "watchPyre" && !lit
            ? "Built. Add fuel to the campfire."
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
        const costs = Object.entries(project.cost);
        const shortage =
          !done && nearby && missing.length === 0
            ? materialShortfall(
                project.cost,
                Object.fromEntries(
                  costs.map(([item]) => [
                    item,
                    (progress[id]?.[item] ?? 0) + (survival.stock[item] ?? 0),
                  ]),
                ),
                stockLabels,
              )
            : "";
        const materials = costs
          .map(([item, needed]) => {
            const count = progress[id]?.[item] ?? 0;
            return `<li data-complete="${count === needed}"><span>${stockLabels[item]}</span><span>${count} / ${needed}</span><progress max="${needed}" value="${count}" aria-label="${stockLabels[item]} contribution to ${project.name}" aria-valuetext="${count} of ${needed} contributed"></progress></li>`;
          })
          .join("");
        return `<article class="tech-node" data-learned="${done}" data-project="${id}" tabindex="-1"><h4>${project.tier ? `T${project.tier} · ` : ""}${project.name}</h4><p>${project.detail}</p><ul class="camp-materials">${materials}</ul>${shortage ? `<p class="camp-shortage">${shortage} to finish.</p>` : ""}<button type="button" data-donate="${id}"${canDonate ? "" : " disabled"}>${label}</button></article>`;
      })
      .join("");
  }

  function contributeCampProject(id) {
    const { phase, survival } = getState();
    const reachable = campProjectAtHearth(id)
      ? canReachCell(deps.getSurvivalCamp())
      : nearResearchDesk();
    if (phase !== "tech" || !Object.hasOwn(campProjects, id) || !reachable)
      return;
    const contribution = campProjectContribution(
      survival.campProjects,
      id,
      survival.stock,
    );
    const ok = donateCampMaterials(
      survival.campProjects,
      id,
      survival.stock,
      (key) => {
        deps.survivalViews.buildCompleted(
          `project:${key}`,
          campProjectPoint(key),
        );
      },
    );
    if (!ok) return;
    deps.invalidateHeatSources();
    const done = campProjectDone(id);
    const { name, detail } = campProjects[id];
    const donated = deps.costLabel(contribution);
    const message = done
      ? `Completed ${name}. Donated ${donated}. ${detail}`
      : `Donated ${donated} to ${name}.`;
    $("techStatus").textContent = message;
    if (done) deps.setMessage(message);
    else deps.say(message, "stone");
    saveAndRefreshTech();
    $("campProjectList")
      .querySelector(`[data-project="${id}"]`)
      .focus({ preventScroll: true });
  }

  return {
    campProjectDone,
    campProjectPoint,
    drawCampProject,
    paintCampProjects,
    contributeCampProject,
  };
}
