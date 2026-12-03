import frontier from "@/data/survivalFrontier.json";
export { SURVIVAL_BIOMES, type SurvivalBiome } from "./survivalBiomeCatalog";

export const SURVIVAL_WIDTH = 50;
export const SURVIVAL_HEIGHT = 32;
export const SURVIVAL_TILE_SIZE = 16;
export const CURRENT_SURVIVAL_GENERATION = 6;
export const COAL_VEIN = 8;

export const CHUNK_SIZE = 16;
export const WORLD_MIN = -2048;
export const WORLD_MAX = 2048;
export const CHUNK_RADIUS = 2;

export const SURVIVAL_CAMP = { x: 6, y: 16 } as const;

export const STARTER_CAMP_BOUNDS = {
  left: 2,
  top: 11,
  right: 16,
  bottom: 22,
} as const;
export const STARTER_BERRIES = [
  { x: 5, y: 15 },
  { x: 8, y: 19 },
] as const;

export function insideStarterCamp(x: number, y: number) {
  const { left, top, right, bottom } = STARTER_CAMP_BOUNDS;
  return x >= left && x <= right && y >= top && y <= bottom;
}

export const INITIAL_CLASSIC_TREES: readonly (readonly [number, number])[] = [
  [3, 13],
  [4, 11],
  [6, 10],
  [12, 12],
  [14, 15],
  [9, 21],
  [13, 22],
  [22, 13],
  [25, 15],
  [18, 10],
  [20, 11],
];

export const INITIAL_CLASSIC_ROCKS: readonly (readonly [number, number])[] = [
  [4, 18],
  [12, 10],
  [22, 18],
  [23, 20],
];

export const FIRST_FRONTIER_BIOME = 9;
export const NATURAL_FLORA: readonly (readonly string[])[] = [
  ["frost_pine", "snow_berry_bush", "tundra_grass"],
  ["ember_birch", "frost_herb_cluster", "snow_berry_bush"],
  ["mire_reed", "frost_herb_cluster", "glow_cap"],
  ["charred_ancient"],
  ["frost_pine", "snow_berry_bush", "tundra_grass", "mire_reed"],
  ["frost_pine", "ember_birch", "frost_herb_cluster"],
  ["charred_ancient"],
  ["snow_berry_bush", "tundra_grass", "ember_birch"],
  ["glow_cap", "frost_herb_cluster", "mire_reed"],
  ...frontier.map((biome) => biome.flora),
];

export const inOriginalMap = (x: number, y: number): boolean =>
  x >= 0 && x < SURVIVAL_WIDTH && y >= 0 && y < SURVIVAL_HEIGHT;

export const originalPlayableCell = (x: number, y: number): boolean =>
  x > 0 && x < SURVIVAL_WIDTH - 1 && y > 0 && y < SURVIVAL_HEIGHT - 1;

export const insideSurvivalCamp = (x: number, y: number): boolean =>
  x >= 2 && x <= 16 && y >= 12 && y <= 22;

export const solidSurvivalTerrain = (tile: number): boolean =>
  tile === 0 || tile === 5 || tile === 6 || tile === COAL_VEIN || tile === 9;

export const survivalCellKey = (x: number, y: number): number | string =>
  inOriginalMap(x, y) ? y * SURVIVAL_WIDTH + x : `${x},${y}`;

export function survivalCellCoordinates(id: number | string): [number, number] {
  if (typeof id === "string" && id.includes(",")) {
    const [x, y] = id.split(",").map(Number);
    return [x, y];
  }
  const index = Number(id);
  return [index % SURVIVAL_WIDTH, Math.floor(index / SURVIVAL_WIDTH)];
}

// Rows run from cold to warm and columns from dry to wet. The middle
// rows separate tundra and ash. At altitude the rock belt cuts across rows.
const CLIMATE_BIOMES = [
  [4, 4, 5, 5],
  [0, 1, 5, 2],
  [0, 0, 7, 2],
  [6, 0, 1, 8],
] as const;

export function climateBiome(
  elevation: number,
  temperature: number,
  moisture: number,
): number {
  if (elevation > 0.75) return 3;
  const row =
    temperature < 0.31
      ? 0
      : temperature < 0.46
        ? 1
        : temperature < 0.66
          ? 2
          : 3;
  const col =
    moisture < 0.35 ? 0 : moisture < 0.54 ? 1 : moisture < 0.69 ? 2 : 3;
  return CLIMATE_BIOMES[row][col];
}
