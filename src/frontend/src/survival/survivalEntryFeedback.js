import { tickExposure } from "../systems/buffs.ts";
import { carriesMythItem } from "../systems/myth/mythEquipment.ts";
import { survivalCellKey as cellKey } from "../systems/survival/survivalBiomes.ts";
import { elementalRules, neighbors } from "../systems/world/elementGrid.ts";
import { SIZE } from "./config.js";
import { stepSurvivalChemistry } from "./elementChemistry.js";
import { respondToVatFires } from "./ritualFacilityRuntime.js";
import { createElementPresenter } from "./survivalElementFeedback.js";
import { createSurvivalImpact } from "./survivalImpact.js";

const firewashResistance = { burn: 1 };
const sandalResistance = { chill: 1 };
const clothingResistance = { burn: 1, chill: 1 };

export function createSurvivalEntryFeedback(run) {
  function showEncounterToast(message, durationMs) {
    const toast = run.$("encounterToast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(run.discoveryTimer);
    run.discoveryTimer = setTimeout(() => {
      toast.hidden = true;
    }, durationMs);
  }
  function opaqueTile(x, y) {
    if (!run.containsTile(x, y)) return true;
    const tile = run.terrainTile(x, y);
    const id = cellKey(x, y);
    const build = run.survival?.builds[id];
    return (
      tile === 6 ||
      tile === 9 ||
      build === "wall" ||
      build === "coop" ||
      (build === "gate" && !run.survival.open[id])
    );
  }
  return { showEncounterToast, ...createSurvivalImpact(run), opaqueTile };
}

export function createSurvivalEntryElements(run) {
  const presentElements = createElementPresenter(run);

  function igniteBesideTorch(x, y) {
    const events = [];
    for (const [dx, dy] of neighbors) {
      run.elementGrid.chemistry.requestHeat(x + dx, y + dy);
      if (run.elementTerrain.flammable(x + dx, y + dy))
        run.navigation.ignite(x + dx, y + dy, events);
    }
    respondToVatFires(run, events);
    presentElements(events);
  }

  function survivalElementStep(dt, freeze = false, sleeping = false) {
    const x = Math.floor(run.player.x / SIZE);
    const y = Math.floor(run.player.y / SIZE);
    run.elementGrid.observePlayer(x, y, run.elementTerrain);
    const events = [];
    stepSurvivalChemistry(run, dt, events, sleeping);
    if (
      !freeze &&
      !run.elementGrid.size &&
      !run.elementGrid.water.activeChunks
    ) {
      presentElements(events);
      return;
    }
    if (freeze && run.elementTerrain.snowy(x, y))
      run.navigation.freeze(x, y, events);
    if (!run.elementGrid.size && !run.elementGrid.water.activeChunks) {
      presentElements(events);
      return;
    }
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
