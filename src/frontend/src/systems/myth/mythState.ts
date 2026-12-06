import type { LookupIndex } from "@/core/lookupIndex";
import {
  type Check,
  boolean,
  count,
  dict,
  invalid,
  natural,
  nonnegative,
  number,
  oneOf,
  optional,
  record,
  shape,
  variant,
} from "@/core/schemaChecks";
import events from "@/data/mythEvents.json";
import trees from "@/data/mythTrees.json";
import { WORLD_MAX, WORLD_MIN } from "../survival/survivalBiomes";

type TileMap<T> = Record<string, T>;
type TreeProgress = {
  lastHarvestDay?: number;
  lastWishDay?: number;
  lastDawnDropDay?: number;
  lastLoggingDay?: number;
  loggingCount?: number;
  mistUntilDay?: number;
};
type FacilityProgress =
  | { id: "kamakura_dome"; embersUntilAgeSec: number; offeredDay?: number }
  | { id: "taiping_vat"; water: number }
  | { id: "agni_altar" }
  | { id: "baoli_stepwell" }
  | { id: "torii_ward"; wardExpiresDay: number };
type WeatherBias = -1 | 0 | 1;
type LanternMode = "off" | "ghost";

export type MythState = {
  version: 1;
  treesByTile?: TileMap<TreeProgress>;
  facilitiesByTile?: TileMap<FacilityProgress>;
  xirangTiles?: TileMap<true>;
  equipment?: {
    vajra_rod?: { charges: number; lastStormDay?: number };
    agni_diya?: { fuelSec: number; lit: boolean };
    kitsunebi_lantern?: { mode: LanternMode };
    tengu_uchiwa?: { readyAtAgeSec: number; fogUntilAgeSec?: number };
  };
  weatherBias?: {
    current: WeatherBias;
    pending?: { day: number; value: WeatherBias };
  };
  activeWeather?: { id: string; endsAtAgeSec: number };
  completedEncounters?: Record<string, true>;
  dailyClaims?: { day: number; claims: Record<string, true> };
};

const allowedWeather = new Set(
  events.filter((event) => event.kind === "weather").map((event) => event.id),
);
const mapEncounters = new Set(
  events.filter((event) => event.trigger === "site").map((event) => event.id),
);
const weatherId: Check = (value, path) => {
  if (typeof value !== "string" || !allowedWeather.has(value))
    invalid(path, "unknown folklore weather");
};
const flag: Check = (value, path) => {
  if (value !== true) invalid(path, "expected a completed claim");
};
const claimedEncounter: Check = (value, path) => {
  for (const [key, taken] of Object.entries(record(value, path))) {
    const match = /^([a-z_]+)@(-?\d+),(-?\d+)$/.exec(key);
    if (!match || !mapEncounters.has(match[1]))
      invalid(`${path}.${key}`, "invalid encounter instance");
    flag(taken, `${path}.${key}`);
  }
};
function tileMap(check: Check): Check {
  return (value, path) => {
    const entries = record(value, path);
    for (const [key, entry] of Object.entries(entries)) {
      const [x, y] = key.split(",").map(Number);
      const field = `${path}.${key}`;
      if (
        key !== `${x},${y}` ||
        !Number.isInteger(x) ||
        !Number.isInteger(y) ||
        x < WORLD_MIN ||
        x >= WORLD_MAX ||
        y < WORLD_MIN ||
        y >= WORLD_MAX
      )
        invalid(field, "invalid world tile");
      check(entry, field);
    }
  };
}
const bias = number(-1, 1, true);
const validatedMyth = shape({
  version: number(1, 1, true),
  treesByTile: optional(
    tileMap(
      shape({
        lastHarvestDay: optional(count),
        lastWishDay: optional(count),
        lastDawnDropDay: optional(count),
        lastLoggingDay: optional(count),
        loggingCount: optional(count),
        mistUntilDay: optional(count),
      }),
    ),
  ),
  facilitiesByTile: optional(
    tileMap(
      variant("id", {
        kamakura_dome: {
          embersUntilAgeSec: nonnegative,
          offeredDay: optional(count),
        },
        taiping_vat: { water: number(0, 3, true) },
        agni_altar: {},
        baoli_stepwell: {},
        torii_ward: { wardExpiresDay: natural },
      }),
    ),
  ),
  xirangTiles: optional(tileMap(flag)),
  equipment: optional(
    shape({
      vajra_rod: optional(
        shape({ charges: number(0, 3, true), lastStormDay: optional(count) }),
      ),
      agni_diya: optional(
        shape({
          fuelSec: nonnegative,
          lit: boolean,
        }),
      ),
      kitsunebi_lantern: optional(
        shape({
          mode: oneOf("off", "ghost"),
        }),
      ),
      tengu_uchiwa: optional(
        shape({
          readyAtAgeSec: nonnegative,
          fogUntilAgeSec: optional(nonnegative),
        }),
      ),
    }),
  ),
  weatherBias: optional(
    shape({
      current: bias,
      pending: optional(shape({ day: count, value: bias })),
    }),
  ),
  activeWeather: optional(shape({ id: weatherId, endsAtAgeSec: nonnegative })),
  completedEncounters: optional(claimedEncounter),
  dailyClaims: optional(shape({ day: count, claims: dict(flag) })),
});

export function readMythState(value?: unknown): MythState {
  if (value === undefined) return { version: 1 };
  validatedMyth(value, "survival.myth");
  return value as MythState;
}

export function mythClaimedToday(myth: MythState, day: number, key: string) {
  return myth.dailyClaims?.day === day && myth.dailyClaims.claims[key] === true;
}

export function claimMythToday(myth: MythState, day: number, key: string) {
  if (mythClaimedToday(myth, day, key)) return false;
  if (myth.dailyClaims?.day !== day) myth.dailyClaims = { day, claims: {} };
  myth.dailyClaims.claims[key] = true;
  return true;
}

export function indexMythSources(
  index: LookupIndex,
  treeIds: ReadonlySet<string>,
  encounterIds: ReadonlySet<string>,
): void {
  for (const tree of trees) {
    if (!treeIds.has(tree.id)) continue;
    if (tree.seedItemId)
      index.usage(tree.seedItemId, { kind: "Planting", label: tree.name });
    for (const drop of tree.drops)
      index.source(drop.itemId, {
        kind: "Harvest",
        label: tree.name,
        amount: drop.count,
        chance: drop.probability,
      });
    if (tree.effect.offering)
      index.usage(tree.effect.offering, {
        kind: "Tree offering",
        label: tree.name,
      });
  }
  for (const event of events) {
    if (!event.rewards || !encounterIds.has(event.id)) continue;
    for (const reward of event.rewards)
      index.source(reward.itemId, {
        kind: "Encounter reward",
        label: event.name,
        amount: reward.count,
        chance: reward.probability,
      });
  }
}
