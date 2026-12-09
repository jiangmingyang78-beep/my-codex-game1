import type { EternalHud } from "@/systems/eternal/eternalRuntime";
import type { torchStance } from "@/systems/world/torchStance";
import type { AnchorCompassReading } from "../hudCompass";
import type { survivalReadout } from "../survivalCouplingSystem";
import { TraitWorld, defineTrait } from "./traitWorld";

export interface QuickSlot {
  slot: number;
  itemId: string;
  name: string;
  count: number;
}
export interface HudEquipmentItem {
  id: string;
  name: string;
  description: string;
  cooldownSec: number | null;
  maxCooldownSec: number | null;
}
export type WinterHud = ReturnType<typeof survivalReadout> & {
  season: string;
  forecast: string;
};

export const HUD_ENTITY = 0;
export const hudWorld = new TraitWorld();
export const HudPresenceTrait = defineTrait(() => ({
  eternal: false,
  prep: false,
}));
export const PlayerVitalsTrait = defineTrait(() => ({
  hp: 0,
  maxHp: 1,
  hunger: 0,
  maxHunger: 1,
  light: 0,
  maxLight: 1,
  inFire: false,
  extinguishedTorchHurts: false,
  lowHunger: "",
  lowTorch: "",
}));
export const WorldCycleTrait = defineTrait(() => ({
  phase: "day" as "day" | "night",
  clock: "",
  dayLabel: "",
  regionName: "",
  stormRemainingSec: 0,
  clockText: "",
  threatText: "",
}));
export const WinterNeedsTrait = defineTrait<WinterHud>(() => ({
  wetness: 0,
  temperature: 0,
  sanity: 0,
  tier: 0,
  warmCharge: null,
  coldCharge: null,
  season: "",
  forecast: "",
}));
export const InventorySummaryTrait = defineTrait(() => ({
  slots: [] as readonly QuickSlot[],
}));
export const EquipmentTrait = defineTrait(() => ({
  items: [] as readonly HudEquipmentItem[],
}));
export const ObjectiveTrait = defineTrait(() => ({ text: "" }));
export const CompassTrait = defineTrait<AnchorCompassReading>(() => ({
  title: "",
  bearingDeg: 0,
  distanceTiles: 0,
  signal: 0,
}));
export const DashTrait = defineTrait(() => ({
  cooldown: 0,
  fueled: true,
  blocked: false,
}));
export const BuffTrait = defineTrait(() => ({
  torch: "normal" as ReturnType<typeof torchStance>["stance"],
  torchSeconds: 0,
  lightBuff: 0,
  attackBuff: 0,
  attackSpeedMultiplier: 1,
}));
export const EternalTrait = defineTrait(
  () => ({ hud: null as EternalHud | null }),
  (a, b) =>
    a.hud === b.hud || (!!a.hud && !!b.hud && equalEternal(a.hud, b.hud)),
);

function equalEternal(a: EternalHud, b: EternalHud): boolean {
  for (const key in a)
    if (
      key !== "options" &&
      !Object.is(a[key as keyof EternalHud], b[key as keyof EternalHud])
    )
      return false;
  return (
    a.options.length === b.options.length &&
    a.options.every((item, i) => {
      const other = b.options[i];
      for (const key in item)
        if (
          !Object.is(
            item[key as keyof typeof item],
            other[key as keyof typeof other],
          )
        )
          return false;
      return true;
    })
  );
}
