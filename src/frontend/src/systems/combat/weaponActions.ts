import type { ContentFlags } from "@/core/features/flags";
import type { RunState, Systems } from "@/core/types";
import { wickInstance, wickItem } from "@/timeline/anchorHistory";
import { type Journal, progressOf } from "@/timeline/events";
import type { Command, Descent, Slot } from "@/timeline/types";
import { mechWeapon, migrationPath, previewIntents } from "./mechWeapons";

function freeSlot(world: Journal) {
  const { capacity, slots } = progressOf(world).relics;
  return ([0, 1, 2] as const).find((i) => i < capacity && !slots[i]);
}

export function pastTool(
  flags: ContentFlags,
  world: Journal,
  state: RunState,
  sys: Systems,
) {
  if (
    !flags.mechWeapon ||
    state.status !== "playing" ||
    progressOf(world).activeForm.era !== "past" ||
    !world.events.some((e) => e.kind === "past.knowledge_discovered")
  )
    return null;
  const range = sys.world.tileSize * sys.data.balance.hero.interactRangeTiles;
  const near = (key: string) => {
    const object = sys.world.objects.get(key);
    return (
      object &&
      Math.hypot(object.x - state.hero.x, object.y - state.hero.y) <= range
    );
  };
  if (
    near("old_mill_relay") &&
    !world.events.some((e) => e.kind === "past.silt_cleared")
  )
    return "canalHook" as const;
  const wick = mechWeapon(flags, "emberWick");
  if (
    wick?.id === "emberWick" &&
    near(wick.beaconId) &&
    !world.events.some((e) => e.kind === "past.wick_lit") &&
    progressOf(world).relics.slots[0] &&
    freeSlot(world) !== undefined
  )
    return wick.id;
  return null;
}

export function pastCommand(
  flags: ContentFlags,
  world: Journal,
  state: RunState,
  sys: Systems,
  intentId: string,
): Command | null {
  const weaponId = pastTool(flags, world, state, sys);
  const trip = world.events.findLast((e) => e.kind === "present.descent");
  if (!weaponId || !trip) return null;
  const request = {
    weaponId,
    kind: "use" as const,
    intentId,
    commandId: `mech:${intentId}:0`,
    worldId: world.worldId,
    txId: trip.commandId,
    parentEventId: trip.eventId,
  };
  const action = previewIntents(flags, world, [request])?.[0];
  if (!action) return null;
  return {
    kind: action.verb === "mend" ? "past.silt_cleared" : "past.wick_lit",
    commandId: action.commandId,
    worldId: world.worldId,
    parentEventId: trip.eventId,
    presentDay: trip.presentDay,
    zone: "valley",
  };
}

export function wickReturn(world: Journal, request: Descent): Descent {
  if (request.route.activeForm.era !== "past") return request;
  const trip = world.events.findLast((e) => e.kind === "present.descent");
  if (
    !trip ||
    !world.events.some(
      (e) => e.kind === "past.wick_lit" && e.parentEventId === trip.eventId,
    )
  )
    return request;
  const slot: Slot | undefined = freeSlot(world);
  if (slot === undefined || request.relic) throw new Error("occupied slot");
  return {
    ...request,
    relic: {
      txId: request.txId,
      kind: "acquire",
      slot,
      instanceId: wickInstance,
      itemId: wickItem,
    },
  };
}

export function nightPath(flags: ContentFlags, world: Journal, night: boolean) {
  const wick = mechWeapon(flags, "emberWick");
  if (
    wick?.id !== "emberWick" ||
    !world.events.some((e) => e.kind === "present.wick_confirmed")
  )
    return null;
  return migrationPath(flags, world, night, wick.token.tag);
}
