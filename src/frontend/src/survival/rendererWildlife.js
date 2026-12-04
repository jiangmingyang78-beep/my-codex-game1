import { survivalAnimalFrame } from "../game/textures/survivalAnimalArt.ts";
import { mythTreeFrame } from "../render/textures/mythSpriteBakery";
import { animalArt, animalFeedTime } from "./characterSprites.js";
import { itemArt } from "./itemSprites.js";
import { mythFrameIndex } from "./mythPixels.js";

export function createRendererWildlife(deps, links) {
  const {
    ctx,
    cultivatedPlantArt,
    cultivatedPlantStages,
    wildAnimalArt,
    wildSpeciesById,
    getState,
    castShadow,
  } = deps;
  function drawAnimal(a) {
    const { survival, henId, tick } = getState();
    const { x, y } = a;
    if (!links.inView(x, y)) return;
    links.shadow(x, y, 10);
    const hen = a.kind === henId;
    const kind = hen ? "hen" : "sheep";
    const frame = survivalAnimalFrame(kind, animalFeedTime[kind] - a.feed);
    const glance =
      hen && frame === 0 && Math.floor((survival.age + a.home.x) / 3) % 2 === 1;
    links.sprite(animalArt[kind][frame], x, y, glance);
    if (a.ready) {
      links.sprite(
        itemArt[hen ? "egg" : "wool"],
        x - 6,
        y - 22 - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawWildAnimal(animal) {
    const { survival, tick } = getState();
    const { x, y } = animal;
    if (!links.inView(x, y)) return;
    const species = wildSpeciesById.get(animal.kind);
    const lift = species.hover ? 4 + Math.sin(survival.age * 8) * 2 : 0;
    links.shadow(x, y, 8);
    links.sprite(
      wildAnimalArt[animal.kind],
      x,
      y - lift,
      Math.sin(survival.age * 0.8 + animal.cycle) < 0,
    );
    if (survival.wildFeed[animal.id] <= survival.age) {
      links.sprite(
        itemArt[species.yield],
        x - 6,
        y - 19 - lift - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawCultivatedPlant(plant, x, y) {
    const { tick, reducedMotion, dailyClock, dayTime } = getState();
    const myth =
      !plant.stump &&
      mythTreeFrame(
        plant.plantId,
        dayTime >= dailyClock.nightStart,
        mythFrameIndex(tick, reducedMotion),
      );
    const early =
      !plant.stump && cultivatedPlantStages.get(plant.plantId)?.[plant.stage];
    const scale =
      early || plant.stump || plant.stage === 2
        ? 1
        : plant.stage === 1
          ? 0.72
          : 0.6;
    const art =
      myth ||
      early ||
      cultivatedPlantArt[
        plant.stump ? "stump" : plant.stage === 0 ? "sapling" : plant.plantId
      ];
    const sway =
      !reducedMotion && plant.hitShakeSec > 0
        ? Math.round(Math.sin(tick * 72) * plant.hitShakeSec * 10)
        : 0;
    castShadow(x, y + 3, plant.stage === 2 && !plant.stump ? 13 : 8, 2, 0.38);
    const drawX = x + sway;
    if (scale === 1) links.sprite(art, drawX, y);
    else {
      ctx.drawImage(
        art.image,
        drawX - art.anchorX * scale,
        y - art.anchorY * scale,
        art.image.width * scale,
        art.image.height * scale,
      );
    }
  }

  return { drawAnimal, drawWildAnimal, drawCultivatedPlant };
}
