import {
  inTreeRange,
  sacredDawnDrop,
  sacredMistSpeed,
  sacredTree,
  sacredTreeGrowth,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees.ts";
import { winterPhase } from "../systems/survival/rhythm.js";
import { SIZE, point } from "./config.js";

export function sacredTerrainSpeed(run, x, y) {
  const { survival } = run;
  if (!survival) return 1;
  const trees = trackedSacredTrees(run.plantRegistry, survival.age);
  return sacredMistSpeed(trees, survival.myth, x, y, run.dailyClock.day);
}

export function growNearSacredTrees(run, x, y, night, wild) {
  const { survival, plantRegistry, dailyClock } = run;
  return sacredTreeGrowth(
    trackedSacredTrees(plantRegistry, survival.age),
    survival.myth,
    x,
    y,
    dailyClock.day,
    night,
    wild,
  );
}

export function makeSacredTreeTick(run) {
  let lastSoundOwner;
  let lastSoundDay;
  const events = [];
  return (day, before, newSecond) => {
    if (!newSecond) return;
    const { survival, plantRegistry, dailyClock, player } = run;
    const night =
      winterPhase(dailyClock, survival.age % run.DAY_SECONDS) === "night";
    const dawn = day !== Math.floor(before / run.DAY_SECONDS) + 1;
    const trees = trackedSacredTrees(plantRegistry, survival.age);
    const px = Math.floor(player.x / SIZE);
    const py = Math.floor(player.y / SIZE);
    events.length = 0;
    for (const plant of trees) {
      const tree = sacredTree(plant.plantId);
      if (!tree) continue;
      if (!night && tree.effect.meltRadius) {
        const radius = tree.effect.meltRadius;
        for (let y = plant.ty - radius; y <= plant.ty + radius; y++)
          for (let x = plant.tx - radius; x <= plant.tx + radius; x++)
            if (
              inTreeRange(plant, x, y, radius) &&
              run.elementTerrain.snowy(x, y)
            ) {
              run.elementGrid.meltGround(x, y, events);
            }
      }
      if (dawn) {
        const dew = sacredDawnDrop(survival, plant, day);
        if (dew) run.dropGroundItems(point(plant.tx, plant.ty), dew);
      }
      if (
        night &&
        tree.effect.ecologyRadius &&
        inTreeRange(plant, px, py, tree.effect.ecologyRadius) &&
        (lastSoundOwner !== survival || lastSoundDay !== day)
      ) {
        lastSoundOwner = survival;
        lastSoundDay = day;
        run.sound("cue");
      }
    }
    if (events.length) run.presentElements(events);
  };
}
