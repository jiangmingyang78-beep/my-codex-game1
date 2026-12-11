import { EVT, makeEvent } from "@/core/events";
import type { ActionResult, GameEvent, RunState, Systems } from "@/core/types";
import { addItem, freeSpace } from "../../../systems/inventory";
import { discoverRecipes } from "../../../systems/recipeBook";
import { INK_LIMITS } from "./inkAbilityConfig";
import { INK_CUE, inkCue } from "./inkCues";
import {
  canHarvestInkRift,
  getInkState,
  heroCombatPolarity,
  scarKey,
} from "./inkPolarity";
import { addRiftCharge, inkResonance } from "./inkResonance";

export function chargeInkRift(state: RunState, amount: number): void {
  addRiftCharge(inkResonance(state), amount);
}

export function chargedInkRift(state: RunState, sys: Systems): boolean {
  if (getInkState(state).stage !== 4 || inkResonance(state).riftCharge < 1)
    return false;
  return heroCombatPolarity(state, sys) !== "neutral";
}

export function inkRiftAvailable(state: RunState, sys: Systems): boolean {
  return chargedInkRift(state, sys) || canHarvestInkRift(state, sys);
}

/** One harvest per dark tile. The resulting scar also protects it from reshapes. */
export function harvestInkRift(
  state: RunState,
  sys: Systems,
): ActionResult | null {
  const charged = chargedInkRift(state, sys);
  const natural = canHarvestInkRift(state, sys);
  if (!charged && !natural) return null;
  if (charged) inkResonance(state).riftCharge = 0;
  const { data, world } = sys;
  const { hero, inventory } = state;
  const tx = Math.floor(hero.x / world.tileSize);
  const ty = Math.floor(hero.y / world.tileSize);
  const ink = getInkState(state);
  if (natural) ink.scarMask.add(scarKey(tx, ty));

  const maxLight = data.balance.stats.light.max;
  const lightBefore = hero.light;
  hero.light = Math.min(
    maxLight,
    lightBefore + maxLight * INK_LIMITS.riftTorchRestoreRatio,
  );
  const restored = hero.light - lightBefore;
  const torchReceipt =
    restored <= 0
      ? "Torch already full"
      : restored < 0.01
        ? "Torchlight +<0.01"
        : `Torchlight +${Number(restored.toFixed(2))}`;
  const wood = Math.min(
    INK_LIMITS.riftWoodReward,
    freeSpace(data, inventory, "wood"),
  );
  const events: GameEvent[] = [];
  if (wood > 0 && addItem(data, inventory, "wood", wood))
    discoverRecipes(state, sys, events);
  inkCue(events, INK_CUE.rift, hero.x, hero.y, { tx, ty, wood });
  events.push(
    makeEvent(EVT.notice, hero.x, hero.y, {
      message: `Tore an Ink Rift: ${wood > 0 ? `+${wood} Wood · ` : ""}${torchReceipt}.`,
    }),
  );
  return { ok: true, events };
}
