import { timeOfDay } from "../timeOfDay";
import { recordNote } from "./fieldNotes";
import { type ForestState, balance } from "./state";
import { near } from "./terrain";
import {
  type Shore,
  type WaterAction,
  geography,
  shores,
  waterDay,
} from "./waterState";

const timing = geography.nest;
const landing = timeOfDay(timing.landing);

function nextVoyageDay(day: number, side: Shore) {
  const start = side === "north" ? geography.returnDay : 1;
  const cycle = geography.cycle.length;
  // Once today's dawn has passed, loosening the rope cannot start its voyage.
  return day + ((start - waterDay(day) + cycle - 1) % cycle) + 1;
}

const departureNotice = (day: number, side: Shore) =>
  `The island will drift ${side === "north" ? "south" : "north"} at dawn on Day ${nextVoyageDay(day, side)}.`;

export function nestDawn(state: ForestState) {
  const { nest } = state.water;
  const marker = waterDay(state.day);
  nest.flight = null;
  if (
    !nest.bound &&
    ((marker === geography.returnDay && nest.berth === "north") ||
      (marker === 1 && nest.berth === "south"))
  ) {
    nest.voyage = {
      day: state.day,
      side: nest.berth === "north" ? "south" : "north",
    };
  } else if (marker === 1) {
    nest.flight = { day: state.day, side: nest.berth };
  }
}

export function nestClock(state: ForestState, before: number) {
  const { nest } = state.water;
  if (nest.voyage && state.minute >= timing.landing) {
    nest.berth = nest.voyage.side;
    nest.voyage = null;
    nest.bound = true;
    state.last = "The willow island has tied up at its new mooring.";
  }
  if (nest.flight && before < timing.seed && state.minute >= timing.seed)
    depositSeed(state, nest.flight.side);
}

export function depositSeed(state: ForestState, side: Shore) {
  const patch = state.water.habitat.patches[side];
  if (patch && patch.stage !== "lost" && patch.stage !== "spent") return false;
  state.water.habitat.patches[side] = { day: state.day, stage: "seed" };
  return true;
}

export function islandPosition(state: ForestState) {
  const { nest } = state.water;
  const start = geography.shore[nest.berth].island;
  if (!nest.voyage) return start;
  const end = geography.shore[nest.voyage.side].island;
  const progress =
    (state.minute - balance.dawn) / (timing.landing - balance.dawn);
  return {
    x: start.x + Math.sin(progress * Math.PI) * 0.65,
    y: start.y + (end.y - start.y) * progress,
  };
}

export function nestActions(
  state: ForestState,
  waitTo: (minute: number) => void,
): WaterAction[] {
  const side = shores.find((id) => near(state, geography.shore[id].bank));
  if (!side) return [];
  const { nest, chamber } = state.water;
  const { bank } = geography.shore[side];
  const noteId = `mooring-${side}`;
  const actions: WaterAction[] = [
    {
      id: "water-read-mooring",
      label: "Inspect the mooring and willow island",
      run: () => {
        const label =
          nest.voyage?.side === side
            ? "The island is drifting toward this mooring."
            : nest.berth !== side || nest.voyage
              ? "The mooring is empty. An old waterline circles the post."
              : nest.bound
                ? "The willow island is tied to this post."
                : departureNotice(state.day, side);
        state.last = nest.voyage
          ? nest.voyage.side === side
            ? `${label} It docks here at ${landing}.`
            : `The island is drifting toward ${geography.shore[nest.voyage.side].name}. It docks at ${landing}.`
          : label;
        recordNote(state, noteId, bank, label);
      },
    },
  ];
  if (nest.voyage?.side === side)
    actions.push({
      id: "water-wait-island",
      label: `Wait on dry land until ${landing}`,
      priority: 3,
      run: () => waitTo(timing.landing),
    });
  if (nest.berth !== side || nest.voyage) return actions;
  if (!state.night)
    actions.push({
      id: "water-toggle-mooring",
      label: nest.bound
        ? side === "south" && waterDay(state.day + 1) === 1
          ? "Loosen the mooring rope · Skips tomorrow’s nest birds"
          : "Loosen the mooring rope"
        : "Tie the island to this mooring",
      run: () => {
        nest.bound = !nest.bound;
        state.last = nest.bound
          ? "The island will stay at this mooring."
          : departureNotice(state.day, side);
        recordNote(state, noteId, bank, state.last);
      },
    });
  if (nest.flight && state.minute < timing.watch)
    actions.push({
      id: "water-wait-nestbirds",
      label: "Wait for the nest birds",
      priority: 2,
      run: () => waitTo(timing.watch),
    });
  if (
    nest.flight &&
    state.minute >= timing.watch &&
    state.minute <= timing.watchEnd
  )
    actions.push({
      id: "water-watch-nestbirds",
      label: "Watch where the nest birds fly",
      priority: 1,
      run: () => {
        if (side === "south") {
          chamber.roots = true;
          chamber.known = true;
          state.last =
            "The birds cross the High-bank Well. Willow roots give you a handhold when the float rises.";
          recordNote(
            state,
            "well",
            geography.chamber.high.bank,
            "Willow roots at the High-bank Well",
          );
        } else
          state.last = "The nest birds carried seeds toward the North Slope.";
        recordNote(
          state,
          noteId,
          bank,
          side === "south"
            ? "Nest birds fly over the well"
            : "Nest birds fly to the North Slope",
        );
      },
    });
  return actions;
}
