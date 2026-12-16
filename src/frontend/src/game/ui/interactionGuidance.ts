import { liveWorld } from "@/adapters/liveWorld";
import { cellarId, hasBlueprint } from "@/adapters/pastAnchor";
import { type RunState, type Systems, itemName } from "@/core";
import { maxCampLevel } from "@/systems/crafting";
import { isEternalRun } from "@/systems/eternal/eternalRuntime";
import {
  BEACON_SEAL_IDS,
  countBeaconSeals,
  gateAccess,
} from "@/systems/world/dawn";
import { pastText } from "../world/pastAnchorText";

const campLevelCaps = new WeakMap<Systems["data"], number>();

function campfireGuidance(state: RunState, sys: Systems): string {
  if (isEternalRun(state)) return "Arena campfire: craft";
  let cap = campLevelCaps.get(sys.data);
  if (cap === undefined) {
    cap = maxCampLevel(sys);
    campLevelCaps.set(sys.data, cap);
  }
  return state.campLevel >= cap
    ? "Max-level campfire: craft"
    : "Campfire: craft and upgrade";
}

function action(text: string, key = "E") {
  return { key, text };
}

export function interactionGuidance(
  kind: string,
  itemId: string | undefined,
  id: string,
  state: RunState,
  sys: Systems,
): ReturnType<typeof action> | null {
  switch (kind) {
    case "campfire":
      return action(campfireGuidance(state, sys));
    case "node":
      return action(`Collect ${itemName(sys.data, itemId ?? "")}`);
    case "gate": {
      if (state.changesByObjectId[id]?.opened) return null;
      const access = gateAccess(state, sys, id);
      if (!access) return action("Open the gate");
      if (!access.campReady)
        return action(
          `${access.region.name} gate: requires Campfire Lv. ${access.minCampLevel}`,
        );
      if (access.sealsOwned < access.sealsRequired)
        return action(
          `${access.region.name} gate: Ember Seals ${access.sealsOwned}/${access.sealsRequired}`,
        );
      return action(`Open the ${access.region.name} gate`);
    }
    case "beacon": {
      if (state.changesByObjectId[id]?.lit) return null;
      const have = countBeaconSeals(state);
      return have < BEACON_SEAL_IDS.length
        ? action(`Ridge Beacon: Ember Seals ${have}/${BEACON_SEAL_IDS.length}`)
        : action("Light the Ridge Beacon");
    }
    case "relay_socket":
      if (state.changesByObjectId[id]?.lit) return null;
      return (state.inventory.relay_kit ?? 0) > 0
        ? action("Light the fire station")
        : action("Fire station: craft a Relay Brazier at the main campfire");
    case "story_prop":
      if (
        id === cellarId &&
        liveWorld?.form.era === "past" &&
        liveWorld.current
      )
        return action(
          hasBlueprint(liveWorld.current.events)
            ? pastText.recorded
            : pastText.inspect,
        );
      return action("Inspect the relic");
    case "explosive_barrel":
      return state.changesByObjectId[id]?.opened
        ? null
        : action("Detonate the resin barrel", "E / Attack");
    case "mirror_lamp":
      return state.changesByObjectId[id]?.lit
        ? null
        : action("Light the brass mirror lamp");
    default:
      return null;
  }
}
