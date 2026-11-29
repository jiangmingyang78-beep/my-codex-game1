import { type RunState, type Systems, itemName } from "@/core";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/beacon";
import { gateAccess } from "@/systems/world/interact";

export function interactionGuidance(
  kind: string,
  itemId: string | undefined,
  id: string,
  state: RunState,
  sys: Systems,
): string | null {
  switch (kind) {
    case "campfire":
      return "E Campfire: craft and upgrade";
    case "node":
      return `E Collect ${itemName(sys.data, itemId ?? "")}`;
    case "gate": {
      if (state.changesByObjectId[id]?.opened) return null;
      const access = gateAccess(state, sys, id);
      if (!access) return "E Open the gate";
      if (!access.campReady)
        return `E ${access.region.name} gate: requires Campfire Lv. ${access.minCampLevel}`;
      if (access.sealsOwned < access.sealsRequired)
        return `E ${access.region.name} gate: Ember Seals ${access.sealsOwned}/${access.sealsRequired}`;
      return `E Open the ${access.region.name} gate`;
    }
    case "beacon": {
      if (state.changesByObjectId[id]?.lit) return null;
      const have = countBeaconSeals(state);
      return have < BEACON_SEAL_IDS.length
        ? `E Ridge Beacon: Ember Seals ${have}/${BEACON_SEAL_IDS.length}`
        : "E Light the Ridge Beacon";
    }
    case "relay_socket":
      if (state.changesByObjectId[id]?.lit) return null;
      return (state.inventory.relay_kit ?? 0) > 0
        ? "E Light the fire station"
        : "E Fire station: requires a Relay Brazier";
    case "story_prop":
      return "E Inspect the relic";
    case "explosive_barrel":
      return state.changesByObjectId[id]?.opened
        ? null
        : "E / Attack Detonate the resin barrel";
    case "mirror_lamp":
      return state.changesByObjectId[id]?.lit
        ? null
        : "E Light the brass mirror lamp";
    default:
      return null;
  }
}
