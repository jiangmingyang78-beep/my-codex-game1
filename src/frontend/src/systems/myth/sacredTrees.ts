import definitions from "@/data/mythTrees.json";
import type { Plant, PlantRegistry } from "../survival/plantRegistry";
import {
  SURVIVAL_CAMP,
  solidSurvivalTerrain,
} from "../survival/survivalBiomes";
import { seededValue } from "../survival/survivalNoise";
import type { MythState } from "./mythState";

const byId = new Map(definitions.map((tree) => [tree.id, tree]));
const banyan = byId.get("ashvattha_banyan")!;
const native = definitions.filter((tree) => tree.biomes && tree !== banyan);
const conversion = byId.get("shinboku_cedar")!;
const catalogs = new WeakMap<
  PlantRegistry,
  { second: number; trees: Plant[] }
>();

export const sacredTree = (id: string) => byId.get(id);
const matureTree = (plant: Plant) => plant.stage === 2 && !plant.stump;

export function trackedSacredTrees(registry: PlantRegistry, age: number) {
  const second = Math.floor(age);
  let catalog = catalogs.get(registry);
  if (catalog?.second !== second) {
    const trees = catalog?.trees ?? [];
    trees.length = 0;
    for (const plant of registry.values()) {
      if (byId.has(plant.plantId) && matureTree(plant)) trees.push(plant);
    }
    catalog = { second, trees };
    catalogs.set(registry, catalog);
  }
  return catalog.trees;
}

export const invalidateSacredTrees = (registry: PlantRegistry) =>
  catalogs.delete(registry);

export const inTreeRange = (
  tree: Plant,
  x: number,
  y: number,
  radius: number,
) => radius > 0 && (tree.tx - x) ** 2 + (tree.ty - y) ** 2 <= radius ** 2;

export function hasSacredInfluence(
  trees: readonly Plant[],
  x: number,
  y: number,
  effect:
    | "warmthRadius"
    | "sanityRadius"
    | "shelterRadius"
    | "wardRadius"
    | "ecologyRadius",
  species?: string,
) {
  for (const tree of trees) {
    if (species && tree.plantId !== species) continue;
    if (
      matureTree(tree) &&
      inTreeRange(tree, x, y, byId.get(tree.plantId)!.effect[effect] ?? 0)
    )
      return true;
  }
  return false;
}

export function sacredTreeGrowth(
  trees: readonly Plant[],
  myth: MythState,
  x: number,
  y: number,
  day: number,
  night: boolean,
  wild: boolean,
) {
  let growth = 1;
  for (const tree of trees) {
    if (!matureTree(tree)) continue;
    const {
      warmthRadius,
      ecologyRadius,
      cropGrowthMultiplier,
      wildGrowthMultiplier,
    } = byId.get(tree.plantId)!.effect;
    if (!night && inTreeRange(tree, x, y, warmthRadius ?? 0))
      growth *= cropGrowthMultiplier ?? 1;
    if (
      wild &&
      inTreeRange(tree, x, y, ecologyRadius ?? 0) &&
      (myth.treesByTile?.[tree.key]?.mistUntilDay ?? 0) <= day &&
      (myth.treesByTile?.[tree.key]?.lastLoggingDay ?? 0) < day - 1
    )
      growth *= wildGrowthMultiplier ?? 1;
  }
  return growth;
}

export function sacredMistSpeed(
  trees: readonly Plant[],
  myth: MythState,
  x: number,
  y: number,
  day: number,
) {
  for (const tree of trees) {
    if ((myth.treesByTile?.[tree.key]?.mistUntilDay ?? 0) <= day) continue;
    const { ecologyRadius, mistSpeedMultiplier } = byId.get(
      tree.plantId,
    )!.effect;
    if (inTreeRange(tree, x, y, ecologyRadius ?? 0))
      return mistSpeedMultiplier ?? 1;
  }
  return 1;
}

type TreeStock = Record<string, number>;
type SacredWorld = { myth: MythState; stock: TreeStock; seed: number | null };

function progress(world: SacredWorld, tree: Plant) {
  const entries = world.myth.treesByTile ?? {};
  world.myth.treesByTile = entries;
  const state = entries[tree.key] ?? {};
  entries[tree.key] = state;
  return state;
}

export function consecrateTree(world: SacredWorld, tree: Plant) {
  if (tree.plantId !== "frost_pine" || !matureTree(tree)) return false;
  const rope = conversion.effect.offering!;
  if (!(world.stock[rope] > 0)) return false;
  world.stock[rope]--;
  tree.plantId = conversion.id;
  tree.wild = false;
  return true;
}

