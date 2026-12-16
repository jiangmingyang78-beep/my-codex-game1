import { getPlantDef } from "../systems/survival/plantSystem.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { SIZE, buildLightRadius, clamp } from "./config.js";

export function createRendererCursor(deps, actionState, links) {
  const {
    ctx,
    wildPlants,
    oreTypes,
    wildSpeciesById,
    getState,
    containsTile,
    terrainTile,
    fenceNeighbors,
    getTerrainHelpers,
    iceFishingSpotAt,
    wildPlantAt,
    veinAt,
    cultivatedAt,
    harvestResource,
    harvestable,
    canReachCell,
    hoverCell,
    facingCell,
    canvasTile,
    heldTool,
    heldMaterial,
    getChosenPlan,
    checkBuildPlacement,
    getCraftJob,
    getNaturalHits,
    getWildlife,
    getPointerPress,
  } = deps;
  function visibleSurvivalCells() {
    const { camera, survival } = getState();
    const x = Math.floor(camera.x / SIZE);
    const y = Math.floor(camera.y / SIZE);
    if (actionState.visibleCells?.x === x && actionState.visibleCells.y === y)
      return actionState.visibleCells;
    const builds = [];
    const plots = [];
    const piles = [];
    // Pad the tile cache for lights whose centers can be outside the viewport.
    const pad = Math.ceil(buildLightRadius.miniBeacon / SIZE) + 1;
    const left = x - pad;
    const right = x + 24 + pad;
    const bottom = y + 14 + pad;
    for (let ty = y - pad; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        const id = cellKey(tx, ty);
        const kind = survival.builds[id];
        const plot = survival.plots[id];
        const pile = survival.groundItems[id];
        if (kind) builds.push([id, kind]);
        if (plot) plots.push([id, plot]);
        if (pile) piles.push([id, pile]);
      }
    }
    actionState.visibleCells = { x, y, builds, plots, piles };
    return actionState.visibleCells;
  }

  function drawFencePreview(cell, type, reach, x, y) {
    const { fenceTexture } = getTerrainHelpers();
    const chosenPlan = getChosenPlan();
    if (getCraftJob() || (chosenPlan !== "fence" && chosenPlan !== "gate")) {
      return;
    }
    const material = heldMaterial();
    if (!material) return;
    const allowed =
      reach && Boolean(checkBuildPlacement(cell, type, material).cost);
    const art = fenceTexture(
      chosenPlan,
      fenceNeighbors(cell.x, cell.y, false),
      false,
    );
    const alpha = ctx.globalAlpha;
    ctx.save();
    ctx.globalAlpha = allowed ? 0.65 : 0.36;
    ctx.drawImage(art, x, y);
    if (!allowed) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#ff9c91";
      ctx.beginPath();
      ctx.moveTo(x + 5.5, y + 5.5);
      ctx.lineTo(x + 10.5, y + 10.5);
      ctx.moveTo(x + 10.5, y + 5.5);
      ctx.lineTo(x + 5.5, y + 10.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function cursorName(cell, type, id) {
    if (iceFishingSpotAt(cell)) return "Ice Fishing";
    const { x, y } = cell;
    const cultivated = cultivatedAt(x, y);
    if (cultivated) {
      const { name } = getPlantDef(cultivated.plantId);
      if (cultivated.stump) return `${name} stump`;
      return cultivated.stage < 2 ? `Young ${name}` : name;
    }
    for (const animal of getWildlife()) {
      if (animal.id === id) return wildSpeciesById.get(animal.kind).name;
    }
    const plant = wildPlantAt(x, y, type);
    return plant ? wildPlants[plant].name : oreTypes[veinAt(x, y, type)]?.name;
  }

  function drawTileCursor() {
    const { phase, camera } = getState();
    if (phase !== "play") return;
    const pointerPress = getPointerPress();
    const touch = pointerPress?.touch && pointerPress.position;
    const cell =
      (touch ? canvasTile(touch.x, touch.y) : hoverCell()) ?? facingCell();
    if (!containsTile(cell.x, cell.y)) return;
    const type = terrainTile(cell.x, cell.y);
    const reach = canReachCell(cell);
    const harvest = harvestable(type);
    const x = cell.x * SIZE - camera.x;
    const y = cell.y * SIZE - camera.y;
    drawFencePreview(cell, type, reach, x, y);
    const color = reach ? "#fee4a3" : "#ad7d75";
    ctx.strokeStyle = "#151f28";
    ctx.strokeRect(x - 0.5, y - 0.5, SIZE + 1, SIZE + 1);
    ctx.strokeStyle = color;
    ctx.strokeRect(x + 0.5, y + 0.5, SIZE - 1, SIZE - 1);
    const id = cellKey(cell.x, cell.y);
    const name = cursorName(cell, type, id);
    if (name) {
      const left = clamp(
        x + 8 - name.length * 4 - 3,
        1,
        383 - name.length * 8 - 6,
      );
      const top = clamp(y - 12, 1, 211);
      links.rect("#101923", left, top, name.length * 8 + 6, 11);
      ctx.font = "8px Microsoft YaHei, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = color;
      ctx.fillText(name, left + 3, top + 8);
    }
    if (heldTool() === "hand" && harvest) {
      const hits = getNaturalHits().get(id) ?? 0;
      const need = harvestResource(type).hits;
      if (hits) {
        links.rect("#202630", x + 2, y + 12, 12, 2);
        links.rect(color, x + 2, y + 12, (12 * hits) / need, 2);
      }
    }
  }

  return { visibleSurvivalCells, drawFencePreview, drawTileCursor };
}
