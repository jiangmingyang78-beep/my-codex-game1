import { type RunState, type Systems, itemName } from "@/core";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/beacon";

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
  if (sealCount === BEACON_SEAL_IDS.length)
    return `Objective: Reach the east end of the ridge and light the beacon  ·  ${seals}`;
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
  if (state.seals.includes("old_mill_ember_seal"))
    return `Objective: Head east through the woods and defeat the Summit Pyre Warden  ·  ${seals}`;
  if ((state.inventory.iron_spear ?? 0) < 1)
    return `Objective: Mine and smelt iron outside the mill, then forge an Iron Spear before facing the Overseer  ·  ${seals}`;
  return `Objective: Defeat the Old Mill Overseer and recover the Ember Seal  ·  ${seals}`;
}
