import { EVT, makeEvent } from "@/core/events";
import type { ActionResult, GameEvent, RunState, Systems } from "@/core/types";
import { addItem, freeSpace } from "../../../systems/inventory";
import { discoverRecipes } from "../../../systems/recipeBook";
import { INK_LIMITS } from "./inkAbilityConfig";
import { INK_CUE, inkCue } from "./inkCues";
import { canHarvestInkRift, getInkState, scarKey } from "./inkPolarity";

/** One harvest per dark tile. The resulting scar also protects it from reshapes. */
export function harvestInkRift(
  state: RunState,
  sys: Systems,
): ActionResult | null {
  if (!canHarvestInkRift(state, sys)) return null;
  const { data, world } = sys;
  const { hero, inventory } = state;
  const tx = Math.floor(hero.x / world.tileSize);
  const ty = Math.floor(hero.y / world.tileSize);
  const ink = getInkState(state);
  ink.scarMask.add(scarKey(tx, ty));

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
