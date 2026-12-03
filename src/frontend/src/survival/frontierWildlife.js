import { wildlifeForages } from "../systems/survival/frontierEcology.ts";
import { SIZE, point } from "./config.js";

export function createFrontierWildlife(
  { cultivatedAt },
  { ecologyBiome, clearAt, worldCell },
) {
  const forageRadius = 4;

  function findForage(animal, habitat) {
    const home = worldCell(animal.home);
    let best = forageRadius ** 2 + 1;
    let target = null;
    for (let dy = -forageRadius; dy <= forageRadius; dy++) {
      for (let dx = -forageRadius; dx <= forageRadius; dx++) {
        const d = dx ** 2 + dy ** 2;
        if (d >= best) continue;
        const x = home.x + dx;
        const y = home.y + dy;
        const plant = cultivatedAt(x, y);
        if (plant?.plantId !== habitat.forage || plant.stage !== 2) continue;
        const at = point(x, y);
        if (
          ecologyBiome(x, y).animal !== habitat.animal ||
          !clearAt(at.x, at.y)
        )
          continue;
        best = d;
        target = at;
      }
    }
    return target;
  }

  function step(animal, habitat, dt, age, weather, phase) {
    const second = Math.floor(age);
    const active = wildlifeForages(habitat, weather, phase);
    if (animal.forageSecond !== second || animal.forageActive !== active) {
      animal.forageSecond = second;
      animal.forageActive = active;
      animal.forageTarget = active ? findForage(animal, habitat) : null;
    }
    const at = animal.forageTarget ?? animal.home;
    const dx = at.x - animal.x;
    const dy = at.y - animal.y;
    const length = Math.hypot(dx, dy);
    if (length > 0) {
      const step = Math.min(length, dt * 2 * SIZE) / length;
      if (clearAt(animal.x + dx * step, animal.y)) animal.x += dx * step;
      if (clearAt(animal.x, animal.y + dy * step)) animal.y += dy * step;
    }
    animal.foraging = Boolean(
      animal.forageTarget &&
        Math.hypot(at.x - animal.x, at.y - animal.y) < SIZE / 2,
    );
  }

  return { step };
}

export function activeFrontierVisits(wildlife, worldCell) {
  const visits = [];
  for (const animal of wildlife) {
    if (animal.foraging)
      visits.push({ animal: animal.habitat.animal, at: worldCell(animal) });
  }
  return visits;
}
