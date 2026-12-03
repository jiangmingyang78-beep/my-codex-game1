import { CoverageGrid, nextCoverageMode } from "../shared/coverageGrid.ts";
import { wardCoverage } from "../systems/myth/mythAutomation.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { paintAutomationCoverage } from "./automationCoverage.js";
import { SIZE, buildLightRadius } from "./config.js";
import {
  coverageRadius,
  paintCoverageInfluence,
  paintToriiCorridors,
  wellRestored,
} from "./coverageInfluence.js";
import { automationFor } from "./survivalAutomation.js";

const width = 48;
const height = 38;
const padding = 12;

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
  let previousWards;
  let previousInfluenceActivity;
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
    const preview = held && coverageRadius(held);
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
    const showWards =
      mode === "influence" || (mode === "auto" && held === "torii_ward");
    const wards = showWards && wardCoverage(survival.myth, run.dailyClock.day);
    const influenceActivity =
      (mode === "influence" || held === "agni_altar") &&
      automationFor(survival).scheduler.activityRevision;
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
      wards !== previousWards ||
      influenceActivity !== previousInfluenceActivity ||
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
      previousWards = wards;
      previousInfluenceActivity = influenceActivity;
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
      paintCoverageInfluence(grid, run, {
        mode,
        held,
        well,
        showPreview,
        x,
        y,
        scale,
        wards,
      });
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
      if (wards) paintToriiCorridors(ctx, wards.corridors, left, top);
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
