import type { ElementGrid } from "@/core/elementGrid";
import type { SurvivalCondition } from "@/core/survivalCouplingSystem";
import type { GameEvent } from "@/core/types";
import definitions from "@/data/mythFacilities.json";
import type { MythState } from "./mythState";

const shelter = definitions.find((row) => row.kind === "shelter")!.parameters;
const vat = definitions.find((row) => row.kind === "firebreak")!.parameters;
const vatOffsets = (() => {
  const offsets: [number, number][] = [];
  const { radius } = vat;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy <= radius * radius) offsets.push([dx, dy]);
    }
  }
  return offsets;
})();

export const ritualRadius = (id: string) =>
  definitions.find((row) => row.id === id)?.parameters.radius ?? 0;

type Season = "mild" | "winter" | "summer" | "monsoon";
type Stock = Record<string, number>;
type Shelter = {
  id: "kamakura_dome";
  embersUntilAgeSec: number;
  offeredDay?: number;
};
type Vat = { id: "taiping_vat"; water: number };
type Exposure = { heat: number; sheltered: boolean };
const noShelter: Exposure = { heat: 0, sheltered: false };

export function canBuildSnowShelter(
  season: Season,
  blizzard: boolean,
  snow: boolean,
  hunger: number,
) {
  return (
    (season === "winter" || blizzard) &&
    snow &&
    hunger >= shelter.buildHungerCost!
  );
}

export function startRitualFacility(
  world: { myth: MythState; age: number; hunger: number },
  id: string,
  x: number,
  y: number,
  dayLength: number,
) {
  if (id !== "kamakura_dome" && id !== "taiping_vat") return;
  const sites = world.myth.facilitiesByTile ?? {};
  world.myth.facilitiesByTile = sites;
  const key = `${x},${y}`;
  if (id === "kamakura_dome") {
    world.hunger -= shelter.buildHungerCost!;
    sites[key] = {
      id,
      embersUntilAgeSec: world.age + dayLength * shelter.emberDays!,
    };
  } else sites[key] = { id, water: 0 };
}

export function snowShelterAt(
  myth: MythState,
  x: number,
  y: number,
  age: number,
): Exposure {
  if (!myth.facilitiesByTile) return noShelter;
  for (const key in myth.facilitiesByTile) {
    const state = myth.facilitiesByTile[key];
    if (state.id !== "kamakura_dome") continue;
    const comma = key.indexOf(",");
    const dx = Number(key.slice(0, comma)) - x;
    const dy = Number(key.slice(comma + 1)) - y;
    if (dx * dx + dy * dy <= shelter.radius ** 2) {
      return {
        heat: state.embersUntilAgeSec > age ? shelter.heat! : 0,
        sheltered: true,
      };
    }
  }
  return noShelter;
}

export function shelterOffering(
  state: Shelter,
  stock: Stock,
  condition: SurvivalCondition,
  day: number,
) {
  if (state.offeredDay === day) return false;
  const item = shelter.offerings?.find(
    (id) => typeof id === "string" && stock[id] > 0,
  );
  if (typeof item !== "string") return false;
  stock[item]--;
  state.offeredDay = day;
  condition.temperature = Math.min(
    100,
    condition.temperature + shelter.offeringWarmth!,
  );
  condition.sanity = Math.min(100, condition.sanity + shelter.offeringSanity!);
  return true;
}

export function shelterShouldThaw(season: Season, blizzard: boolean) {
  return !blizzard && (season === "mild" || season === "summer");
}

export function fillTaipingVat(state: Vat, stock: Stock) {
  const used = Math.min(vat.capacity! - state.water, stock.water);
  if (!(used > 0)) return false;
  state.water += used;
  stock.water -= used;
  return true;
}

export function refillTaipingVat(state: Vat, before: number, age: number) {
  if (state.water >= vat.capacity!) return false;
  const interval = vat.refillIntervalSec!;
  const fill = Math.floor(age / interval) - Math.floor(before / interval);
  if (!(fill > 0)) return false;
  state.water = Math.min(vat.capacity!, state.water + fill);
  return true;
}

export function suppressTaipingFire(
  state: Vat,
  x: number,
  y: number,
  grid: ElementGrid,
  events: GameEvent[],
) {
  if (state.water <= 0 || !grid.size) return false;
  let quenched = false;
  for (const [dx, dy] of vatOffsets) {
    const tx = x + dx;
    const ty = y + dy;
    if (!grid.at(tx, ty)?.burning) continue;
    grid.blastGround(tx, ty, true, events);
    quenched = true;
  }
  if (quenched) state.water--;
  return quenched;
}

export function treatXirang(
  myth: MythState,
  stock: Stock,
  x: number,
  y: number,
  eligible: boolean,
) {
  const key = `${x},${y}`;
  if (!eligible || !(stock.xirang_silt > 0) || myth.xirangTiles?.[key])
    return false;
  myth.xirangTiles ??= {};
  myth.xirangTiles[key] = true;
  stock.xirang_silt--;
  return true;
}

export const hasXirang = (myth: MythState | undefined, x: number, y: number) =>
  myth?.xirangTiles?.[`${x},${y}`] === true;
