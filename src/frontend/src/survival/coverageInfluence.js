import { altarWorking, toriiRules } from "../systems/myth/mythAutomation.ts";
import { ritualRadius } from "../systems/myth/ritualFacilities.ts";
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
import { SIZE, buildLightRadius } from "./config.js";

const layerFor = { water: 1, ward: 2, defense: 3, process: 4 };
const autoPalette = ["#62aacf", "#ca89de", "#e5a365", "#80b6e5", "#cfc16b"];
const autoDirs = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
const autoColorFor = ({ x, y }) =>
  autoPalette[((Math.imul(x, 31) + y) >>> 0) % autoPalette.length];

export function paintAutomationCoverage(
  ctx,
  topology,
  states,
  left,
  top,
  width,
  height,
) {
  ctx.clearRect(0, 0, width * SIZE, height * SIZE);
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++) {
      const group = topology.at(x, y);
      if (!group) continue;
      const color = autoColorFor(group.cells[0]);
      const dx = (x - left) * SIZE;
      const dy = (y - top) * SIZE;
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = color;
      ctx.fillRect(dx, dy, SIZE, SIZE);
      ctx.globalAlpha = 0.92;
      for (const [ox, oy] of autoDirs) {
        if (topology.at(x + ox, y + oy) === group) continue;
        ctx.fillRect(
          dx + (ox > 0 ? SIZE - 1 : 0),
          dy + (oy > 0 ? SIZE - 1 : 0),
          ox ? 1 : SIZE,
          oy ? 1 : SIZE,
        );
      }
    }
  for (const group of topology.processingGroups())
    for (const { x, y, id } of group.machines) {
      if (x < left || x >= left + width || y < top || y >= top + height)
        continue;
      const machine = states[id];
      const dx = (x - left) * SIZE;
      const dy = (y - top) * SIZE;
      ctx.fillStyle = "#17232e";
      ctx.fillRect(dx + 3, dy + 3, 10, 10);
      ctx.fillStyle =
        machine.job === "ready"
          ? "#ffbc56"
          : machine.job === "working"
            ? "#a9f68c"
            : "#afb9c7";
      ctx.fillRect(dx + 5, dy + 5, 6, 6);
    }
  ctx.globalAlpha = 1;
}
const ritualLayer = {
  taiping_vat: layerFor.water,
  baoli_stepwell: layerFor.water,
  torii_ward: layerFor.ward,
  agni_altar: layerFor.process,
  kamakura_dome: layerFor.defense,
};
const wellCosts = Object.entries(campProjects.wellhead.cost);

export const coverageRadius = (kind) =>
  buildLightRadius[kind] || facilities[kind]?.radius || ritualRadius(kind);

export function wellRestored(progress) {
  if (!progress) return false;
  for (let i = 0; i < wellCosts.length; i++) {
    const [id, cost] = wellCosts[i];
    if (!(progress[id] >= cost)) return false;
  }
  return true;
}

export function paintCoverageInfluence(
  grid,
  run,
  { mode, held, well, showPreview, x, y, scale, wards, heat },
) {
  const { survival } = run;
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
    for (const key in survival.myth.facilitiesByTile) {
      const state = survival.myth.facilitiesByTile[key];
      if (state.id === "torii_ward") continue;
      if (mode === "auto" && state.id !== held) continue;
      const [tx, ty] = key.split(",").map(Number);
      if (
        state.id === "agni_altar" &&
        !altarWorking(survival.facilityStates, String(cellKey(tx, ty)))
      )
        continue;
      grid.add(
        (tx + 0.5) * SIZE,
        (ty + 0.5) * SIZE,
        ritualRadius(state.id) * SIZE,
        ritualLayer[state.id],
      );
    }
    if (wards) {
      for (const { x, y } of wards.circles)
        grid.add(
          (x + 0.5) * SIZE,
          (y + 0.5) * SIZE,
          toriiRules.radius * SIZE,
          layerFor.ward,
        );
    }
    if (mode === "influence") {
      for (const tree of trackedSacredTrees(run.plantRegistry, survival.age)) {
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
      if (
        !def?.radius ||
        kind === "agni_altar" ||
        (mode === "auto" && kind !== held)
      )
        continue;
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
    if (mode === "light") return;
    if (ritualLayer[held] !== undefined)
      grid.add(px, py, ritualRadius(held) * SIZE, ritualLayer[held]);
    else if (def?.radius) grid.add(px, py, def.radius, layerFor[def.kind]);
  }
}

export function paintInfluenceSurface(ctx, grid, left, top, wards) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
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

function paintToriiCorridors(ctx, corridors, left, top) {
  const width = toriiRules.halfWidth * SIZE;
  for (const { a, dx, dy, lengthSq } of corridors) {
    ctx.save();
    ctx.translate((a.x - left + 0.5) * SIZE, (a.y - top + 0.5) * SIZE);
    ctx.rotate(Math.atan2(dy, dx));
    const length = Math.sqrt(lengthSq) * SIZE;
    ctx.fillStyle = "#be8dff38";
    ctx.strokeStyle = "#d5aaffba";
    ctx.lineWidth = 1;
    ctx.fillRect(0, -width, length, width * 2);
    ctx.strokeRect(0, -width, length, width * 2);
    ctx.restore();
  }
}
