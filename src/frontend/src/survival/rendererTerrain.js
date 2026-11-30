import {
  COAL_VEIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellKey as cellKey,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { seededValue } from "../systems/survival/survivalNoise.ts";
import { SIZE, clamp, hash, tileColors } from "./config.js";
import { tone } from "./terrainSprites.js";

export function createRendererTerrain(deps, links) {
  const {
    ctx,
    rockArt,
    plantArt,
    getState,
    containsTile,
    terrainTile,
    biomeAt,
    castShadow,
    getTerrainHelpers,
    windAt,
    iceFishingSpotAt,
    rockMaterial,
    wildPlantAt,
    getNaturalHits,
  } = deps;
  function tiles() {
    const { mode, survival, seededWorld, camera, tick } = getState();
    const {
      drawShores,
      groundTexture,
      waterTexture,
      tuftSprite,
      drawTree,
      getFoliage,
      edgeInfo,
      edgeDither,
    } = getTerrainHelpers();
    const x0 = Math.floor(camera.x / SIZE) - 1;
    const x1 = Math.floor((camera.x + 384) / SIZE) + 1;
    const y0 = Math.floor(camera.y / SIZE) - 1;
    const y1 = Math.floor((camera.y + 224) / SIZE) + 1;
    const trees = [];
    const tufts = [];
    const waterFrame = Math.floor(tick * 3.4) & 3;
    const naturalHits = getNaturalHits();
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!containsTile(tx, ty)) continue;
        const type = terrainTile(tx, ty);
        const x = tx * SIZE;
        const y = ty * SIZE;
        const r = hash(tx, ty);
        const biome = biomeAt(tx, ty);
        const icyBank = type === 4 && iceFishingSpotAt({ x: tx, y: ty });
        const land =
          type === 5
            ? tileColors[5]
            : icyBank
              ? tileColors[4]
              : seededWorld && type === 2
                ? "#52614e"
                : (biome?.land ?? tileColors[type]);
        const detail = icyBank
          ? "#7597a6"
          : (biome?.detail ??
            (type === 2 ? "#526348" : type === 4 ? "#34606a" : "#3d5840"));
        const variant = Math.floor(hash(tx, ty, 11) * 6);
        if (type === 5) {
          ctx.drawImage(waterTexture(variant & 1, waterFrame), x, y);
        } else {
          ctx.drawImage(
            groundTexture(
              land,
              detail,
              icyBank ? 4 : (biome?.floor ?? type),
              variant,
            ),
            x,
            y,
          );
        }
        const edge = edgeInfo(tx, ty, land, type);
        if (type !== 5) {
          for (let i = 0; i < 4; i++) {
            if (edge.dith[i]) ctx.drawImage(edgeDither(edge.dith[i], i), x, y);
          }
        }
        drawShores(
          ctx,
          x,
          y,
          type,
          edge,
          waterFrame,
          icyBank ? biomes[4] : biome,
          variant,
        );
        if (type === 5) {
          continue;
        }
        if (type === 9) {
          links.rect("#444752", x, y, 16, 16);
          links.rect("#838792", x, y + 1, 14, 3);
          links.rect("#30333a", x + 2, y + 11, 14, 4);
        } else if (type === 6 || type === COAL_VEIN) {
          const material = rockMaterial(tx, ty, type, biome);
          const rockVariant = seededValue(survival?.seed ?? 0, tx, ty, 104);
          const hits = naturalHits.get(cellKey(tx, ty)) ?? 0;
          ctx.drawImage(rockArt.frame(material, rockVariant, hits), x, y);
        } else if (
          (!biome && (type === 3 || type === 7)) ||
          (seededWorld && type === 7)
        ) {
          links.rect(type === 3 ? "#4d4b45" : "#5d505e", x + 1, y + 1, 14, 1);
          links.rect("#2a2b34", x, y + 15, 16, 1);
          links.rect("#282936", x + (ty % 2 ? 4 : 12), y + 2, 1, 9);
          if (r > 0.67) links.rect("#786450", x + 3, y + 11, 2, 1);
        } else {
          if (type === 1 && r > 0.9) {
            links.rect("#e9bf7f", x + 9, y + 4, 2, 2);
            links.rect("#c78e78", x + 5, y + 12, 2, 2);
            links.rect("#fff0c4", x + 9, y + 4, 1, 1);
          }
          if (biome === biomes[4] && r > 0.54) {
            links.rect("#9caaab", x + 10, y + 3, 3, 1);
            links.rect("#dbe8ea", x + 10, y + 3, 1, 1);
          }
          if (biome === biomes[7] && r > 0.62) {
            links.rect("#e0a59e", x + 4, y + 5, 2, 2);
            links.rect("#dfc481", x + 11, y + 10, 2, 2);
            links.rect("#fff0e0", x + 4, y + 5, 1, 1);
          }
          if (type === 0 && (r > 0.25 || mode === "survival")) {
            trees.push([x, y, r, biome]);
          } else if (biome && biome.floor !== 3 && hash(tx, ty, 41) > 0.38) {
            tufts.push([tx, ty, x, y, biome]);
          }
          const wildPlant = wildPlantAt(tx, ty, type, biome);
          if (wildPlant) links.sprite(plantArt[wildPlant], x + 8, y + 9);
        }
      }
    }
    for (const [tx, ty, x, y, biome] of tufts) {
      const f = getFoliage(tx, ty);
      const wind = windAt(x, y) * 1.2 + (f ? f.x : 0);
      const lean = Math.round(clamp(wind, -3, 3));
      const ox = Math.floor(hash(tx, ty, 42) * 9);
      const oy = Math.floor(hash(tx, ty, 43) * 6);
      const color =
        hash(tx, ty, 44) > 0.5 ? tone(biome.detail, 0.12) : biome.detail;
      ctx.drawImage(tuftSprite(color, lean), x + ox - 3, y + oy + 3);
    }
    for (const [x, y, r] of trees) {
      const ty = y / SIZE;
      const tx = x / SIZE;
      if (
        [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ].some(([dx, dy]) => !solidTerrain(terrainTile(tx + dx, ty + dy)))
      ) {
        castShadow(x + 8, y + 11, 10, 4, r * 0.5 + 0.5);
      }
    }
    for (const [x, y, r, biome] of trees) {
      drawTree(x, y, r, biomes.indexOf(biome), x / SIZE, y / SIZE);
    }
  }

  return { tiles };
}
