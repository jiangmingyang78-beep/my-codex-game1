import { type ForestState, freshForest } from "./state";
import { type LegacyKind, geography, woodlandMatureGrowth } from "./waterState";

const { habitat, shore } = geography;
const options = {
  "nursery-north": {
    label: "North gravel shoal reed nursery",
    at: shore.north.bank,
    hint: "On day 7, the old nursery can catch young snails from the south shoal.",
  },
  "nursery-south": {
    label: "South reed point nursery",
    at: shore.south.bank,
    hint: "On day 7, the old nursery can catch young snails from the north shoal.",
  },
  "fruit-north": {
    label: "North Slope fruit bushes",
    at: habitat.north,
    hint: "On day 2, the first fruit birds head for the old roots on the slope.",
  },
  "fruit-south": {
    label: "South Hollow fruit bushes",
    at: habitat.south,
    hint: "On day 2, the first fruit birds head for the old roots in the hollow.",
  },
  grove: {
    label: "North Slope woodland",
    at: habitat.north,
    hint: "On the first night, deer skirt the old trees and pass through South Meadow.",
  },
} satisfies Record<
  LegacyKind,
  { label: string; at: { x: number; y: number }; hint: string }
>;

export function woodlandLegacyDawnsNeeded(state: ForestState) {
  return woodlandMatureGrowth - state.water.habitat.growth;
}

export function legacyOptions(state: ForestState) {
  if (state.day < geography.inheritDay || state.water.chamber.visit) return [];
  const { pools, habitat: plants } = state.water;
  const fruit = (side: "north" | "south") =>
    ["fruit", "spent"].includes(plants.patches[side]?.stage ?? "");
  const eligible: Record<LegacyKind, boolean> = {
    "nursery-north": pools.north.nursery,
    "nursery-south": pools.south.nursery,
    "fruit-north": fruit("north"),
    "fruit-south": fruit("south"),
    grove: woodlandLegacyDawnsNeeded(state) === 0,
  };
  return (Object.keys(options) as LegacyKind[])
    .filter((id) => eligible[id])
    .map((id) => ({ id, ...options[id] }));
}

export function startWithLegacy(
  state: ForestState,
  kind: string,
  noteId: string,
) {
  const option = legacyOptions(state).find(({ id }) => id === kind);
  if (!option) return null;
  const previous = Object.hasOwn(state.water.notes, noteId)
    ? state.water.notes[noteId]
    : null;
  const note = previous ?? {
    at: option.at,
    label: option.label,
    day: state.day,
    minute: state.minute,
  };
  const next = freshForest();
  const { water } = next;
  water.legacy = {
    kind: option.id,
    originDay: state.day,
    note: structuredClone(note),
  };
  switch (option.id) {
    case "grove":
      water.habitat.growth = woodlandMatureGrowth;
      break;
    case "nursery-north":
    case "nursery-south":
      water.pools[option.id === "nursery-north" ? "north" : "south"].nursery =
        true;
      break;
    case "fruit-north":
    case "fruit-south":
      water.habitat.patches[option.id === "fruit-north" ? "north" : "south"] = {
        day: 1,
        stage: "sprout",
      };
      water.habitat.reserve = true;
      water.habitat.ripeOn = 4;
      break;
  }
  next.last = `The last expedition left ${option.label} and a field map. ${option.hint}`;
  return next;
}
