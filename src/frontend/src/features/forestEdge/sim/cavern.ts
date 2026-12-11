import { recordNote } from "./fieldNotes";
import { depositSeed } from "./nest";
import type { ForestState, Point } from "./state";
import { distance, near } from "./terrain";
import {
  type Layer,
  type WaterAction,
  geography,
  waterLayer,
} from "./waterState";

const { chamber: layout, habitat } = geography;
export type CavernDestination = Point & { name: string };

export function cavernDestinations(layer: Layer): CavernDestination[] {
  return layer === "low"
    ? [layout.low.entry, layout.shaft, layout.wood]
    : [layout.high.entry, layout.shelf];
}

export function shoreGates(state: ForestState): CavernDestination[] {
  return state.water.chamber.known
    ? [layout.low.bank, layout.high.bank]
    : [layout.low.bank];
}

export function gateStatus(
  state: ForestState,
  gate: Layer,
  arrivalDay: number,
) {
  const tide = waterLayer(arrivalDay);
  const { rope, roots } = state.water.chamber;
  if (gate === "low") return tide === "low" ? "Gate exposed" : "Arch flooded";
  return tide !== "high"
    ? "Float still low"
    : rope || roots
      ? "Well accessible"
      : "Need rope or roots";
}

export function cavernDawn(state: ForestState) {
  const { chamber } = state.water;
  if (chamber.visit && chamber.visit.layer !== waterLayer(state.day)) {
    chamber.visit = null;
    state.last +=
      " The water turned. You followed the safety line back to shore.";
  }
}

export function cavernActions(state: ForestState): WaterAction[] {
  const offered: WaterAction[] = [];
  const { chamber } = state.water;
  const add = (
    id: WaterAction["id"],
    label: string,
    run: () => void,
    priority?: number,
  ) => offered.push({ id, label, run, priority });
  const visit = chamber.visit;
  if (visit) {
    const close = (target: Point) => distance(visit.at, target) <= 1;
    if (close(layout[visit.layer].entry))
      add(
        "water-exit",
        "Follow the entrance back to shore",
        () => {
          chamber.visit = null;
          state.last = "You followed the passage back to dry land.";
        },
        9,
      );
    if (visit.layer === "low" && close(layout.shaft)) {
      add("water-read-shaft", "Examine the stone shaft", () => {
        state.last = chamber.rope
          ? "The rope is already tied. At high water, use the High-bank Well to reach the stone shelf."
          : "Two waterlines mark this shaft. You can fasten the old rope to a stone ring.";
      });
      if (!chamber.rope)
        add(
          "water-tie-shaft",
          "Tie the old well rope",
          () => {
            chamber.rope = true;
            chamber.known = true;
            state.last =
              "You tied the old well rope. At high water it will lead to the stone shelf.";
            recordNote(
              state,
              "well",
              layout.high.bank,
              "Well rope tied to the stone ring",
            );
          },
          6,
        );
    }
    if (visit.layer === "low" && !chamber.wood && close(layout.wood))
      add(
        "water-take-wood",
        `Gather bundled timber · ${layout.timber} wood`,
        () => {
          chamber.wood = true;
          state.wood += layout.timber;
          state.last = `You recovered ${layout.timber} wood from the exposed mud.`;
        },
        7,
      );
    if (visit.layer === "high" && !chamber.seeds && close(layout.shelf))
      add(
        "water-take-seeds",
        "Gather a lantern fern and fruit seeds",
        () => {
          chamber.seeds = true;
          state.herbs++;
          state.last =
            "You took a lantern fern and a packet of seeds to plant in South Hollow.";
          recordNote(
            state,
            "well",
            layout.high.bank,
            "Found a lantern fern on the high shelf",
          );
        },
        7,
      );
    return offered;
  }

  for (const layer of ["low", "high"] as const) {
    const { bank, entry } = layout[layer];
    if (!near(state, bank)) continue;
    add(`water-read-${layer}`, `Inspect the ${bank.name}`, () => {
      if (layer === "high") chamber.known = true;
      const tracks =
        layer === "high" &&
        chamber.wolfDay === state.day - 1 &&
        chamber.wolfDay > 0;
      const window =
        layer === "low"
          ? "The arch opens on water days 4–6."
          : "The float reaches the shelf on water days 7 and 1.";
      state.last = `${gateStatus(state, layer, state.day)}. ${window}${tracks ? " Fresh wolf prints cross the well." : ""}`;
      recordNote(state, layer === "low" ? "gate" : "well", bank, bank.name);
    });
    if (
      waterLayer(state.day) !== layer ||
      (layer === "high" && !chamber.rope && !chamber.roots)
    )
      continue;
    add(
      `water-enter-${layer}`,
      layer === "low"
        ? "Enter through the exposed arch"
        : chamber.rope
          ? "Descend the well with the rope"
          : "Descend the well by the willow roots",
      () => {
        state.player = { x: bank.x, y: bank.y };
        chamber.visit = { layer, at: { x: entry.x, y: entry.y } };
        state.last =
          layer === "low"
            ? "The receding water has exposed the mud floor beneath the stone arch."
            : "The water has lifted the float to the upper shelf. The mud floor is submerged.";
      },
      4,
    );
  }
  if (chamber.seeds && !chamber.planted && near(state, habitat.south)) {
    const patch = state.water.habitat.patches.south;
    const occupied = patch && patch.stage !== "spent" && patch.stage !== "lost";
    add(
      "water-plant-seeds",
      occupied
        ? "Plant the cavern seeds · South Hollow already has a living bush"
        : "Plant the cavern seeds in South Hollow",
      () => {
        chamber.planted = depositSeed(state, "south");
        state.last = chamber.planted
          ? "You planted the cavern seeds in damp soil."
          : "A living bush already grows here. You kept the cavern seeds.";
        if (chamber.planted)
          recordNote(
            state,
            "fruit-south",
            habitat.south,
            "Cavern seeds planted in South Hollow",
          );
      },
      8,
    );
  }
  return offered;
}
