import { dataFiles } from "@/core/gameData";
import type { MythState } from "./mythState";

const byId = new Map(dataFiles.mythEquipment.map((row) => [row.id, row]));
export const refreshMythEquipment = import.meta.env.DEV
  ? () => {
      byId.clear();
      for (const row of dataFiles.mythEquipment) byId.set(row.id, row);
    }
  : undefined;
export const gearEffect = (id: string) => byId.get(id)?.parameters;
export const isMythTool = (id: string | undefined) =>
  id !== undefined && byId.has(id) && byId.get(id)?.activation !== "passive";

type Stocks = Record<string, number>;
type Carrier = { stock: Stocks; myth: MythState; age: number; hunger: number };

export function carriesMythItem(stock: Stocks | undefined, id: string) {
  return (stock?.[id] ?? 0) > 0;
}

export function chargeVajra(
  carrier: Carrier,
  before: number,
  day: number,
  outdoorStorm: boolean,
  indra: boolean,
) {
  if (!outdoorStorm || !carriesMythItem(carrier.stock, "vajra_rod")) return;
  const spec = gearEffect("vajra_rod")!;
  const dirty =
    Math.floor(carrier.age / spec.chargeIntervalSec!) !==
    Math.floor(before / spec.chargeIntervalSec!);
  if (!indra && !dirty) return;
  carrier.myth.equipment ??= {};
  const equipped = carrier.myth.equipment;
  equipped.vajra_rod ??= { charges: 0 };
  const rod = equipped.vajra_rod;
  if (indra && rod.lastStormDay !== day) {
    rod.lastStormDay = day;
    rod.charges = spec.maxCharges!;
  } else if (dirty) rod.charges = Math.min(spec.maxCharges!, rod.charges + 1);
}

export function spendVajraCharge(carrier: Carrier) {
  const rod = carrier.myth.equipment?.vajra_rod;
  if (!carriesMythItem(carrier.stock, "vajra_rod") || !rod?.charges)
    return false;
  rod.charges--;
  return true;
}

export function toggleDiya(carrier: Carrier) {
  if (!carriesMythItem(carrier.stock, "agni_diya")) return null;
  carrier.myth.equipment ??= {};
  const light = carrier.myth.equipment.agni_diya ?? { fuelSec: 0, lit: false };
  if (!light.lit && light.fuelSec <= 0) {
    const spec = gearEffect("agni_diya")!;
    const key = spec.fuelItemId!;
    if (!carriesMythItem(carrier.stock, key)) return null;
    carrier.stock[key]--;
    light.fuelSec = spec.fuelSec!;
  }
  light.lit = !light.lit;
  carrier.myth.equipment.agni_diya = light;
  return light.lit;
}

export function burnDiya(carrier: Carrier, dt: number) {
  const light = carrier.myth.equipment?.agni_diya;
  if (!light?.lit || !carriesMythItem(carrier.stock, "agni_diya")) return;
  light.fuelSec = Math.max(0, light.fuelSec - dt);
  if (light.fuelSec <= 0) light.lit = false;
}

export function diyaLit(carrier: Carrier) {
  const light = carrier.myth.equipment?.agni_diya;
  return (
    carriesMythItem(carrier.stock, "agni_diya") &&
    light?.lit === true &&
    light.fuelSec > 0
  );
}

export function toggleFoxLantern(carrier: Carrier) {
  carrier.myth.equipment ??= {};
  const mode = ghostLanternLit(carrier) ? "off" : "ghost";
  carrier.myth.equipment.kitsunebi_lantern = { mode };
  return mode;
}

export function ghostLanternLit(carrier: Carrier) {
  return (
    carriesMythItem(carrier.stock, "kitsunebi_lantern") &&
    carrier.myth.equipment?.kitsunebi_lantern?.mode === "ghost"
  );
}

export function beginTenguGust(carrier: Carrier) {
  if (!carriesMythItem(carrier.stock, "tengu_uchiwa")) return false;
  const spec = gearEffect("tengu_uchiwa")!;
  const prior = carrier.myth.equipment?.tengu_uchiwa;
  if (
    carrier.hunger < spec.hungerCost! ||
    (prior?.readyAtAgeSec ?? 0) > carrier.age
  )
    return false;
  carrier.hunger -= spec.hungerCost!;
  carrier.myth.equipment ??= {};
  carrier.myth.equipment.tengu_uchiwa = {
    readyAtAgeSec: carrier.age + spec.cooldownSec!,
    fogUntilAgeSec: carrier.age + spec.clearFogSec!,
  };
  return true;
}

export function hangTeruTeru(myth: MythState, day: number) {
  const bias = myth.weatherBias ?? { current: 0 };
  const previous = bias.pending?.value ?? bias.current;
  const value = previous === 0 ? 1 : previous === 1 ? -1 : 0;
  bias.pending = { day: day + 1, value };
  myth.weatherBias = bias;
  return value;
}

export function rainWeightForDay(myth: MythState | undefined, day: number) {
  const bias = myth?.weatherBias;
  if (!bias) return 1;
  if (bias.pending && bias.pending.day <= day) {
    bias.current = bias.pending.value;
    bias.pending = undefined;
  }
  const spec = gearEffect("teru_teru_bozu")!;
  return bias.current > 0
    ? spec.dryMultiplier!
    : bias.current < 0
      ? spec.wetMultiplier!
      : 1;
}
