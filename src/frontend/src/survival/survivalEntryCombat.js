// @ts-check
import { climateForDay } from "../core/cyclePressureSystem";
import { currentFolklore } from "../systems/myth/folkloreWeather";
import { toriiWardAt } from "../systems/myth/mythAutomation";
import {
  hasSacredInfluence,
  trackedSacredTrees,
} from "../systems/myth/sacredTrees";
import { entryImports } from "./survivalEntryImports.js";

const { createSurvivalCombat } = entryImports;

/** @param {import("./survivalEntryStages").SurvivalEntryWithSurface} run */
export function wireSurvivalCombat(run) {
  ({
    clearCombatPath: run.clearCombatPath,
    automaticAttack: run.automaticAttack,
    attack: run.attack,
    strikeEnemy: run.strikeEnemy,
    target: run.target,
    interact: run.interact,
    updateEnemyThreats: run.updateEnemyThreats,
    clearNightThreats: run.clearNightThreats,
    releaseRaidProjectiles: run.releaseRaidProjectiles,
    enemyUpdate: run.enemyUpdate,
    zoneAt: run.zoneAt,
    attackable: run.attackable,
    shieldRaised: run.shieldRaised,
    advanceArrows: run.advanceArrows,
    drawArrows: run.drawArrows,
  } = createSurvivalCombat({
    camp: run.camp,
    altars: run.altars,
    gate: run.gate,
    core: run.core,
    commissionBoard: run.commissionBoard,
    landmarks: run.landmarks,
    actionTiles: run.actionTiles,
    keys: run.keys,
    enemyProjectiles: run.enemyProjectiles,
    enemyAoeZones: run.enemyAoeZones,
    nightMobPool: run.nightMobPool,
    contentId: run.contentId,
    getState: () => ({
      mode: run.mode,
      phase: run.phase,
      player: run.player,
      enemies: run.enemies,
      drops: run.drops,
      lit: run.lit,
      elapsed: run.elapsed,
      survival: run.survival,
      autoAttackEnabled: run.autoAttackEnabled,
      pointerPress: run.getPointerPress(),
      craftJob: run.getCraftJob(),
      hitStop: run.hitStop,
      navigation: run.navigation,
    }),
    /** @type {typeof run.clearAt} */
    clearAt: (x, y, r) => run.clearAt(x, y, r),
    /** @type {typeof run.move} */
    move: (...args) => run.move(...args),
    /** @type {typeof run.startAction} */
    startAction: (...args) => run.startAction(...args),
    /** @type {typeof run.sound} */
    sound: (...args) => run.sound(...args),
    /** @type {typeof run.impact} */
    impact: (...args) => run.impact(...args),
    /** @type {typeof run.sparks} */
    sparks: (...args) => run.sparks(...args),
    /** @type {typeof run.rect} */
    rect: (...args) => run.rect(...args),
    renderHud: () => run.renderHud(),
    /** @type {typeof run.setMessage} */
    setMessage: (msg) => run.setMessage(msg),
    /** @type {typeof run.say} */
    say: (...args) => run.say(...args),
    /** @type {typeof run.finish} */
    finish: (won) => run.finish(won),
    /** @type {typeof run.healingDrop} */
    healingDrop: (at) => run.healingDrop(at),
    loadout: () => run.loadout(),
    /** @param {{x: number, y: number}} enemy */
    sacredWardAt: (enemy) => {
      if (!run.survival) return false;
      const { x, y } = run.worldCell(enemy);
      const trees = trackedSacredTrees(run.plantRegistry, run.survival.age);
      return hasSacredInfluence(trees, x, y, "wardRadius");
    },
    /** @param {{x: number, y: number}} enemy @param {boolean} shadow */
    toriiAtEnemy: (enemy, shadow) => {
      const { survival, dailyClock } = run;
      if (!survival) return;
      const day = dailyClock.day;
      if (
        !shadow &&
        (climateForDay(day).hazard ||
          currentFolklore(survival.myth, survival.age)?.id !== "hyakki_mist")
      )
        return;
      const size = entryImports.SIZE;
      return toriiWardAt(
        survival.myth,
        enemy.x / size - 0.5,
        enemy.y / size - 0.5,
        day,
      );
    },
    combatWeapon: () => run.combatWeapon(),
    maxHealth: () => run.maxHealth(),
    renderAdventureQuests: () => run.renderAdventureQuests(),
    interactCommissions: () => run.interactCommissions(),
    /** @type {typeof run.discoverLandmark} */
    discoverLandmark: (item) => run.discoverLandmark(item),
    /** @type {typeof run.interactLoot} */
    interactLoot: (item) => run.interactLoot(item),
    nearIceFishingSpot: () => run.nearIceFishingSpot(),
    /** @type {typeof run.fishAt} */
    fishAt: (spot) => run.fishAt(spot),
    nearNightVisitor: () => run.nearNightVisitor(),
    /** @type {typeof run.feedNightGuest} */
    feedNightGuest: (guest) => run.feedNightGuest(guest),
    interactCell: () => run.interactCell(),
    heldTool: () => run.heldTool(),
    /** @type {typeof run.examineSite} */
    examineSite: (cell, nearby) => run.examineSite(cell, nearby),
    /** @type {typeof run.cultivatedAt} */
    cultivatedAt: (x, y) => run.cultivatedAt(x, y),
    /** @type {typeof run.actSurvival} */
    actSurvival: (cell, tool) => run.actSurvival(cell, tool),
    /** @type {typeof run.tapTerrain} */
    tapTerrain: (cell, tool) => run.tapTerrain(cell, tool),
    /** @type {typeof run.attackToward} */
    attackToward: (at) => run.attackToward(at),
    /** @type {typeof run.campProjectDone} */
    campProjectDone: (id) => run.campProjectDone(id),
    /** @type {typeof run.exposeRaider} */
    exposeRaider: (enemy) => run.exposeRaider(enemy),
    approaches: () => run.approaches(),
    raidRecoveryPaths: () => run.raidRecoveryPaths(),
    /** @type {typeof run.worldCell} */
    worldCell: (actor) => run.worldCell(actor),
    /** @type {typeof run.sameTile} */
    sameTile: (a, b) => run.sameTile(a, b),
    invalidateHeatSources: () => run.invalidateHeatSources(),
    /** @type {typeof run.writeSave} */
    writeSave: (force) => run.writeSave(force),
    /** @type {typeof run.dropGroundItems} */
    dropGroundItems: (at, items) => run.dropGroundItems(at, items),
    tickRaid: () => run.tickRaid(),
    /** @type {typeof run.biomeAt} */
    biomeAt: (x, y) => run.biomeAt(x, y),
    /** @type {typeof run.presentElements} */
    presentElements: (events) => run.presentElements(events),
    onDefeated: () => {
      /** @type {number} */ (run.defeated)++;
    },
    /** @param {NonNullable<typeof run.flash>} value */
    setFlash: (value) => {
      run.flash = value;
    },
    clearAttackBuffer: () => {
      run.attackBuffer = 0;
    },
  }));
}
