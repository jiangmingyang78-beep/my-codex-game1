import { inRing, spawnRadii } from "../systems/combat/spawnRules.ts";
import { frontierHabitat } from "../systems/survival/frontierEcology.ts";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  SURVIVAL_BIOMES,
  survivalCellKey as cellKey,
  inOriginalMap,
  insideSurvivalCamp as insideCamp,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import {
  chunkCellIndex,
  seededValue,
} from "../systems/survival/survivalNoise.ts";
import { SIZE, point } from "./config.js";
import { createFrontierWildlife } from "./frontierWildlife.js";

export function createEcologyWildlife(
  deps,
  { wildSpecies, wildSpeciesById },
  { cultivatedAt, ecologyBiome },
  dropGroundItems,
) {
  const {
    getState,
    survivalChunk,
    worldCell,
    spawnView,
    tuning,
    clearAt,
    validCell,
    containsTile,
    stockLabels,
    say,
    heldQuickItem,
  } = deps;
  const frontier = createFrontierWildlife(
    { cultivatedAt },
    { ecologyBiome, clearAt, worldCell },
  );
  let wildlife = [];
  let wildlifeSector = "";
  let terrainRevision = -1;

  function wildlifeGround(x, y) {
    const { survivalBaseTerrain } = getState();
    if (inOriginalMap(x, y)) return survivalBaseTerrain[y][x];
    const chunk = survivalChunk(x, y);
    return chunk.terrain[chunkCellIndex(chunk, x, y)];
  }

  function updateWildlife(dt = 0) {
    const { player, survival, seededWorld, weatherMods, phaseOfDay } =
      getState();
    const { x, y } = worldCell(player);
    const step = seededWorld ? CHUNK_SIZE : 7;
    const seed = survival.seed ?? 0;
    const sx = Math.floor(x / step);
    const sy = Math.floor(y / step);
    const sector = `${sx},${sy}`;
    const revision = seededWorld?.chunkRevision() ?? 0;
    if (sector !== wildlifeSector || revision !== terrainRevision) {
      wildlifeSector = sector;
      terrainRevision = revision;
      const view = spawnView();
      const ring = spawnRadii(tuning, SIZE, view);
      const range = Math.min(
        seededWorld ? CHUNK_RADIUS : 12,
        Math.ceil(ring.max / SIZE / step),
      );
      const known = new Set(wildlife.map((a) => a.id));
      const eligible = (id, home) =>
        !known.has(id) &&
        wildlife.length < tuning.categoryCap.neutral &&
        clearAt(home.x, home.y) &&
        (survival.wildFeed[id] !== undefined ||
          inRing(home, player, ring, view));
      const left = sx - range;
      const right = sx + range;
      const bottom = sy + range;
      const area = step * step;
      for (let row = sy - range; row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          if (seededWorld) {
            const chunk = seededWorld.peekChunk(col, row);
            if (!chunk) continue;
            for (const anchor of chunk.anchors) {
              if (anchor.kind !== "nest" || !validCell(anchor.x, anchor.y)) {
                continue;
              }
              const id = cellKey(anchor.x, anchor.y);
              const home = point(anchor.x, anchor.y);
              if (
                survival.builds[id] ||
                survival.plots[id] ||
                cultivatedAt(anchor.x, anchor.y)
              ) {
                continue;
              }
              const biome = ecologyBiome(anchor.x, anchor.y);
              const habitat = frontierHabitat(SURVIVAL_BIOMES.indexOf(biome));
              const species = wildSpecies[biome.animal];
              if (!eligible(id, home)) continue;
              wildlife.push({
                id,
                playerInteracted: survival.wildFeed[id] !== undefined,
                kind: species.contentId,
                ...home,
                home,
                cycle: seededValue(seed, col, row, 43) * 49,
                habitat,
              });
            }
            continue;
          }
          const start = Math.floor(seededValue(seed, col, row, 43) * area);
          for (let attempt = 0; attempt < area; attempt++) {
            const offset = (start + attempt * 11) % area;
            const tx = col * step + (offset % step);
            const ty = row * step + Math.floor(offset / step);
            if (
              insideCamp(tx, ty) ||
              !containsTile(tx, ty) ||
              seededValue(seed, tx, ty, 41) < 0.09
            ) {
              continue;
            }
            if (solidTerrain(wildlifeGround(tx, ty))) continue;
            const id = cellKey(tx, ty);
            const home = point(tx, ty);
            if (survival.builds[id] || survival.plots[id]) break;
            const species = wildSpecies[ecologyBiome(tx, ty).animal];
            if (!eligible(id, home)) break;
            wildlife.push({
              id,
              playerInteracted: survival.wildFeed[id] !== undefined,
              kind: species.contentId,
              ...home,
              home,
              cycle: start,
            });
            break;
          }
        }
      }
    }
    for (const animal of wildlife) {
      if (
        seededWorld &&
        (Math.abs(Math.floor(animal.home.x / (SIZE * CHUNK_SIZE)) - sx) >
          CHUNK_RADIUS ||
          Math.abs(Math.floor(animal.home.y / (SIZE * CHUNK_SIZE)) - sy) >
            CHUNK_RADIUS)
      ) {
        animal.foraging = false;
        continue;
      }
      if (animal.habitat) {
        frontier.step(
          animal,
          animal.habitat,
          dt,
          survival.age,
          weatherMods,
          phaseOfDay,
        );
        continue;
      }
      const angle = survival.age * 0.8 + animal.cycle;
      animal.x = animal.home.x + Math.cos(angle) * 3;
      animal.y = animal.home.y + Math.sin(angle) * 3;
    }
  }

  function tendWildAnimal(animal) {
    const { survival } = getState();
    const species = wildSpeciesById.get(animal.kind);
    const reward = stockLabels[species.yield];
    const readyAt = survival.wildFeed[animal.id];
    if (readyAt !== undefined) {
      if (readyAt > survival.age) {
        const remaining = Math.ceil(readyAt - survival.age);
        say(`${species.name} is already fed. ${reward} in ${remaining} s.`);
        return false;
      }
      Reflect.deleteProperty(survival.wildFeed, animal.id);
      dropGroundItems(animal, { [species.yield]: 1 });
      say(
        `${species.name} dropped ${reward}. Move closer to pick it up.`,
        "seal",
      );
      return true;
    }
    const fish = species.alternateFood;
    const held = heldQuickItem()?.key;
    const food =
      fish &&
      survival.stock[fish] > 0 &&
      (held === fish || survival.stock[species.food] < 1)
        ? fish
        : species.food;
    if (survival.stock[food] < 1) {
      const primaryFood = stockLabels[species.food];
      const acceptedFood = fish
        ? `${primaryFood} or ${stockLabels[fish]}`
        : primaryFood;
      say(`Feed ${species.name} with ${acceptedFood}.`, "denied");
      return false;
    }
    animal.playerInteracted = true;
    survival.stock[food]--;
    survival.wildFeed[animal.id] = survival.age + species.time;
    say(
      `Fed ${species.name} with ${stockLabels[food]}. ${reward} in ${species.time} s.`,
      "heal",
    );
    return true;
  }

  function getWildlife() {
    return wildlife;
  }
  function setWildlife(nextWildlife) {
    wildlife = nextWildlife;
  }
  function clearWildlifeSector() {
    wildlifeSector = "";
  }

  return {
    wildlifeGround,
    updateWildlife,
    tendWildAnimal,
    getWildlife,
    setWildlife,
    clearWildlifeSector,
  };
}
