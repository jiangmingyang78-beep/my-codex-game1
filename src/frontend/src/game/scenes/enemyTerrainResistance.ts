import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import type { RunState } from "@/core/types";
import type { ElementResistance } from "@/systems/buffs";

function label(effect: string, amount: number): string {
  return amount >= 1
    ? `${effect} immune`
    : `${effect} resistance ${Math.round(amount * 100)}%`;
}

/** Ground exposure follows the ink stage; direct attacks keep their own rules. */
export function terrainResistanceRows(
  state: RunState,
  resistance?: ElementResistance,
): string[][] {
  const burn = resistance?.burn ?? 0;
  const chill = resistance?.chill ?? 0;
  if (burn <= 0 && chill <= 0) return [];
  if (simFeatures.modify(state, ATTR.resistance, 1) === 0)
    return [["Terrain resistance", "Bypassed in Stage IV"]];
  const effects = [];
  if (burn > 0) effects.push(label("Burn", burn));
  if (chill > 0) effects.push(label("Chill", chill));
  return [["Terrain resistance", effects.join(" · ")]];
}
