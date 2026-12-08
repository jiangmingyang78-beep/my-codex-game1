import { climateForDay } from "../core/cyclePressureSystem.ts";
import { createSurvivalSeedEnemy } from "../shared/monsterCatalog.js";
import { settleMythSite } from "../systems/myth/mythEncounters.ts";
import { encounterById } from "../systems/survival/encounterPlan.ts";
import {
  activateEncounter,
  discoverEncounter,
} from "../systems/survival/landmarks.ts";
import { spawnPlant } from "../systems/survival/plantSystem.ts";
import { SIZE, distance, point } from "./config.js";
import { withSaveWarning } from "./saveWarning.js";

const examineReach = SIZE * 1.6;

export function createEncounters({
  getState,
  nextNightSerial,
  incrementObstacleVersion,
  clearAt,
  worldCell,
  sameTile,
  say,
  showEncounterToast,
  paintLandmarkControls,
  dropGroundItems,
  maxHealth,
  renderHud,
  finish,
  canReachCell,
  writeSave,
}) {
  let previousEncounterCell = null;

  function observeEncounters() {
    const { survival, player, seededWorld, plantRegistry } = getState();
    const here = worldCell(player);
    if (previousEncounterCell && sameTile(previousEncounterCell, here)) return;
    previousEncounterCell = here;
    for (const site of seededWorld?.encounters ?? []) {
      if (discoverEncounter(survival.encounterProgress, site, here)) {
        for (const e of site.entities) {
          if (e.kind === "plant") {
            incrementObstacleVersion();
            spawnPlant(plantRegistry, e.ref, e.x, e.y, { stage: 2 });
          }
        }
        const message = `Discovered · ${encounterById.get(site.templateId).name}`;
        say(message);
        showEncounterToast(message, 2800);
        paintLandmarkControls();
        writeSave();
      }
      if (site.trigger.event.kind === "trap" && sameTile(here, site.trigger)) {
        resolveSite(site);
      }
    }
  }

  function spawnEncounterEnemies(site, saved = null) {
    const { enemies } = getState();
    for (const [index, entity] of site.entities.entries()) {
      if (entity.kind !== "enemy") continue;
      const key = `${site.id}:${index}`;
      const snapshot = saved?.[key];
      if (
        saved !== null &&
        (!Number.isFinite(snapshot?.hp) || snapshot.hp <= 0)
      ) {
        continue;
      }
      const origin = point(entity.x, entity.y);
      const mob = createSurvivalSeedEnemy(
        entity.ref,
        origin.x,
        origin.y,
        nextNightSerial(),
      );
      mob.persistent = true;
      mob.encounterEnemyKey = key;
      if (snapshot) {
        mob.hp = Math.min(mob.max, snapshot.hp);
        if (
          Number.isFinite(snapshot.x) &&
          Number.isFinite(snapshot.y) &&
          clearAt(snapshot.x, snapshot.y)
        ) {
          mob.x = snapshot.x;
          mob.y = snapshot.y;
        }
      }
      enemies.push(mob);
    }
  }

  function resolveSite(site) {
    const { survival, player, dailyClock, elementGrid } = getState();
    const myth = settleMythSite(
      survival.myth,
      survival.stock,
      site.templateId,
      site.id,
      climateForDay(dailyClock.day).season.id === "summer",
    );
    if (myth) {
      if (myth.loot) {
        activateEncounter(
          survival.encounterProgress,
          site,
          survival.seed,
          true,
        );
        dropGroundItems(point(site.trigger.x, site.trigger.y), myth.loot);
        if (
          site.templateId === "hanba_staff" &&
          elementGrid.at(site.trigger.x, site.trigger.y)?.burning
        ) {
          elementGrid.blastGround(site.trigger.x, site.trigger.y, true, []);
        }
        writeSave();
      }
      say(myth.message);
      return true;
    }
    const result = activateEncounter(
      survival.encounterProgress,
      site,
      survival.seed,
      survival.stock.copperPick > 0 || survival.stock.vajra_rod > 0,
    );
    if (!result) return false;
    if (result.status === "needs-pickaxe") {
      say(
        "Excavation requires a Copper Pickaxe or Vajra Rod. Research Copperworking to craft the pickaxe.",
        "denied",
      );
      return true;
    }
    const at = point(site.trigger.x, site.trigger.y);
    dropGroundItems(at, result.loot);
    if (result.event.kind === "heal")
      player.hp = Math.min(maxHealth(), player.hp + 2);
    let healthLost = 0;
    if (result.event.kind === "trap") {
      const health = player.hp;
      player.hp = Math.max(0, health - 1);
      healthLost = health - player.hp;
      player.hurt = 1;
    }
    spawnEncounterEnemies(site);
    renderHud();
    const message =
      site.templateId === "shade_circle"
        ? "A Shadow Lynx emerges from the stone circle."
        : result.event.message;
    const receipt =
      healthLost > 0 ? `Health −${healthLost}. ${message}` : message;
    say(withSaveWarning(receipt, writeSave()));
    if (player.hp <= 0) finish(false);
    return true;
  }

  function examineSite(cell, nearby = false) {
    const { player, seededWorld } = getState();
    for (const site of seededWorld?.encounters ?? []) {
      const p = site.trigger;
      if (
        !canReachCell(p) ||
        (!sameTile(cell, p) &&
          !(nearby && distance(player, point(p.x, p.y)) <= examineReach))
      ) {
        continue;
      }
      if (!resolveSite(site)) {
        const { name } = encounterById.get(site.templateId);
        say(`Already explored: ${name}.`);
      }
      return true;
    }
    return false;
  }

  const resetEncounterTracking = () => {
    previousEncounterCell = null;
  };

  return {
    observeEncounters,
    spawnEncounterEnemies,
    resolveSite,
    examineSite,
    resetEncounterTracking,
  };
}
