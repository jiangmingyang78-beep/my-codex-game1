import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import type { RunState, Systems } from "@/core/types";
import { rules } from "../runtimeRules";
import { appearanceChanged } from "./worldTypes";
import type { WorldObject } from "./worldTypes";
type Node = WorldObject & {
  renewalLimit?: number;
  respawnCooldownSec?: number;
};
const key = (id: string) => `renewal-clock:${id}`;
const cooldown = (o: Node) =>
  o.respawnCooldownSec ?? rules.resources?.cooldownSec;
function canRenew(sys: Systems, o: Node, renewals?: number) {
  return (
    (o.renewable ||
      sys.data.worldObjects.renewableWoodNodeIds.includes(o.id)) &&
    !(
      (renewals ?? 0) >=
      (o.renewalLimit ??
        rules.resources?.renewalLimit ??
        Number.POSITIVE_INFINITY)
    )
  );
}

export function resourceRegrowth(sys: Systems, o: Node, renewals?: number) {
  if (!canRenew(sys, o, renewals)) return "none";
  return cooldown(o) === undefined ? "dawn" : "timed";
}

function stampRenewalClock(state: RunState, clockKey: string) {
  state.changesByObjectId[clockKey] = {
    renewals: Math.round(state.elapsedSec * 1000),
  };
}

export function recordHarvest(state: RunState, o: Node) {
  if (cooldown(o) !== undefined) stampRenewalClock(state, key(o.id));
}
function renew(state: RunState, sys: Systems, o: Node, dawn: boolean) {
  if (
    simFeatures.modify(
      state,
      ATTR.growth,
      1,
      sys,
      Math.floor(o.x / sys.world.tileSize),
      Math.floor(o.y / sys.world.tileSize),
    ) === 0
  )
    return false;
  const c = state.changesByObjectId[o.id];
  if (!c?.gathered || !canRenew(sys, o, c.renewals)) return false;
  const sec = cooldown(o);
  if (sec === undefined) {
    if (!dawn) return false;
  } else {
    const clockKey = key(o.id);
    const clock = state.changesByObjectId[clockKey];
    if (!clock) {
      stampRenewalClock(state, clockKey);
      return false;
    }
    if (state.elapsedSec - (clock.renewals ?? 0) / 1000 < sec) return false;
    delete state.changesByObjectId[clockKey];
  }
  appearanceChanged(state);
  state.changesByObjectId[o.id] = {
    ...c,
    gathered: false,
    renewals: (c.renewals ?? 0) + 1,
  };
  return true;
}
const timedNodes = new WeakMap<
  Systems["world"],
  { global: boolean; nodes: WorldObject[] }
>();
export function renewTimed(state: RunState, sys: Systems) {
  const global = rules.resources?.cooldownSec !== undefined;
  let cached = timedNodes.get(sys.world);
  if (!cached || cached.global !== global) {
    const nodes = sys.world.objectList.filter(
      (o) => o.kind === "node" && cooldown(o) !== undefined,
    );
    cached = { global, nodes };
    timedNodes.set(sys.world, cached);
  }
  for (const o of cached.nodes) renew(state, sys, o, false);
}
export function renewAtDawn(state: RunState, sys: Systems) {
  let count = 0;
  for (const o of sys.world.objectList)
    if (o.kind === "node" && renew(state, sys, o, true)) count++;
  return count;
}

export const BEACON_SEAL_IDS = [
  "old_mill_ember_seal",
  "summit_ember_seal",
] as const;

export function countBeaconSeals(state: RunState): number {
  let count = 0;
  for (const id of BEACON_SEAL_IDS) {
    if (state.seals.includes(id)) count++;
  }
  return count;
}

/** Shared by the gate action and its pre-action prompt. */
export function gateAccess(state: RunState, sys: Systems, id: string) {
  const region = sys.data.regionList.find((r) => r.entry.gateId === id);
  if (!region) return null;
  const required = region.entry.requiredPickupIds;
  let sealsOwned = 0;
  for (const id of required) {
    if (state.seals.includes(id)) sealsOwned++;
  }
  return {
    region,
    minCampLevel: region.entry.minCampLevel,
    campReady: state.campLevel >= region.entry.minCampLevel,
    sealsRequired: required.length,
    sealsOwned,
  };
}

/** Particle material kind for the `resource.collected` event, independent of the item id. */
const MATERIAL_BY_ITEM: Record<
  string,
  "wood" | "stone" | "plant" | "water" | "dust"
> = {
  wood: "wood",
  stone: "stone",
  ore: "stone",
  fiber: "plant",
  berry: "plant",
  frostcap: "plant",
};

export function materialFor(
  itemId: string,
): "wood" | "stone" | "plant" | "water" | "dust" {
  return MATERIAL_BY_ITEM[itemId] ?? "dust";
}
