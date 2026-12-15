import { adventureProgress, objectiveLine } from "@/core/ecs/hudObjective";
import type { RunState, Systems } from "@/core/types";
import { BEACON_SEAL_IDS } from "@/systems/world/dawn";
import {
  evaluateRegionModifiers,
  litMirrorLamps,
} from "@/systems/world/regionModifiers";

const hazardHelp: Record<string, string> = {
  slippery_ice:
    "Steer early on ice: you keep sliding after letting go. Use snow or paths to avoid sliding.",
  periodic_gale:
    "Gusts push you west. Stay inside a fire station’s light to avoid the push.",
};

function fogHazard(state: RunState, sys: Systems, multiplier: number) {
  const protectedByLantern =
    evaluateRegionModifiers(state, sys).lightDrainMult === 1;
  const torch = protectedByLantern
    ? "Your lantern cancels the extra night torch drain from fog."
    : `Outside firelight at night, fog drains torchlight ${Math.round((multiplier - 1) * 100)}% faster. Carry an Iron Lantern or Ember Lantern to cancel the fog penalty.`;
  return `${torch} Stay on paths to avoid bog slowdown.`;
}

function mirrorHazard(state: RunState, sys: Systems, required: number) {
  const lit = Math.min(litMirrorLamps(state, sys), required);
  const remaining = required - lit;
  const status = remaining
    ? `Light the remaining ${remaining === 1 ? "lamp" : "lamps"} to see farther.`
    : "Your light reaches farther here.";
  return `${lit} of ${required} mirror lamps lit. ${status}`;
}

export function buildFieldJournal(
  state: RunState,
  sys: Systems,
  noteIds: readonly string[],
) {
  const { data } = sys;
  type JournalItem = {
    id: string;
    name: string;
    count: number;
    maxStack: number;
  };
  let supplies: JournalItem[] | undefined;
  let materials: JournalItem[] | undefined;
  let equipment: JournalItem[] | undefined;
  let questItems: JournalItem[] | undefined;
  for (const { id, name, type, maxStack } of data.itemList) {
    const count = state.inventory[id];
    if (!(count > 0)) continue;
    switch (type) {
      case "food":
      case "medicine":
      case "consumable":
        supplies ??= [];
        supplies.push({ id, name, count, maxStack });
        break;
      case "material":
      case "camp_kit":
        materials ??= [];
        materials.push({ id, name, count, maxStack });
        break;
      case "equipment":
        equipment ??= [];
        equipment.push({ id, name, count, maxStack });
        break;
      case "quest":
        questItems ??= [];
        questItems.push({ id, name, count, maxStack });
        break;
    }
  }
  const inventory: { name: string; items: JournalItem[] }[] = [];
  if (supplies) inventory.push({ name: "Supplies", items: supplies });
  if (materials) inventory.push({ name: "Materials", items: materials });
  if (equipment) inventory.push({ name: "Equipment", items: equipment });
  if (questItems) inventory.push({ name: "Quest items", items: questItems });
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
  let description = data.lore.regionToasts[state.regionId] ?? "";
  if (rule?.type === "periodic_gale") {
    const phase = state.elapsedSec % rule.intervalSec;
    const gustStart = rule.intervalSec - rule.durationSec;
    const gust =
      phase < gustStart
        ? `Next gust in ${Math.ceil(gustStart - phase)} s.`
        : `Gust underway · ends in ${Math.ceil(rule.intervalSec - phase)} s.`;
    description = description ? `${description} ${gust}` : gust;
  }
  return {
    inventory,
    location: {
      name: region?.name ?? state.regionId,
      description,
      hazard:
        rule?.type === "dense_fog_bog"
          ? fogHazard(state, sys, rule.fogLightDrainMult)
          : rule?.type === "explosive_barrels"
            ? `Resin barrels hit enemies within ${rule.blastRadiusTiles} tiles. Watch for burning ground.`
            : rule?.type === "low_pressure_storm"
              ? `Night torch drain outside firelight: ×${Number(evaluateRegionModifiers(state, sys).lightDrainMult.toFixed(4))} from this region with your current gear. A Fur Cloak or Heavy Wrought-Iron Helm reduces this multiplier.`
              : rule?.type === "mirror_darkroom"
                ? mirrorHazard(state, sys, rule.requiredLamps)
                : (hazardHelp[rule?.type ?? ""] ?? ""),
    },
    progress: { current: objectiveLine(state, sys, progress), milestones },
    notes,
  };
}

export type FieldJournal = ReturnType<typeof buildFieldJournal>;
