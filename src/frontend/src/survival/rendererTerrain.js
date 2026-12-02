import { frontierHabitat } from "../systems/survival/frontierEcology.ts";
import {
  COAL_VEIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellKey as cellKey,
  insideStarterCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import { seededValue } from "../systems/survival/survivalNoise.ts";
import { SIZE, clamp, hash, tileColors } from "./config.js";
import {
  createStaticTerrainCache,
  drawTerrainDither,
} from "./staticTerrainCache.js";
import { tone } from "./terrainSprites.js";
import { createWetMudArt } from "./wetMudArt.js";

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
    mainCampCircle,
    terrainCacheEnabled,
  } = deps;
  const wetMud = createWetMudArt(ctx, { terrainTile, mainCampCircle });
  const staticCache = terrainCacheEnabled ? createStaticTerrainCache() : null;

  function* terrainCells({ x0, x1, y0, y1 }, seededWorld, edgeInfo) {
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!containsTile(tx, ty)) continue;
        const type = terrainTile(tx, ty);
        const x = tx * SIZE;
        const y = ty * SIZE;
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
        const floor = type === 9 ? type : icyBank ? 4 : (biome?.floor ?? type);
        const edge = type === 9 ? null : edgeInfo(tx, ty, land, type);
        yield {
          x,
          y,
          tx,
          ty,
          type,
          biome,
          icyBank,
          land,
          detail,
          variant,
          floor,
          edge,
        };
      }
    }
  }

  function tiles() {
    const state = getState();
    const { mode, survival, seededWorld, camera, tick } = state;
    wetMud.sync(state);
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
    const bounds = {
      x0: Math.floor(camera.x / SIZE) - 1,
      x1: Math.floor((camera.x + 384) / SIZE) + 1,
      y0: Math.floor(camera.y / SIZE) - 1,
      y1: Math.floor((camera.y + 224) / SIZE) + 1,
    };
    const trees = [];
    const tufts = [];
    const waterFrame = Math.floor(tick * 3.4) & 3;
    const naturalHits = getNaturalHits();
    const walkTiles = (window) => terrainCells(window, seededWorld, edgeInfo);
    // Wet mud sits between the base and dither passes on its two tiles.
    const cached =
      survival && seededWorld && !wetMud.active()
        ? staticCache?.prepare(
            state,
            bounds,
            walkTiles,
            groundTexture,
            edgeDither,
          )
        : undefined;
    if (cached)
      ctx.drawImage(cached.canvas, bounds.x0 * SIZE, bounds.y0 * SIZE);
    for (const tile of cached?.tiles ?? walkTiles(bounds)) {
      const {
        x,
        y,
        tx,
        ty,
        type,
        biome,
        icyBank,
        land,
        detail,
        variant,
        floor,
        edge,
      } = tile;
      if (type === 5) {
        ctx.drawImage(waterTexture(variant & 1, waterFrame), x, y);
      } else if (!cached) {
        ctx.drawImage(groundTexture(land, detail, floor, variant), x, y);
        wetMud.draw(tx, ty, type);
        drawTerrainDither(ctx, tile, edgeDither);
      }
      if (type === 9) continue;
      const r = hash(tx, ty);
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
      if (type === 6 || type === COAL_VEIN) {
        const material = rockMaterial(tx, ty, type, biome);
        const rockSeed = insideStarterCamp(tx, ty) ? 0 : (survival?.seed ?? 0);
        const rockVariant = seededValue(rockSeed, tx, ty, 104);
        const hits = naturalHits.get(cellKey(tx, ty)) ?? 0;
        ctx.drawImage(rockArt.frame(material, rockVariant, hits), x, y);
      } else if (type === 7 && (!biome || seededWorld)) {
        links.rect("#5d505e", x + 1, y + 1, 14, 1);
        links.rect("#2a2b34", x, y + 15, 16, 1);
        links.rect("#282936", x + (ty % 2 ? 4 : 12), y + 2, 1, 9);
        if (r > 0.67) links.rect("#786450", x + 3, y + 11, 2, 1);
      } else if (type !== 3 || biome) {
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
        const habitat = frontierHabitat(biomes.indexOf(biome));
        if (habitat && type === biome.floor && r > 0.63) {
          links.rect(habitat.accent, x + 5, y + 9, 1, 1);
          links.rect(
            habitat.accent,
            x + 9,
            y + 6,
            habitat.activity === "clearDay" ? 3 : 1,
            1,
          );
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
        !solidTerrain(terrainTile(tx - 1, ty)) ||
        !solidTerrain(terrainTile(tx + 1, ty)) ||
        !solidTerrain(terrainTile(tx, ty - 1)) ||
        !solidTerrain(terrainTile(tx, ty + 1))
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
