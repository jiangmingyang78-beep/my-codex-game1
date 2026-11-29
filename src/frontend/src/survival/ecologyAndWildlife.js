import { createSurvivalPlantStages } from "../game/textures/survivalPlantStages.ts";
import { createSurvivalRockArt } from "../game/textures/survivalRockArt.ts";
import { inRing, spawnRadii } from "../systems/combat/spawnRules.ts";
import {
  canPlantAt,
  getPlantDef,
  isPlantSolidAt,
  isPristineWildPlant,
  spawnPlant,
  tileKey,
} from "../systems/survival/plantSystem.ts";
import {
  CHUNK_RADIUS,
  CHUNK_SIZE,
  COAL_VEIN,
  SURVIVAL_BIOMES as biomes,
  survivalCellKey as cellKey,
  inOriginalMap,
  insideSurvivalCamp as insideCamp,
  NATURAL_FLORA as naturalFlora,
  solidSurvivalTerrain as solidTerrain,
} from "../systems/survival/survivalBiomes.ts";
import {
  chunkCellIndex,
  seededValue,
} from "../systems/survival/survivalNoise.ts";
import { FEATURE } from "../systems/survival/survivalPasses.ts";
import { resolveEcologyBiome } from "../systems/survival/survivalWorldGen.ts";
import { PLANT_TEXTURE_DEFS } from "../vfx/plantTextures.js";
import { pixelArt } from "./colorAndPixelArt.js";
import {
  DROP_TIME,
  INTERACT_REACH,
  PICKUP_REACH,
  SIZE,
  distance,
  point,
} from "./config.js";
import { itemArt, itemIcon } from "./itemSprites.js";
import { makeCanvas } from "./terrainSprites.js";
import { tilePoint } from "./worldMap.js";

