import { assessHarvest, objectAttributes } from "@/core/elementAttributes";
import { EVT, makeEvent } from "@/core/events";
import { simFeatures } from "@/core/features/featureRegistry";
import { itemName } from "@/core/gameData";
import { reasonMessage } from "@/core/messages";
import type { ActionResult, GameEvent, RunState, Systems } from "@/core/types";
import { chargedInkRift, harvestInkRift } from "@/features/ink/sim/inkRift";
import { discoverRecipes } from "@/systems/recipeBook";
import { breakNearbyCrystal } from "../combat/chemistryCrystal";
import { addItem, removeItems } from "../inventory";
import { obstaclesChanged } from "./collision";
import { gateAccess, materialFor, recordHarvest } from "./dawn";
import { igniteBeacon, igniteMirrorLamp, refused } from "./interactionReceipts";
import { detonateResinBarrel } from "./regionEffects";
import { appearanceChanged } from "./worldTypes";
import type { WorldObject } from "./worldTypes";

export function nearestInteractable(
  state: RunState,
  sys: Systems,
): WorldObject | null {
  const range = sys.data.balance.hero.interactRangeTiles * sys.data.tileSize;
  let best: WorldObject | null = null;
  let bestD = range;
  const { x, y } = state.hero;
  for (const o of sys.world.objectList) {
    if (o.kind === "oil_barrel") continue;
    const dx = o.x - x;
    const dy = o.y - y;
    if (Math.abs(dx) > bestD || Math.abs(dy) > bestD) continue;
    const change = state.changesByObjectId[o.id];
    if (o.kind === "node" && change?.gathered) continue;
    if ((o.kind === "gate" || o.kind === "explosive_barrel") && change?.opened)
      continue;
    if (
      (o.kind === "mirror_lamp" ||
        o.kind === "relay_socket" ||
        o.kind === "beacon") &&
      change?.lit
    )
      continue;
    const d = Math.hypot(dx, dy);
    if (d <= bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

function gather(state: RunState, sys: Systems, o: WorldObject): ActionResult {
  if (!assessHarvest("hand", objectAttributes(o.kind, o.itemId)).allowed)
    return refused(o, EVT.interactRefused, "tool_too_weak");
  const change = state.changesByObjectId[o.id];
  if (change?.gathered)
    return refused(o, EVT.interactRefused, "already_gathered");
  const itemId = o.itemId ?? "";
  const count = o.yield ?? 1;
  if (!addItem(sys.data, state.inventory, itemId, count)) {
    return refused(o, EVT.pickupRefused, "inventory_full", { itemId });
  }
  recordHarvest(state, o);
  appearanceChanged(state);
  state.changesByObjectId[o.id] = { ...change, gathered: true };
  state.elements.terrainChanged(
    Math.floor(o.x / sys.world.tileSize),
    Math.floor(o.y / sys.world.tileSize),
  );
  const events: GameEvent[] = [
    makeEvent(EVT.collected, o.x, o.y, {
      objectId: o.id,
      itemId,
      count,
      material: materialFor(itemId),
      finished: true,
    }),
    makeEvent(EVT.itemPicked, o.x, o.y, { itemId, count }),
  ];
  discoverRecipes(state, sys, events);
  return { ok: true, events };
}

function openGate(state: RunState, sys: Systems, o: WorldObject): ActionResult {
  const access = gateAccess(state, sys, o.id);
  if (!access) return refused(o, EVT.gateRefused, "nothing_nearby");
  if (state.changesByObjectId[o.id]?.opened)
    return { ok: true, reason: "already_open", events: [] };
  if (!access.campReady) {
    return refused(o, EVT.gateRefused, "camp_level_too_low", {
      need: access.minCampLevel,
    });
  }
  if (access.sealsOwned < access.sealsRequired) {
    return refused(o, EVT.gateRefused, "missing_seal", {
      sealsOwned: access.sealsOwned,
      sealsRequired: access.sealsRequired,
    });
  }
  obstaclesChanged(state);
  appearanceChanged(state);
  state.changesByObjectId[o.id] = {
    ...state.changesByObjectId[o.id],
    opened: true,
  };
  state.elements.terrainChanged(
    Math.floor(o.x / sys.world.tileSize),
    Math.floor(o.y / sys.world.tileSize),
  );
  return {
    ok: true,
    events: [
      makeEvent(EVT.gateOpened, o.x, o.y, {
        objectId: o.id,
        regionId: access.region.id,
      }),
    ],
  };
}

function igniteRelay(
  state: RunState,
  sys: Systems,
  o: WorldObject,
): ActionResult {
  if (state.changesByObjectId[o.id]?.lit)
    return refused(o, EVT.interactRefused, "already_lit");
  if (!removeItems(state.inventory, { relay_kit: 1 }))
    return refused(o, EVT.interactRefused, "no_relay_kit");
  state.changesByObjectId[o.id] = {
    ...state.changesByObjectId[o.id],
    lit: true,
  };
  const events = [
    makeEvent(EVT.campLit, o.x, o.y, { objectId: o.id, count: 6 }),
  ];
  discoverRecipes(state, sys, events);
  return { ok: true, events };
}

function inspectStoryProp(
  state: RunState,
  sys: Systems,
  o: WorldObject,
): ActionResult {
  const events: GameEvent[] = [];
  if (o.storyToast) {
    events.push(
      makeEvent(EVT.notice, o.x, o.y, {
        objectId: o.id,
        message: o.storyToast,
        unlockNoteId: o.unlockNoteId,
      }),
    );
  }
  if (o.itemId && o.pickupId && !state.collectedPickups.includes(o.pickupId)) {
    const count = o.yield ?? 1;
    if (addItem(sys.data, state.inventory, o.itemId, count)) {
      discoverRecipes(state, sys, events);
      state.collectedPickups.push(o.pickupId);
      events.push(
        makeEvent(EVT.itemPicked, o.x, o.y, {
          itemId: o.itemId,
          count,
          pickupId: o.pickupId,
        }),
      );
    } else {
      events.push(
        makeEvent(EVT.pickupRefused, o.x, o.y, {
          itemId: o.itemId,
          reason: "inventory_full",
          message: `Make room for ${itemName(sys.data, o.itemId)} ×${count}, then inspect again.`,
        }),
      );
    }
  }
  return { ok: true, events };
}

/**
 * Interacts with a target id, or the nearest interactable when omitted.
 * Gathering, opening the gate (camp level gate with a text reason), lighting the relay
 * brazier permanently, or opening the campfire crafting panel (`ui.open_craft`).
 */
export function interact(
  state: RunState,
  sys: Systems,
  targetId?: string,
): ActionResult {
  if (!targetId && chargedInkRift(state, sys)) {
    const charged = harvestInkRift(state, sys);
    if (charged) return charged;
  }
  const o = targetId
    ? (sys.world.objects.get(targetId) ?? null)
    : nearestInteractable(state, sys);
  if (!o) {
    const events: GameEvent[] = [];
    if (
      !targetId &&
      breakNearbyCrystal(
        state,
        sys,
        sys.data.balance.hero.interactRangeTiles * sys.world.tileSize,
        events,
      )
    )
      return { ok: true, events };
    const feature = targetId ? null : simFeatures.interact(state, sys);
    if (feature) return feature;
    const { hero } = state;
    return {
      ok: false,
      reason: "nothing_nearby",
      events: [
        makeEvent(EVT.interactRefused, hero.x, hero.y, {
          reason: "nothing_nearby",
          message: reasonMessage("nothing_nearby"),
        }),
      ],
    };
  }
  switch (o.kind) {
    case "node":
      return gather(state, sys, o);
    case "gate":
      return openGate(state, sys, o);
    case "relay_socket":
      return igniteRelay(state, sys, o);
    case "beacon":
      return igniteBeacon(state, sys, o);
    case "story_prop":
      return inspectStoryProp(state, sys, o);
    case "explosive_barrel": {
      const events: GameEvent[] = [];
      detonateResinBarrel(state, sys, o.id, events);
      return { ok: events.length > 0, events };
    }
    case "mirror_lamp":
      return igniteMirrorLamp(state, o);
    default:
      return {
        ok: true,
        events: [makeEvent(EVT.openCraft, o.x, o.y, { stationId: o.id })],
      };
  }
}
