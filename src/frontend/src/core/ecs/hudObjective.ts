import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/dawn";
import { itemName } from "../gameData";
import type { RunState, Systems } from "../types";

export function adventureProgress(state: RunState, sys: Systems) {
  const millGate = sys.data.regions.get("old_mill")?.entry.gateId;
  return {
    campUpgraded: state.campLevel >= 2,
    millGateOpen:
      !!millGate && state.changesByObjectId[millGate]?.opened === true,
    sealCount: countBeaconSeals(state),
    beaconLit: state.status === "won",
  };
}

/** Current objective derived from run progress, including the seal count. */
export function objectiveLine(
  state: RunState,
  sys: Systems,
  progress = adventureProgress(state, sys),
): string {
  const { sealCount } = progress;
  const seals = `Ember Seal ${sealCount}/${BEACON_SEAL_IDS.length}`;
  if (sealCount === BEACON_SEAL_IDS.length) {
    const entry = sys.data.regions.get("beacon")?.entry;
    if (
      entry?.gateId &&
      !state.changesByObjectId[entry.gateId]?.opened &&
      state.campLevel < entry.minCampLevel
    ) {
      return `Objective: Upgrade the Campfire to Level ${entry.minCampLevel} to open the Ridge Beacon gate  ·  ${seals}`;
    }
    return `Objective: Reach the east end of the ridge and light the beacon  ·  ${seals}`;
  }
  const [millSeal, summitSeal] = BEACON_SEAL_IDS;
  if (state.groundLoot[millSeal]?.itemId === "ember_seal")
    return `Objective: Pick up the Old Mill Overseer's dropped Ember Seal  ·  ${seals}`;
  if (state.groundLoot[summitSeal]?.itemId === "ember_seal")
    return `Objective: Pick up the Summit Pyre Warden's dropped Ember Seal  ·  ${seals}`;
  if (!progress.campUpgraded) {
    const upgrade = sys.data.recipes.get("raise_camp_2");
    if (upgrade) {
      const materials = Object.entries(upgrade.inputs);
      if (materials.every(([id, need]) => (state.inventory[id] ?? 0) >= need))
        return `Objective: Return to the campfire and upgrade it to Level 2. Materials ready. ${seals}`;
      const progress = materials
        .map(
          ([id, need]) =>
            `${itemName(sys.data, id)} ${state.inventory[id] ?? 0}/${need}`,
        )
        .join(", ");
      return `Objective: Gather materials for Campfire Level 2: ${progress}. ${seals}`;
    }
    return `Objective: Gather wood and stone and upgrade the campfire to Level 2  ·  ${seals}`;
  }
  if (!progress.millGateOpen)
    return `Objective: Head east to the Old Mill and open its gate  ·  ${seals}`;
  if (state.seals.includes(millSeal))
    return `Objective: Head east through the woods and defeat the Summit Pyre Warden  ·  ${seals}`;
  if ((state.inventory.iron_spear ?? 0) < 1)
    return `Objective: Mine and smelt iron outside the mill, then forge an Iron Spear before facing the Overseer  ·  ${seals}`;
  return `Objective: Defeat the Old Mill Overseer and recover the Ember Seal  ·  ${seals}`;
}
