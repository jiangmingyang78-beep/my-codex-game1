import { drawEncounterProp } from "../game/textures/encounterProps.ts";
import { drawNightVisitor } from "../game/textures/nightVisitorArt.ts";
import { drawRepairedWell } from "../game/textures/survivalCampProjectArt.ts";
import { carriedCritterItem } from "../systems/survival/campCritterWork.ts";
import { critterHopHeight } from "../systems/survival/campCritters.ts";
import { encounterById } from "../systems/survival/encounterPlan.ts";
import { animalArt } from "./characterSprites.js";
import { SIZE, distance, point } from "./config.js";
import { itemArt } from "./itemSprites.js";
import { tilePoint } from "./worldMap.js";

export function createRendererSurvivalActors(deps, links) {
  const {
    ctx,
    camp,
    getWell,
    survivalViews,
    getState,
    castShadow,
    campProjectDone,
    drawCampProject,
    nightGuests,
    getCampCritters,
    getCritterWork,
    getCritterGiftBubble,
    getWildlife,
  } = deps;
  const structureActors = new WeakMap();
  const encounterActors = new WeakMap();
  const plantActors = new WeakMap();
  const animalActors = new WeakMap();
  const wildlifeActors = new WeakMap();
  const guestActors = new WeakMap();
  const helperActors = [];

  function addAnimalActors(actors, animals, entries, draw) {
    for (const animal of animals) {
      if (!links.inView(animal.x, animal.y)) continue;
      let actor = entries.get(animal);
      if (!actor) {
        actor = {
          y: animal.y,
          draw: () => {
            draw(animal);
            links.drawGrassFront?.(animal);
          },
        };
        entries.set(animal, actor);
      }
      actor.y = animal.y;
      actors.push(actor);
    }
  }

  function addSurvivalActors(actors) {
    const { survival, player, seededWorld, plantRegistry, reducedMotion } =
      getState();
    const well = getWell();
    for (const site of seededWorld?.encounters ?? []) {
      const def = encounterById.get(site.templateId);
      const spent = survival.encounterProgress.spent.includes(site.id);
      for (const p of site.props) {
        const x = p.x * SIZE + 8;
        const y = p.y * SIZE + 8;
        if (!links.inView(x, y)) continue;
        let actor = encounterActors.get(p);
        if (!actor) {
          actor = {
            draw: () => {
              const { x, y, color, spent, player } = actor;
              drawEncounterProp(
                ctx,
                x,
                y,
                p.kind,
                color,
                p.interactive,
                spent && p.interactive,
              );
              if (
                p.interactive &&
                !spent &&
                distance(player, actor) < SIZE * 2
              ) {
                ctx.save();
                ctx.font = "bold 8px monospace";
                ctx.textAlign = "center";
                ctx.fillStyle = "#ffe5a6";
                ctx.fillText("E", x, y - 14);
                ctx.restore();
              }
            },
          };
          encounterActors.set(p, actor);
        }
        actor.x = x;
        actor.y = y;
        actor.color = def.color;
        actor.spent = spent;
        actor.player = player;
        actors.push(actor);
      }
    }
    for (const plant of plantRegistry.values()) {
      const x = (plant.tx + 0.5) * SIZE;
      const y = (plant.ty + 0.5) * SIZE;
      if (!links.inView(x, y)) continue;
      let actor = plantActors.get(plant);
      if (!actor) {
        actor = { y, draw: () => links.drawCultivatedPlant(plant, x, y) };
        plantActors.set(plant, actor);
      }
      actors.push(actor);
    }
    const { x, y } = point(well.x, well.y);
    actors.push({
      y,
      draw: () => {
        castShadow(x, y + 4, 13, 4, 0.7);
        links.rect("#57636b", x - 7, y - 5, 14, 11);
        links.rect("#91a2a0", x - 8, y - 7, 16, 4);
        links.rect("#243c4a", x - 5, y - 5, 10, 5);
        links.rect("#508b9e", x - 4, y - 3, 8, 2);
        links.rect("#acc0b5", x - 6, y - 7, 10, 1);
        links.rect("#87c1c4", x - 3, y - 3, 4, 1);
        links.rect("#394954", x - 7, y + 2, 14, 1);
        links.rect("#758287", x - 3, y + 3, 1, 2);
        if (campProjectDone("wellhead")) {
          drawCampProject("wellhead", () => drawRepairedWell(links.rect, x, y));
        }
      },
    });
    for (const row of links.visibleSurvivalCells().builds) {
      const [id, kind] = row;
      let actor = structureActors.get(row);
      if (!actor) {
        const at = tilePoint(id);
        const draw = () => links.drawStructure(kind, id);
        actor = {
          x: at.x,
          y: at.y,
          draw: () => links.drawBuildBounce(id, at, draw),
        };
        structureActors.set(row, actor);
      }
      if (!links.inView(actor.x, actor.y)) continue;
      if (kind === "floor") actor.draw();
      else actors.push(actor);
    }
    addAnimalActors(actors, survival.animals, animalActors, links.drawAnimal);
    addAnimalActors(
      actors,
      getWildlife(),
      wildlifeActors,
      links.drawWildAnimal,
    );
    const campX = point(camp.x, camp.y).x;
    for (const guest of nightGuests()) {
      if (!links.inView(guest.x, guest.y)) continue;
      let actor = guestActors.get(guest);
      if (!actor) {
        actor = {
          y: guest.y,
          age: survival.age,
          campX,
          draw: () =>
            drawNightVisitor(links.rect, guest, actor.age, actor.campX),
        };
        guestActors.set(guest, actor);
      }
      actor.y = guest.y;
      actor.age = survival.age;
      actor.campX = campX;
      actors.push(actor);
    }
    const critterWork = getCritterWork();
    const helpers = getCampCritters();
    helperActors.length = helpers.length;
    for (const [worker, a] of helpers.entries()) {
      if (!links.inView(a.x, a.y)) continue;
      let actor = helperActors[worker];
      if (!actor) {
        const at = { x: 0, y: 0 };
        actor = {
          draw: () => {
            const { animal: a, age, work, worker, reducedMotion } = actor;
            const carrying = carriedCritterItem(work, worker);
            const left = a.vx < 0;
            const working = work.chore?.worker === worker;
            const bob =
              working && !reducedMotion
                ? Math.round(Math.abs(Math.sin(age * 14)) * 2)
                : 0;
            at.x = a.x;
            at.y = a.y - critterHopHeight(a.hop) - bob;
            castShadow(a.x, a.y + 1, 7, 2, 0.55);
            links.sprite(animalArt[a.kind], at.x, at.y, left);
            survivalViews.drawCritterWork(
              ctx,
              worker,
              age,
              at,
              left,
              itemArt[carrying]?.image,
            );
          },
        };
        helperActors[worker] = actor;
      }
      actor.animal = a;
      actor.y = a.y;
      actor.worker = worker;
      actor.age = survival.age;
      actor.work = critterWork;
      actor.reducedMotion = reducedMotion;
      actors.push(actor);
    }
    const gift = getCritterGiftBubble();
    if (gift && gift.until > survival.age) {
      actors.push({
        y: gift.y,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = Math.min(1, (gift.until - survival.age) * 2);
          links.rect("#493b3b", gift.x - 10, gift.y - 26, 20, 12);
          links.rect("#70605a", gift.x - 2, gift.y - 14, 4, 2);
          links.sprite(itemArt[gift.item], gift.x - 4, gift.y - 21);
          ctx.font = "7px monospace";
          ctx.fillStyle = "#ffebbc";
          ctx.textAlign = "left";
          ctx.fillText("+1", gift.x, gift.y - 17);
          ctx.restore();
        },
      });
    }
  }

  return { addSurvivalActors };
}
