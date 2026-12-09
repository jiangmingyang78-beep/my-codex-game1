import { adventureProgress, objectiveLine } from "@/core/ecs/hudObjective";
import type { RunState, Systems } from "@/core/types";
import { BEACON_SEAL_IDS } from "@/systems/world/dawn";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";

const hazardHelp: Record<string, string> = {
  slippery_ice:
    "Steer early on ice: you keep sliding after letting go. Use snow or paths to avoid sliding.",
  periodic_gale:
    "Gusts push you west. Stay inside a fire station’s light to avoid the push.",
  mirror_darkroom:
    "The room dims your light until enough mirror lamps are lit.",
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
  const rule = region?.environmentRule;
  const progress = adventureProgress(state, sys);
  const seals = progress.sealCount;
  const milestones = [
    { label: "Upgrade the campfire to Level 2", done: progress.campUpgraded },
    {
      label: "Open the Old Mill gate",
      done: progress.millGateOpen,
    },
    {
      label: `Recover Ember Seals (${seals}/${BEACON_SEAL_IDS.length})`,
      done: seals === BEACON_SEAL_IDS.length,
    },
    { label: "Light the Ridge Beacon", done: progress.beaconLit },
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
      hazard:
        rule?.type === "dense_fog_bog"
          ? `Outside firelight at night, fog drains torchlight ${Math.round((rule.fogLightDrainMult - 1) * 100)}% faster. Carry an Iron Lantern or Ember Lantern to cancel the fog penalty. Stay on paths to avoid bog slowdown.`
          : rule?.type === "explosive_barrels"
            ? `Resin barrels hit enemies within ${rule.blastRadiusTiles} tiles. Watch for burning ground.`
            : rule?.type === "low_pressure_storm"
              ? `Night torch drain outside firelight: ×${Number(evaluateRegionModifiers(state, sys).lightDrainMult.toFixed(4))} from this region with your current gear. A Fur Cloak or Heavy Wrought-Iron Helm reduces this multiplier.`
              : (hazardHelp[rule?.type ?? ""] ?? ""),
    },
    progress: { current: objectiveLine(state, sys, progress), milestones },
    notes,
  };
}

export type FieldJournal = ReturnType<typeof buildFieldJournal>;
