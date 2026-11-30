import { entryImports } from "./survivalEntryImports.js";

const { toVfxEvent, tickExposure, elementalRules, neighbors, SIZE, PT } =
  entryImports;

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
    presentElements(events);
  }

  function survivalElementStep(dt, freeze = false, sleeping = false) {
    if (!freeze && !run.elementGrid.size) return;
    const events = [];
    const cell = run.worldCell(run.player);
    if (freeze && run.elementTerrain.snowy(cell.x, cell.y)) {
      run.navigation.freeze(cell.x, cell.y, events);
    }
    if (!run.elementGrid.size) return;
    run.elementGrid.advance(
      dt,
      run.weatherMods,
      run.elementTerrain,
      events,
      sleeping
        ? undefined
        : () => {
            const at = (actor) =>
              run.elementGrid.at(
                Math.floor(actor.x / SIZE),
                Math.floor(actor.y / SIZE),
              );
            tickExposure(
              run.player,
              run.survival.age,
              elementalRules.stepSec,
              at(run.player),
              undefined,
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
