import {
  COAL_VEIN,
  WORLD_MAX,
  WORLD_MIN,
  survivalCellKey as cellKey,
} from "../systems/survival/survivalBiomes.ts";
import { HEIGHT, SIZE, WIDTH, clamp } from "./config.js";
import { makeCanvas } from "./terrainSprites.js";

function createMinimapFog(width, height) {
  let layer;
  let context;
  let previous;
  let revision;
  let leftAt;
  let topAt;
  return function paint(target, exploration, left, top) {
    if (!exploration) return;
    if (!layer) {
      layer = makeCanvas(width * 3, height * 3);
      context = layer.getContext("2d");
    }
    if (
      previous !== exploration ||
      revision !== exploration.revision ||
      left !== leftAt ||
      top !== topAt
    ) {
      previous = exploration;
      revision = exploration.revision;
      leftAt = left;
      topAt = top;
      context.clearRect(0, 0, layer.width, layer.height);
      context.fillStyle = "rgba(9,16,25,0.48)";
      for (let y = 0; y < height; y++) {
        let run = -1;
        for (let x = 0; x <= width; x++) {
          const hidden = x < width && !exploration.has(left + x, top + y);
          if (hidden && run < 0) run = x;
          if (!hidden && run >= 0) {
            context.fillRect(run * 3, y * 3, (x - run) * 3, 3);
            run = -1;
          }
        }
      }
    }
    target.drawImage(layer, 0, 0);
  };
}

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
export function createMinimapTerrain(
  deps,
  miniLayer,
  miniLayerCtx,
  drawLandmarks,
) {
  const {
    $,
    mini,
    camp,
    getWell,
    altars,
    gate,
    oreTypes,
    getState,
    adventureMini,
    paintNightForecast,
    worldCell,
    terrainTile,
    biomeAt,
    veinAt,
    getFishingSpots,
  } = deps;
  let miniOrigin = null;
  let selectedOre = "";
  const paintFog = createMinimapFog(WIDTH, HEIGHT);
  let tileFill;
  function fillTile(color, x, y, size) {
    if (color !== tileFill) {
      tileFill = color;
      miniLayerCtx.fillStyle = color;
    }
    miniLayerCtx.fillRect(x, y, size, size);
  }
  function updateMiniLayer(left, top) {
    const { mode, survival } = getState();
    const well = getWell();
    if (miniOrigin?.left === left && miniOrigin.top === top) return;
    tileFill = undefined;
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
        const biome =
          type === 5 || type === COAL_VEIN ? undefined : biomeAt(tx, ty);
        const color =
          type === 5
            ? miniColors[5]
            : type === COAL_VEIN
              ? "#423648"
              : (biome?.map ?? miniColors[type]);
        fillTile(color, pixelX, pixelY, 3);
        const ore =
          type === COAL_VEIN
            ? "coal"
            : type === 6
              ? veinAt(tx, ty, type, biome)
              : null;
        if (ore && selectedOre) {
          const match = ore === selectedOre;
          fillTile(match ? "#fff0a8" : "#625c60", pixelX, pixelY, 3);
          fillTile(match ? "#493822" : "#575559", pixelX + 1, pixelY + 1, 1);
        } else if (type === 6 || (biome && type === 0)) {
          const spotColor = ore
            ? oreTypes[ore].color
            : type === 0
              ? "#263f35"
              : "#6b5954";
          fillTile(spotColor, pixelX + 1, pixelY + 1, 2);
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
          if (marker) fillTile(marker, pixelX, pixelY, 3);
        }
      }
    }
    miniOrigin = { left, top };
  }

  function drawMini() {
    const { mode, survival, player, lit, exploration } = getState();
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
      paintFog(mini, exploration, left, top);
      const coordinates = $("mapCoordinates");
      const label = `${playerX}, ${playerY}`;
      if (coordinates.textContent !== label) coordinates.textContent = label;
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
  function invalidateMiniLayer() {
    miniOrigin = null;
  }
  function setSelectedOre(ore) {
    selectedOre = ore;
  }
  return { updateMiniLayer, drawMini, invalidateMiniLayer, setSelectedOre };
}
