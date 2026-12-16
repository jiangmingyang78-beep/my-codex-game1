import { recordNote } from "./fieldNotes";
import { depositSeed } from "./nest";
import type { ForestState } from "./state";
import { distance, near } from "./terrain";
import {
  type Shore,
  type WaterAction,
  exposed,
  geography,
  shores,
  waterDay,
  woodlandMatureGrowth,
} from "./waterState";

export { habitatActions } from "./shoreHabitat";

const { habitat, shore } = geography;
const opposite = (side: Shore) => (side === "north" ? "south" : "north");

export function shoreDawn(
  state: ForestState,
  night: NonNullable<ForestState["night"]>,
  windX: number,
) {
  const { pools, habitat: plants } = state.water;
  const legacy = state.water.legacy?.kind;
  const day = state.day;
  const grazed = night.deer.some((cell) => distance(cell, habitat.north) === 0);
  plants.growth = Math.min(
    woodlandMatureGrowth,
    Math.max(0, plants.growth + (grazed ? -1 : 1)),
  );
  const inheritedFruit =
    day === 2 && (legacy === "fruit-north" || legacy === "fruit-south");
  const side = inheritedFruit
    ? legacy === "fruit-north"
      ? "north"
      : "south"
    : windX < 0
      ? "north"
      : "south";
  plants.flight = plants.reserve ? { day, side } : null;
  plants.reserve = false;
  for (const bank of shores) {
    const patch = plants.patches[bank];
    if (patch?.stage === "seed" && day - patch.day >= habitat.sproutDays)
      patch.stage = bank === "north" && plants.growth < 2 ? "lost" : "sprout";
    if (patch?.stage === "sprout" && day - patch.day >= habitat.ripeDays)
      patch.stage = "fruit";
    const pool = pools[bank];
    if (!exposed(day, bank)) {
      if (pool.rested) pool.rested--;
      else
        pool.stock = Math.min(
          habitat.maxSnails,
          pool.stock + (pool.nursery ? 2 : 1),
        );
      if (state.player.x >= 33 && state.player.y === shore[bank].bed.y) {
        state.player = { ...shore[bank].bank };
        state.last +=
          " The stepping stones flooded. You followed the shoal line back to shore.";
      }
    }
  }
  const marker = waterDay(day);
  if (marker !== 1 && marker !== geography.returnDay) return;
  const inheritedPool =
    day === geography.returnDay &&
    (legacy === "nursery-north" || legacy === "nursery-south");
  const recipient = inheritedPool
    ? legacy === "nursery-north"
      ? "north"
      : "south"
    : marker === 1
      ? "north"
      : "south";
  const pool = pools[recipient];
  const donor = pools[opposite(recipient)];
  const roots =
    recipient === "south" &&
    ["sprout", "fruit", "spent"].includes(plants.patches.south?.stage ?? "");
  if (
    !pool.rested &&
    (pool.nursery || roots) &&
    donor.stock >= 3 &&
    (pool.stock < habitat.maxSnails || inheritedPool)
  ) {
    donor.stock--;
    pool.stock = Math.min(habitat.maxSnails, pool.stock + 1);
    pool.drift = day;
  }
}

export function fruitClock(state: ForestState, before: number) {
  const { flight } = state.water.habitat;
  if (flight && before < habitat.birdLand && state.minute >= habitat.birdLand)
    depositSeed(state, flight.side);
}

export { localShoal, shoalActions } from "./shoalActions";