export function offerAtBanyan(world: SacredWorld, tree: Plant, day: number) {
  if (tree.plantId !== banyan.id || !matureTree(tree)) return null;
  const offering = ["wood", "stone", "wheat"].reduce((a, b) =>
    (world.stock[a] ?? 0) >= (world.stock[b] ?? 0) ? a : b,
  );
  if (
    world.myth.treesByTile?.[tree.key]?.lastWishDay === day ||
    !(world.stock[offering] > 0)
  )
    return null;
  world.stock[offering]--;
  progress(world, tree).lastWishDay = day;
  const rare = seededValue(world.seed ?? 0, tree.tx, tree.ty, day) < 0.35;
  const reward = rare
    ? "rudraksha_bead"
    : (world.stock.herb ?? 0) < (world.stock.seed ?? 0)
      ? "herb"
      : "seed";
  return { offering, drops: { [reward]: 1 } };
}

export function gatherSacredTree(world: SacredWorld, tree: Plant, day: number) {
  if (tree.plantId === banyan.id)
    return offerAtBanyan(world, tree, day)?.drops ?? null;
  const definition = byId.get(tree.plantId);
  if (!definition || !matureTree(tree)) return null;
  const state = world.myth.treesByTile?.[tree.key];
  if (
    tree.plantId === "kodama_cedar" &&
    state &&
    (state.mistUntilDay ?? 0) > day
  ) {
    if (!(world.stock.berry > 0)) return null;
    world.stock.berry--;
    state.mistUntilDay = day;
    state.lastLoggingDay = undefined;
    state.loggingCount = undefined;
    return {};
  }
  if (!definition.harvestDays || tree.plantId === "parijata_tree") return null;
  if (
    day - (state?.lastHarvestDay ?? -definition.harvestDays) <
    definition.harvestDays
  )
    return null;
  progress(world, tree).lastHarvestDay = day;
  const drop =
    definition.drops[
      Math.floor(
        seededValue(world.seed ?? 0, tree.tx, tree.ty, day) *
          definition.drops.length,
      )
    ];
  return { [drop.itemId]: drop.count };
}

export function sacredDawnDrop(world: SacredWorld, tree: Plant, day: number) {
  if (tree.plantId !== "parijata_tree" || !matureTree(tree) || day < 2)
    return null;
  const state = progress(world, tree);
  if (state.lastDawnDropDay === day) return null;
  state.lastDawnDropDay = day;
  return { soma_dew: 1 };
}

export function recordSacredLogging(
  world: SacredWorld,
  trees: readonly Plant[],
  x: number,
  y: number,
  day: number,
) {
  for (const tree of trees) {
    const { ecologyRadius, loggingThreshold, mistDays } = byId.get(
      tree.plantId,
    )!.effect;
    if (!inTreeRange(tree, x, y, ecologyRadius ?? 0)) continue;
    const state = progress(world, tree);
    const total =
      (state.lastLoggingDay === day ? (state.loggingCount ?? 0) : 0) + 1;
    state.lastLoggingDay = day;
    state.loggingCount = total;
    if (total >= (loggingThreshold ?? Number.POSITIVE_INFINITY))
      state.mistUntilDay = day + 1 + (mistDays ?? 0);
  }
}

type TreeTerrain = { tile: number; reservation: number };
export function sacredBanyanSite(
  seed: number,
  generation: number,
  tileAt: (x: number, y: number) => TreeTerrain,
) {
  if (generation < (banyan.introducedIn ?? Number.POSITIVE_INFINITY))
    return null;
  const { minDistance = 18, maxDistance = 36 } = banyan.effect;
  let best = 1;
  let chosen = null;
  for (let dy = -maxDistance; dy <= maxDistance; dy++) {
    for (let dx = -maxDistance; dx <= maxDistance; dx++) {
      const radius = Math.hypot(dx, dy);
      if (radius < minDistance || radius > maxDistance) continue;
      const x = SURVIVAL_CAMP.x + dx;
      const y = SURVIVAL_CAMP.y + dy;
      const rank = seededValue(seed, x, y, 1709);
      if (rank >= best) continue;
      const { tile, reservation } = tileAt(x, y);
      if (tile !== 1 || reservation) continue;
      best = rank;
      chosen = { x, y };
    }
  }
  return chosen;
}

export function sacredTreeAt(
  seed: number,
  generation: number,
  x: number,
  y: number,
  biome: number,
  tile: number,
  landmark: { x: number; y: number } | null,
) {
  if (solidSurvivalTerrain(tile) || tile === 2) return;
  if (landmark?.x === x && landmark.y === y) return banyan.id;
  const roll = seededValue(seed, x, y, 1708);
  return native.find(
    (tree) =>
      generation >= (tree.introducedIn ?? Number.POSITIVE_INFINITY) &&
      roll < (tree.spawnChance ?? 0) &&
      tree.biomes?.includes(biome),
  )?.id;
}