export function createEcologyAndWildlife(deps) {
  const {
    $,
    camp,
    terrainContent,
    stockLabels,
    removedResources,
    tuning,
    defineContentGroup,
    getState,
    incrementObstacleVersion,
    validCell,
    clearAt,
    containsTile,
    terrainTile,
    biomeAt,
    survivalChunk,
    isSurvivalNearWater,
    getSurvivalTerrainTag,
    worldCell,
    featureAt,
    clearVisibleCells,
    heldQuickItem,
    say,
    sparks,
    sound,
    spawnView,
  } = deps;

  const wildPlants = defineContentGroup("wildPlant", {
    berry: {
      art: ".cc.cc.. cclcclc. ccclccc. .ccbcc.. ..b.b... .ccc.c..",
      color: "#e97a95",
    },
    herb: {
      art: ".l...l.. .cl.lc.. ..clc... .lccc.l. .cccclc. ..cbcc..",
      color: "#c0deba",
    },
    reed: {
      art: ".l...l.. .l.l.l.. .c.l.c.. .c.c.cc. cccc.c.. .cccccc.",
      color: "#dab97e",
    },
    rockBloom: {
      art: "..l.l... .lclcl.. ..lll... ...b.... .ccbcc.. ..ccc...",
      color: "#efa88e",
    },
    frostBerry: {
      art: "..l..l.. .clccl.. cccclcc. .clcccl. ..cbbc.. .ccccc..",
      color: "#b2c5fa",
    },
    pinecone: {
      art: "...c.... ..ccc... .ccccc.. ..ccl... .cccccc. cccclcc. ...b.... ..cbc...",
      color: "#c49e75",
    },
    sandFruit: {
      art: ".l....l. .cl..cl. .ccccc.. ..bcb... .ccbcc.. ...b....",
      color: "#f5b771",
    },
    nectar: {
      art: "...l.... ..lcl... .lclcl.. ..lll... ...c.... .ccccc.. ..ccc...",
      color: "#f7d275",
    },
    glowcap: {
      art: "..lll... .lclcl.. lllclll. ccccccc. ..bb.... ..bb.... .bbbb...",
      color: "#83ead0",
    },
  });

  const wildSpecies = defineContentGroup("creature", {
    hare: {
      food: "berry",
      yield: "fur",
      time: 21,
      art: ".....b.b ....bb.b ...bbbb. .bbbbe bbbbbb .babb. .b..b.",
      color: "#bca584",
    },
    deer: {
      food: "herb",
      yield: "antler",
      time: 31,
      art: ".......l.l. ......ll.l. .......lbb. .......bbe. .bbbb.bbbb. .babbbbbb.. .bbbbbb.... ..b..b..... ..b..b.....",
      color: "#b5805a",
    },
    frog: {
      food: "reed",
      yield: "slime",
      time: 18,
      art: "..e..e.. .bb..bb. .bbbbbb. bbaaaabb .bbbbbb. bb....bb",
      color: "#77a769",
    },
    goat: {
      food: "rockBloom",
      yield: "wool",
      time: 24,
      art: ".....l.. .....ll. .bb.bbb. bbbbbbe. baaabbb. .bbbbbb. .b..bl.. .b..b...",
      color: "#b9a691",
    },
    fox: {
      food: "frostBerry",
      alternateFood: "glowIcefish",
      yield: "fur",
      time: 24,
      art: "........b.b l.......bbb llbbbb.bbeb .lbbabbbbb. ..lllll.... ...b..b....",
      color: "#d9e4ed",
    },
    squirrel: {
      food: "pinecone",
      yield: "seed",
      time: 17,
      art: ".bbb.... bbbl..b. bbb..be. .bb.bbb. ..bbbb.. ...abb.. ...b.b..",
      color: "#c47751",
    },
    lizard: {
      food: "sandFruit",
      yield: "shell",
      time: 21,
      art: ".........b. b........be .bb.bbbbbbb ..bbbbabbb. ....b...b.. ...b.....b.",
      color: "#c0a16d",
    },
    bee: {
      food: "nectar",
      yield: "honey",
      time: 23,
      art: ".l.l... .llll.. .lbbbe. .babbb. ..bbb.. ...b...",
      color: "#e4b351",
      hover: true,
    },
    beetle: {
      food: "glowcap",
      yield: "shell",
      time: 22,
      art: "..l..l.. ...ee... b.bbbb.b .bbaabb. b.bbbb.b .bbaabb. ..b..b..",
      color: "#a78bbb",
    },
  });

  const oreTypes = defineContentGroup("vein", {
    quartz: { color: "#d2bddf" },
    copper: { color: "#e28f65" },
    clay: { color: "#bd806b" },
    iron: { color: "#aebbc6" },
    frostOre: { color: "#8ce0f1" },
    salt: { color: "#f0c5ab" },
  });

  const rockArt = createSurvivalRockArt(oreTypes, pixelArt, makeCanvas);
  Object.assign(itemArt, rockArt.icons);
  const plantArt = Object.fromEntries(
    Object.entries(wildPlants).map(([key, plant]) => [
      key,
      pixelArt(
        plant.art,
        { b: "#604b40", c: "#5a8953", l: plant.color },
        4,
        5,
        0,
        "pad",
      ),
    ]),
  );
  const cultivatedPlantArt = Object.fromEntries(
    PLANT_TEXTURE_DEFS.map((def) => [
      def.key.slice("plant:".length),
      pixelArt(def.pattern, def.palette, def.anchorX, def.anchorY),
    ]),
  );
  const cultivatedPlantStages = createSurvivalPlantStages(
    PLANT_TEXTURE_DEFS,
    pixelArt,
  );
  const wildAnimalArt = Object.fromEntries(
    Object.values(wildSpecies).map((animal) => [
      animal.contentId,
      pixelArt(
        animal.art,
        { b: animal.color, a: "#453a41", l: "#e5d4b9", e: "#191e26" },
        4,
        6,
        0,
        "pad",
      ),
    ]),
  );
  const wildSpeciesById = new Map(
    Object.values(wildSpecies).map((animal) => [animal.contentId, animal]),
  );

  const terrainResources = {
    [terrainContent[0].id]: {
      product: "wood",
      count: 3,
      hits: 3,
      tool: "axe",
      action: "Cut down the trees",
    },
    [terrainContent[6].id]: {
      product: "stone",
      count: 2,
      hits: 2,
      tool: "pick",
      action: "Quarrying",
    },
    [terrainContent[COAL_VEIN].id]: {
      product: "coal",
      count: 2,
      hits: 3,
      tool: "pick",
      action: "Dig coal",
    },
  };

  let wildlife = [];
  let wildlifeSector = "";
  let activePlantChunk = null;
  const seededPlantChunks = new Set();
  const dropMotion = new WeakMap();
  const pickupNotices = new Map();

  function cultivatedAt(tx, ty) {
    return getState().plantRegistry.get(tileKey(tx, ty));
  }

  function canMatureSurvivalPlant(plant) {
    const { player, survival, enemies } = getState();
    const at = point(plant.tx, plant.ty);
    const allowed =
      !deps.cellOverlaps(player, at) &&
      !survival.animals.some((animal) => deps.cellOverlaps(animal, at)) &&
      !enemies.some((enemy) => enemy.hp > 0 && deps.cellOverlaps(enemy, at));
    if (allowed) incrementObstacleVersion();
    return allowed;
  }

  function seedPlantChunk(cx, cy) {
    const { survival, seededWorld, plantRegistry, survivalRoads } = getState();
    const seed = survival.seed ?? 0;
    for (let y = cy * CHUNK_SIZE; y < (cy + 1) * CHUNK_SIZE; y++) {
      for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x++) {
        if (!validCell(x, y)) continue;
        if (seededWorld) {
          if (seededWorld.getTileMeta(x, y).feature !== FEATURE.flora) continue;
        } else if (
          x === camp.x ||
          y === camp.y ||
          seededValue(seed, x, y, 94) > 0.045
        ) {
          continue;
        }
        const id = cellKey(x, y);
        const tile = terrainTile(x, y);
        if (
          tile === 2 ||
          solidTerrain(tile) ||
          survivalRoads.has(id) ||
          removedResources.has(String(id)) ||
          survival.plots[id] ||
          survival.builds[id] ||
          cultivatedAt(x, y) ||
          featureAt({ x, y }) ||
          (!seededWorld &&
            !insideCamp(x, y) &&
            seededValue(seed, x, y, 41) < 0.09)
        ) {
          continue;
        }
        const nearWater = isSurvivalNearWater(x, y);
        const terrain = getSurvivalTerrainTag(x, y, nearWater);
        const flora = naturalFlora[biomes.indexOf(ecologyBiome(x, y))];
        const first = Math.floor(seededValue(seed, x, y, 95) * flora.length);
        for (let i = 0; i < flora.length; i++) {
          const plantId = flora[(first + i) % flora.length];
          if (!canPlantAt(plantRegistry, x, y, plantId, terrain, nearWater)) {
            continue;
          }
          if (
            getPlantDef(plantId).solid &&
            !canMatureSurvivalPlant({ tx: x, ty: y })
          ) {
            continue;
          }
          incrementObstacleVersion();
          spawnPlant(plantRegistry, plantId, x, y, { stage: 2, wild: true });
          break;
        }
      }
    }
  }

  function seedNearbyPlants() {
    const { player, plantRegistry } = getState();
    const cx = Math.floor(player.x / (SIZE * CHUNK_SIZE));
    const cy = Math.floor(player.y / (SIZE * CHUNK_SIZE));
    const key = tileKey(cx, cy);
    if (key === activePlantChunk) return;
    activePlantChunk = key;
    const far = (x, y) =>
      Math.abs(x - cx) > CHUNK_RADIUS || Math.abs(y - cy) > CHUNK_RADIUS;
    for (const chunk of seededPlantChunks) {
      if (far(...chunk.split(",").map(Number))) seededPlantChunks.delete(chunk);
    }
    for (const plant of plantRegistry.values()) {
      if (
        isPristineWildPlant(plant) &&
        far(
          Math.floor(plant.tx / CHUNK_SIZE),
          Math.floor(plant.ty / CHUNK_SIZE),
        )
      ) {
        if (isPlantSolidAt(plantRegistry, plant.tx, plant.ty)) {
          incrementObstacleVersion();
        }
      }
      plantRegistry.delete(plant.key);
    }
    for (let y = cy - CHUNK_RADIUS; y <= cy + CHUNK_RADIUS; y++) {
      for (let x = cx - CHUNK_RADIUS; x <= cx + CHUNK_RADIUS; x++) {
        const chunk = tileKey(x, y);
        if (seededPlantChunks.has(chunk)) continue;
        seededPlantChunks.add(chunk);
        seedPlantChunk(x, y);
      }
    }
  }

  function ecologyBiome(x, y, biome = biomeAt(x, y)) {
    return resolveEcologyBiome(x, y, biome);
  }

  function habitatSummary(biome) {
    const names = biome.veins.map((key) => oreTypes[key].name);
    if (biome.coal) names.push(terrainContent[COAL_VEIN].name);
    names.unshift(wildSpecies[biome.animal].name, wildPlants[biome.plant].name);
    return names.join(" · ");
  }

  function wildPlantAt(x, y, tile = terrainTile(x, y), biome = undefined) {
    const { mode, survival, seededWorld } = getState();
    if (
      mode !== "survival" ||
      !survival ||
      solidTerrain(tile) ||
      insideCamp(x, y) ||
      !containsTile(x, y)
    ) {
      return null;
    }
    const feature = seededWorld?.getTileMeta(x, y).feature;
    if (
      seededWorld
        ? feature !== FEATURE.berry && feature !== FEATURE.forage
        : seededValue(survival.seed ?? 0, x, y, 41) >= 0.09
    ) {
      return null;
    }
    const id = cellKey(x, y);
    if (
      survival.builds[id] ||
      survival.plots[id] ||
      cultivatedAt(x, y) ||
      survival.wildPlantTimers[id] > survival.age
    ) {
      return null;
    }
    return feature === FEATURE.berry
      ? "berry"
      : ecologyBiome(x, y, biome).plant;
  }

  function veinAt(x, y, tile = terrainTile(x, y), biome = undefined) {
    const { mode, survival } = getState();
    if (mode !== "survival" || !survival || tile !== 6 || insideCamp(x, y)) {
      return null;
    }
    const roll = seededValue(survival.seed ?? 0, x, y, 42);
    if (roll >= 0.72) return null;
    const { veins } = ecologyBiome(x, y, biome);
    return veins[Math.floor((roll / 0.72) * veins.length)];
  }

  function rockMaterial(x, y, tile, biome) {
    return tile === COAL_VEIN ? "coal" : (veinAt(x, y, tile, biome) ?? "stone");
  }

  function wildlifeGround(x, y) {
    const { survivalBaseTerrain } = getState();
    if (inOriginalMap(x, y)) return survivalBaseTerrain[y][x];
    const chunk = survivalChunk(x, y);
    return chunk.terrain[chunkCellIndex(chunk, x, y)];
  }

  function updateWildlife() {
    const { player, survival, seededWorld } = getState();
    const { x, y } = worldCell(player);
    const step = seededWorld ? CHUNK_SIZE : 7;
    const seed = survival.seed ?? 0;
    const sx = Math.floor(x / step);
    const sy = Math.floor(y / step);
    const sector = `${sx},${sy}`;
    if (sector !== wildlifeSector) {
      wildlifeSector = sector;
      const view = spawnView();
      const ring = spawnRadii(tuning, SIZE, view);
      const range = Math.min(12, Math.ceil(ring.max / SIZE / step));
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
            for (const anchor of seededWorld.getChunk(col, row).anchors) {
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
              const species =
                wildSpecies[ecologyBiome(anchor.x, anchor.y).animal];
              if (!eligible(id, home)) continue;
              wildlife.push({
                id,
                playerInteracted: survival.wildFeed[id] !== undefined,
                kind: species.contentId,
                ...home,
                home,
                cycle: seededValue(seed, col, row, 43) * 49,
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
      const angle = survival.age * 0.8 + animal.cycle;
      animal.x = animal.home.x + Math.cos(angle) * 3;
      animal.y = animal.home.y + Math.sin(angle) * 3;
    }
  }

  function tendWildAnimal(animal) {
    const { survival } = getState();
    const species = wildSpeciesById.get(animal.kind);
    const readyAt = survival.wildFeed[animal.id];
    if (readyAt !== undefined) {
      if (readyAt > survival.age) {
        say(`${species.name}About ${Math.ceil(readyAt - survival.age)} s.`);
        return false;
      }
      Reflect.deleteProperty(survival.wildFeed, animal.id);
      dropGroundItems(animal, { [species.yield]: 1 });
      say(
        `${stockLabels[species.yield]} dropped nearby. Move closer to pick it up.`,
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
      say(
        `You need ${stockLabels[food]}${fish ? ` or ${stockLabels[fish]}` : ""} to feed ${species.name}.`,
        "denied",
      );
      return false;
    }
    animal.playerInteracted = true;
    survival.stock[food]--;
    survival.wildFeed[animal.id] = survival.age + species.time;
    say(
      `Hello${species.name}, approx. ${species.time} The product is collected in seconds.`,
      "heal",
    );
    return true;
  }

  function harvestResource(type) {
    return terrainResources[terrainContent[type]?.id];
  }

  function harvestable(type) {
    return Boolean(harvestResource(type));
  }

  function dropGroundItems(at, items) {
    const { survival } = getState();
    const id = cellKey(Math.floor(at.x / SIZE), Math.floor(at.y / SIZE));
    if (!survival.groundItems[id]) {
      clearVisibleCells();
      survival.groundItems[id] ||= { items: {}, landsAt: 0 };
    }
    const pile = survival.groundItems[id];
    for (const [item, count] of Object.entries(items)) {
      pile.items[item] = (pile.items[item] ?? 0) + count;
    }
    pile.landsAt = survival.age + DROP_TIME;
    dropMotion.set(pile, { x: at.x, y: at.y - 8, age: survival.age });
  }

  function paintPickupBar() {
    $("pickupBar").hidden = pickupNotices.size === 0;
    $("pickupList").innerHTML = Array.from(
      pickupNotices,
      ([id, { count }]) =>
        `<li>${itemIcon(id)}${stockLabels[id]} <b>×${count}</b></li>`,
    ).join("");
  }

  function updatePickupBar(receipts) {
    const { tick } = getState();
    let changed = false;
    for (const [id, notice] of pickupNotices) {
      if (notice.until <= tick) {
        pickupNotices.delete(id);
        changed = true;
      }
    }
    for (const [id, count] of receipts) {
      const total = count + (pickupNotices.get(id)?.count ?? 0);
      pickupNotices.delete(id);
      pickupNotices.set(id, { count: total, until: tick + 4 });
      changed = true;
    }
    if (changed) paintPickupBar();
  }

  function collectGroundItems(targetId) {
    const { survival, player } = getState();
    const piles = survival.groundItems;
    const received = {};
    function collect(key, pile, at, reach) {
      if (survival.age < pile.landsAt || distance(player, at) > reach) return;
      for (const [id, count] of Object.entries(pile.items)) {
        survival.stock[id] += count;
        received[id] = (received[id] ?? 0) + count;
      }
      Reflect.deleteProperty(piles, key);
    }
    if (targetId === undefined) {
      const { x, y } = worldCell(player);
      const radius = PICKUP_REACH / SIZE;
      const left = x - radius;
      const right = x + radius;
      const bottom = y + radius;
      for (let ty = y - radius; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          const id = cellKey(tx, ty);
          const pile = piles[id];
          if (pile) collect(id, pile, point(tx, ty), PICKUP_REACH);
        }
      }
    } else {
      const pile = piles[targetId];
      if (pile) collect(targetId, pile, tilePoint(targetId), INTERACT_REACH);
    }
    const receipts = Object.entries(received);
    updatePickupBar(receipts);
    if (!receipts.length) return false;
    clearVisibleCells();
    sparks(player.x, player.y - 4, "#dfd69d", 5, "magic");
    sound("cue");
    return true;
  }

  function resetEcologyState() {
    activePlantChunk = null;
    seededPlantChunks.clear();
    wildlife = [];
    wildlifeSector = "";
  }

  return {
    wildPlants,
    wildSpecies,
    oreTypes,
    rockArt,
    plantArt,
    cultivatedPlantArt,
    cultivatedPlantStages,
    wildAnimalArt,
    wildSpeciesById,
    terrainResources,
    cultivatedAt,
    canMatureSurvivalPlant,
    seedPlantChunk,
    seedNearbyPlants,
    ecologyBiome,
    habitatSummary,
    wildPlantAt,
    veinAt,
    rockMaterial,
    wildlifeGround,
    updateWildlife,
    tendWildAnimal,
    harvestResource,
    harvestable,
    dropGroundItems,
    paintPickupBar,
    updatePickupBar,
    collectGroundItems,
    getWildlife: () => wildlife,
    setWildlife: (nextWildlife) => {
      wildlife = nextWildlife;
    },
    clearWildlifeSector: () => {
      wildlifeSector = "";
    },
    resetEcologyState,
    getDropMotion: () => dropMotion,
    clearPickupNotices: () => {
      pickupNotices.clear();
      paintPickupBar();
    },
  };
}
