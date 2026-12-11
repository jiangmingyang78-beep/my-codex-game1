import { point } from "./config.js";

/** Read-only occupancy check, shared by inspection and solid growth. */
export function plantSpaceClear(state, plant, overlaps = state.cellOverlaps) {
  const { player, survival, enemies } = state;
  const at = point(plant.tx, plant.ty);
  return (
    !overlaps(player, at) &&
    !survival.animals.some((animal) => overlaps(animal, at)) &&
    !enemies.some((enemy) => enemy.hp > 0 && overlaps(enemy, at))
  );
}
