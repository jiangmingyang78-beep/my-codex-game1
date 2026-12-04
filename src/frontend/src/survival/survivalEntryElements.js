import { carriesMythItem } from "../systems/myth/mythEquipment.ts";
import { respondToVatFires } from "./ritualFacilityRuntime.js";
import { entryImports } from "./survivalEntryImports.js";

const { toVfxEvent, tickExposure, elementalRules, neighbors, SIZE, PT } =
  entryImports;
const firewashResistance = { burn: 1 };
const sandalResistance = { chill: 1 };
const clothingResistance = { burn: 1, chill: 1 };

export function createSurvivalEntryElements(run) {
  function presentElements(events) {
    let steam = 0;
    for (const event of events) {
      run.elementMarks.apply(event);
      if (event.type === "element.steam" && steam < 4) {
        const particle = toVfxEvent(event);
        if (particle) {
          run.spawn(
            PT.puff,
            particle.x,
            particle.y,
            1,
            0,
            0,
            9,
            0.55,
            "#cadbd9",
            "#9caeaf",
            1,
            3,
            0,
            1,
          );
          steam++;
        }
      }
    }
  }

  function igniteBesideTorch(x, y) {
    const events = [];
    for (const [dx, dy] of neighbors) {
      if (run.elementTerrain.flammable(x + dx, y + dy)) {
        run.navigation.ignite(x + dx, y + dy, events);
      }
    }
    respondToVatFires(run, events);
    presentElements(events);
  }

  function survivalElementStep(dt, freeze = false, sleeping = false) {
    const x = Math.floor(run.player.x / SIZE);
    const y = Math.floor(run.player.y / SIZE);
    run.elementGrid.observePlayer(x, y, run.elementTerrain);
    if (!freeze && !run.elementGrid.size && !run.elementGrid.water.activeChunks)
      return;
    const events = [];
    if (freeze && run.elementTerrain.snowy(x, y)) {
      run.navigation.freeze(x, y, events);
    }
    if (!run.elementGrid.size && !run.elementGrid.water.activeChunks) return;
    run.elementGrid.advance(
      dt,
      run.weatherMods,
      run.elementTerrain,
      events,
      sleeping
        ? undefined
        : () => {
            respondToVatFires(run, events);
            const at = (actor) =>
              run.elementGrid.at(
                Math.floor(actor.x / SIZE),
                Math.floor(actor.y / SIZE),
              );
            const cloak = carriesMythItem(run.survival.stock, "firewash_cloak");
            const sandals = carriesMythItem(run.survival.stock, "yubu_sandals");
            tickExposure(
              run.player,
              run.survival.age,
              elementalRules.stepSec,
              at(run.player),
              cloak
                ? sandals
                  ? clothingResistance
                  : firewashResistance
                : sandals
                  ? sandalResistance
                  : undefined,
              () => {
                run.player.hp = Math.max(0, run.player.hp - 1);
                run.flash = 0.15;
                run.renderHud();
                if (!run.player.hp) run.finish(false);
              },
            );
            for (const enemy of run.enemies) {
              if (enemy.hp > 0) {
                tickExposure(
                  enemy,
                  run.survival.age,
                  elementalRules.stepSec,
                  at(enemy),
                  enemy._def?.elementResistance,
                  () => {
                    enemy.hp = Math.max(0, enemy.hp - 1);
                    if (!enemy.hp && (enemy.raid || enemy.encounterEnemyKey)) {
                      if (enemy.raid) run.tickRaid();
                      run.writeSave();
                    }
                  },
                );
              }
            }
          },
    );
    presentElements(events);
  }
  return { presentElements, igniteBesideTorch, survivalElementStep };
}
