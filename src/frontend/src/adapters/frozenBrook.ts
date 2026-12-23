import { encodeRun } from "@/core/runArchive";
import { getSystems } from "@/core/systems";
import { HERO_RADIUS } from "@/systems/combat/combatMath";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import type { Past } from "@/timeline/types";
import { readPast } from "./pastAdapter";

// A landing is prepared only on the unpublished Adventure candidate.
// Direct Adventure and ordinary Past continue to resume their saved positions.
export function prepareBrook(raw: string, target: Past) {
  const state = readPast(raw);
  const { data, world } = getSystems();
  const region = data.regions.get("frozen_brook");
  const cart = world.objects.get("brook_clawed_cart");
  if (
    !region ||
    !cart ||
    cart.regionId !== region.id ||
    state.status !== "playing" ||
    state.heroId !== target.heroId ||
    state.campLevel < region.entry.minCampLevel ||
    region.entry.gateId ||
    region.entry.requiredPickupIds.length
  )
    throw new Error("Frozen Brook unavailable");

  // Approach on the road immediately west of the cart, outside its footprint.
  const x = cart.x - world.tileSize;
  const y = cart.y;
  if (
    regionIdAt(world, x, y) !== region.id ||
    blockedAt(world, state.changesByObjectId, x, y, HERO_RADIUS)
  )
    throw new Error("Frozen Brook approach blocked");
  state.hero.x = x;
  state.hero.y = y;
  state.regionId = region.id;
  return encodeRun(state, Date.now(), true);
}
