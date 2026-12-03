import { CoverageGrid, nextCoverageMode } from "../shared/coverageGrid.ts";
import { sacredTree, trackedSacredTrees } from "../systems/myth/sacredTrees.ts";
import {
  campProjectEffects,
  campProjects,
} from "../systems/survival/campProjects.ts";
import { facilities } from "../systems/survival/facilities.ts";
import {
  survivalCellKey as cellKey,
  survivalCellCoordinates,
} from "../systems/survival/survivalBiomes.ts";
import { paintAutomationCoverage } from "./automationCoverage.js";
import { SIZE, buildLightRadius } from "./config.js";
import { automationFor } from "./survivalAutomation.js";

const width = 48;
const height = 38;
const padding = 12;
const layerFor = { water: 1, ward: 2, defense: 3, process: 4 };
const wellCosts = Object.entries(campProjects.wellhead.cost);

function wellRestored(progress) {
  if (!progress) return false;
  for (let i = 0; i < wellCosts.length; i++) {
    const [id, cost] = wellCosts[i];
    if (!(progress[id] >= cost)) return false;
  }
  return true;
}

export function createCoverageDataLayer(run) {
  const surface = document.createElement("canvas");
  surface.width = width * SIZE;
  surface.height = height * SIZE;
  const ctx = surface.getContext("2d");
  const grid = new CoverageGrid(width, height, SIZE);
  const status = run.$("coverageStatus");
  const button = run.$("cycleCoverage");
  let mode = "auto";
  let dirty = true;
  let left = 0;
  let top = 0;
  let previewX;
  let previewY;
  let previewKind;
  let previousBuilds;
  let previousVersion;
  let previousWearRevision;
  let previousFuel;
  let previousWeather;
  let previousHeat;
  let previousWell;
  let previousNetwork;
  let previousTopology;
  let previousActivity;
  let pointerX = Number.NaN;
  let pointerY = Number.NaN;
  function pointAt(event) {
    if (event.pointerType === "touch") return;
    const bounds = run.canvas.getBoundingClientRect();
    pointerX =
      ((event.clientX - bounds.left) * run.canvas.width) / bounds.width;
    pointerY =
      ((event.clientY - bounds.top) * run.canvas.height) / bounds.height;
  }
  run.canvas.addEventListener("pointermove", pointAt);
  run.canvas.addEventListener("pointerenter", pointAt);
  run.canvas.addEventListener("pointerleave", () => {
    pointerX = pointerY = Number.NaN;
  });

  function draw() {
    button.hidden = run.mode !== "survival" || run.phase !== "play";
    if (mode === "automation" && button.hidden) dirty = true;
    if (
      mode === "off" ||
      run.mode !== "survival" ||
      !run.survival ||
      run.phase !== "play"
    )
      return;
    const { survival, camera } = run;
    const vx = Math.floor(camera.x / SIZE);
    const vy = Math.floor(camera.y / SIZE);
    const xShift = vx < left || vx + 25 > left + width;
    const yShift = vy < top || vy + 15 > top + height;
    if (xShift) left = vx - padding;
    if (yShift) top = vy - padding;
    if (mode === "automation") {
      const network = automationFor(survival);
      const { topology, scheduler } = network;
      if (
        dirty ||
        xShift ||
        yShift ||
        previousNetwork !== network ||
        previousTopology !== topology.revision ||
        previousActivity !== scheduler.activityRevision
      ) {
        dirty = false;
        previousNetwork = network;
        previousTopology = topology.revision;
        previousActivity = scheduler.activityRevision;
        paintAutomationCoverage(
          ctx,
          topology,
          survival.facilityStates,
          left,
          top,
          width,
          height,
        );
      }
      run.ctx.drawImage(surface, left * SIZE - camera.x, top * SIZE - camera.y);
      return;
    }
    const plan = run.getChosenPlan();
    const quick = run.quickItem(survival.quickbar[run.getActiveQuickSlot()]);
    const material = quick?.key;
    const blueprint = run.plans[plan];
    const held =
      material &&
      (blueprint?.cost[material] || blueprint?.alternative?.[material])
        ? plan
        : null;
    const preview =
      held && (buildLightRadius[held] || facilities[held]?.radius);
    const showPreview = Boolean(
      preview &&
        Number.isFinite(pointerX) &&
        pointerX >= 0 &&
        pointerX < run.canvas.width &&
        pointerY >= 0 &&
        pointerY < run.canvas.height,
    );
    if (mode === "auto" && !showPreview) return;
    const x = showPreview
      ? Math.floor((pointerX + camera.x) / SIZE)
      : undefined;
    const y = showPreview
      ? Math.floor((pointerY + camera.y) / SIZE)
      : undefined;
    const well =
      mode === "influence" && wellRestored(survival.campProjects.wellhead);
    const scale = run.weatherMods.lightRadiusMult;
    const heat =
      mode === "light" || (mode === "auto" && buildLightRadius[held])
        ? run.survivalHeatSources()
        : null;
    if (
      dirty ||
      xShift ||
      yShift ||
      survival.builds !== previousBuilds ||
      run.obstacleVersion !== previousVersion ||
      run.facilityCoverageRevision !== previousWearRevision ||
      Boolean(survival.fuel) !== previousFuel ||
      scale !== previousWeather ||
      heat !== previousHeat ||
      well !== previousWell ||
      held !== previewKind ||
      x !== previewX ||
      y !== previewY
    ) {
      dirty = false;
      previousBuilds = survival.builds;
      previousVersion = run.obstacleVersion;
      previousWearRevision = run.facilityCoverageRevision;
      previousFuel = Boolean(survival.fuel);
      previousWeather = scale;
      previousHeat = heat;
      previousWell = well;
      previewKind = held;
      previewX = x;
      previewY = y;
      grid.clear(left, top);
      if (heat) {
        const camp = run.mainCampCircle();
        for (const source of heat) {
          if (mode === "auto") {
            const id = cellKey(
              Math.floor(source.x / SIZE),
              Math.floor(source.y / SIZE),
            );
            if (survival.builds[id] !== held) continue;
          }
          const radius =
            source.x === camp.x && source.y === camp.y
              ? camp.radius
              : Math.round(source.radius * scale);
          grid.add(source.x, source.y, radius, 0);
        }
      }
      if (mode === "auto" || mode === "influence") {
        if (mode === "influence") {
          for (const tree of trackedSacredTrees(
            run.plantRegistry,
            survival.age,
          )) {
            if (tree.plantId !== "shinboku_cedar") continue;
            const radius = sacredTree(tree.plantId).effect.wardRadius;
            grid.add(
              (tree.tx + 0.5) * SIZE,
              (tree.ty + 0.5) * SIZE,
              radius * SIZE,
              layerFor.ward,
            );
          }
        }
        for (const id in survival.facilityStates) {
          if (survival.facilityStates[id].hp <= 0) continue;
          const kind = survival.builds[id];
          const def = facilities[kind];
          if (!def?.radius || (mode === "auto" && kind !== held)) continue;
          const [tx, ty] = survivalCellCoordinates(id);
          grid.add(
            (tx + 0.5) * SIZE,
            (ty + 0.5) * SIZE,
            def.radius,
            layerFor[def.kind],
          );
        }
        if (well && mode === "influence") {
          grid.add(
            (run.well.x + 0.5) * SIZE,
            (run.well.y + 0.5) * SIZE,
            campProjectEffects.wellAutoRefillTiles * SIZE,
            1,
          );
        }
      }
      if (showPreview) {
        const px = (x + 0.5) * SIZE;
        const py = (y + 0.5) * SIZE;
        if (mode !== "influence" && buildLightRadius[held])
          grid.add(px, py, Math.round(buildLightRadius[held] * scale), 0);
        const def = facilities[held];
        if (mode !== "light" && def?.radius)
          grid.add(px, py, def.radius, layerFor[def.kind]);
      }
      ctx.clearRect(0, 0, surface.width, surface.height);
      grid.paint((tx, ty, color, alpha) => {
        ctx.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
        ctx.globalAlpha = alpha;
        ctx.fillRect(
          (tx - left) * SIZE + 1,
          (ty - top) * SIZE + 1,
          SIZE - 1,
          SIZE - 1,
        );
      });
      ctx.globalAlpha = 1;
    }
    run.ctx.drawImage(surface, left * SIZE - camera.x, top * SIZE - camera.y);
  }

  window.addEventListener("keydown", (event) => {
    if (
      event.code !== "KeyG" ||
      event.repeat ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.defaultPrevented
    )
      return;
    cycle();
  });
  button.addEventListener("click", cycle);

  function cycle() {
    if (
      run.mode !== "survival" ||
      run.phase !== "play" ||
      document.querySelector("dialog[open]")
    )
      return;
    mode = nextCoverageMode(mode);
    dirty = true;
    status.dataset.mode = mode;
    status.hidden = false;
    status.firstElementChild.textContent =
      mode === "light"
        ? "Light coverage"
        : mode === "influence"
          ? "Influence coverage"
          : mode === "automation"
            ? "Automation networks · green working · amber blocked"
            : "Coverage off";
  }
  return { draw };
}
