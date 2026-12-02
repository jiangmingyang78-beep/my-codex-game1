import type { RunState, Systems } from "@/core/types";
import { BEACON_SEAL_IDS, countBeaconSeals } from "@/systems/world/beacon";
import { objectiveLine } from "./objective";

const hazardHelp: Record<string, string> = {
  slippery_ice: "Ice carries your momentum after you let go. Steer early.",
  dense_fog_bog:
    "Bog tiles slow you down. A lantern prevents the fog from draining extra torchlight at night.",
  periodic_gale:
    "Gusts push you outside firelight and shrink the light around you. Shelter near a fire when the wind rises.",
  low_pressure_storm:
    "The cold storm drains torchlight faster at night. Cold-resistant gear helps.",
  mirror_darkroom:
    "The room dims your light until enough mirror lamps are lit.",
  explosive_barrels:
    "Resin barrels ignite their surroundings. Give them space.",
};

export function buildFieldJournal(
  state: RunState,
  sys: Systems,
  noteIds: readonly string[],
) {
  const { data } = sys;
  type JournalItem = { id: string; name: string; count: number };
  const supplies: JournalItem[] = [];
  const materials: JournalItem[] = [];
  const equipment: JournalItem[] = [];
  const questItems: JournalItem[] = [];
  for (const { id, name, type } of data.itemList) {
    const count = state.inventory[id];
    if (!(count > 0)) continue;
    switch (type) {
      case "food":
      case "medicine":
      case "consumable":
        supplies.push({ id, name, count });
        break;
      case "material":
      case "camp_kit":
        materials.push({ id, name, count });
        break;
      case "equipment":
        equipment.push({ id, name, count });
        break;
      case "quest":
        questItems.push({ id, name, count });
        break;
    }
  }
  const inventory = [
    { name: "Supplies", items: supplies },
    { name: "Materials", items: materials },
    { name: "Equipment", items: equipment },
    { name: "Quest items", items: questItems },
  ].filter((group) => group.items.length > 0);
  const region = data.regions.get(state.regionId);
  const millGate = data.regions.get("old_mill")?.entry.gateId;
  const seals = countBeaconSeals(state);
  const milestones = [
    { label: "Upgrade the campfire to Level 2", done: state.campLevel >= 2 },
    {
      label: "Open the Old Mill gate",
      done: Boolean(millGate && state.changesByObjectId[millGate]?.opened),
    },
    {
      label: `Recover Ember Seals (${seals}/${BEACON_SEAL_IDS.length})`,
      done: seals === BEACON_SEAL_IDS.length,
    },
    { label: "Light the Ridge Beacon", done: state.status === "won" },
  ];
  const notes = noteIds.flatMap((id) => {
    const note = data.lore.campNotes[id];
    return note ? [{ id, ...note }] : [];
  });
  return {
    inventory,
    location: {
      name: region?.name ?? state.regionId,
      description: data.lore.regionToasts[state.regionId] ?? "",
      hazard: region?.environmentRule
        ? (hazardHelp[region.environmentRule.type] ?? "")
        : "",
    },
    progress: { current: objectiveLine(state, sys), milestones },
    notes,
  };
}

export type FieldJournal = ReturnType<typeof buildFieldJournal>;
