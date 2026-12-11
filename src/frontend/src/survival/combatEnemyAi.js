import { stepSurvivalSeedEnemy } from "../shared/monsterCatalog.js";
import { toriiRules } from "../systems/myth/mythAutomation.ts";
import { sacredTree } from "../systems/myth/sacredTrees.ts";
import { hearth } from "../systems/survival/campProjects.ts";
import { raidRules } from "../systems/survival/rhythm.js";
import { insideSurvivalCamp as insideCamp } from "../systems/survival/survivalBiomes.ts";
import { SIZE, clamp, distance, point } from "./config.js";

const shadowSpeed = sacredTree("dushuo_peach").effect.shadowSpeedMultiplier;

import { chemistrySpeed } from "../core/chemistryStatus";

export function createCombatEnemyAi(deps) {
  const {
    camp,
    chaseStep,
    clearCombatPath,
    survivalEnemyHooks,
    hurtFromEnemy,
    getState,
    move,
    sound,
    sparks,
    strikeEnemy,
  } = deps;

  function stepSeededEnemy(e, dt, state) {
    if (e.hp <= 0) return;
    const { player, survival, navigation } = state;
    let stepDt = dt * chemistrySpeed(e, false);
    if (!stepDt) return;
    const shadow = Boolean(e.raid || e._def.faction === "shadow");
    if (shadow && deps.sacredWardAt(e)) stepDt *= shadowSpeed;
    const ward = deps.toriiAtEnemy(e, shadow);
    if (ward) {
      stepDt *= toriiRules.speedMultiplier;
      if (
        ward === "corridor" &&
        Math.floor(survival.age) > Math.floor(survival.age - dt)
      ) {
        strikeEnemy(e, toriiRules.damagePerSec, 0, -1, "ward");
        if (e.hp <= 0) return;
      }
    }
    const hasStakes = deps.campProjectDone("stakes");
    let range = Number.POSITIVE_INFINITY;
    if (hasStakes || e.raid) {
      const campX = camp.x * SIZE + 8;
      const campY = camp.y * SIZE + 8;
      range = Math.hypot(e.x - campX, e.y - campY) / SIZE;
    }
    if (
      hasStakes &&
      range >= hearth.stakeInnerTiles &&
      range <= hearth.stakeOuterTiles
    ) {
      stepDt *= hearth.stakeSpeedMult;
      if (survival.age >= (e.stakeAt ?? 0)) {
        e.stakeAt = survival.age + hearth.stakeCooldownSec;
        e.hp = Math.max(0, e.hp - hearth.stakeDamage);
        sparks(e.x, e.y, "#dfab79", 4, "metal");
        if (e.hp === 0) {
          if (e.encounterEnemyKey) deps.writeSave();
          return;
        }
      }
    }
    if (e.raid) {
      deps.exposeRaider(e);
      if (e.raidApproachReached === false) {
        const cell = deps.worldCell(e);
        const marker = deps.approaches().marker;
        if (
          !marker ||
          insideCamp(cell.x, cell.y) ||
          deps.sameTile(cell, marker)
        ) {
          e.raidApproachReached = true;
        }
      }
    }
    const senses = navigation.senses(e, player, e.awareness);
    if (!e.raid && !e.alerted && !senses) return;
    if (senses) e.alerted = true;
    if (
      e.raid &&
      (e.raidApproachReached === false ||
        distance(e, player) >
          raidRules.heroAggroTiles * SIZE * (e.awareness ?? 1) ||
        !e.alerted)
    ) {
      if (range <= raidRules.siegeRangeTiles) {
        survival.fuel = Math.max(
          0,
          survival.fuel - stepDt * raidRules.siegeFuelPerSec,
        );
        if (!survival.fuel) deps.invalidateHeatSources();
      } else {
        const { x, y } = deps.worldCell(e);
        const key = `${x},${y}`;
        const parent =
          deps.approaches().routes.get(key) ??
          deps.raidRecoveryPaths().get(key);
        if (parent) {
          const goal = point(parent.x, parent.y);
          const dx = goal.x - e.x;
          const dy = goal.y - e.y;
          const d = Math.hypot(dx, dy);
          const step = Math.min(d, e._def.moveSpeedPxPerSec * stepDt);
          if (d > 0) move(e, (dx / d) * step, (dy / d) * step, 5);
        }
      }
      return;
    }
    let chaseDist = Number.POSITIVE_INFINITY;
    if (e.phase === "chase") {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      if (Math.abs(dx) < 6 * SIZE && Math.abs(dy) < 6 * SIZE)
        chaseDist = Math.hypot(dx, dy);
    }
    if (chaseDist < 6 * SIZE && !clearCombatPath(e, player, chaseDist)) {
      const scale = (e._def.moveSpeedPxPerSec * stepDt) / (chaseDist || 1);
      survivalEnemyHooks.moveBy(
        e,
        (player.x - e.x) * scale,
        (player.y - e.y) * scale,
      );
    } else stepSurvivalSeedEnemy(e, stepDt, player, survivalEnemyHooks);
  }

  function stepClassicEnemy(e, stepDt, state) {
    const { player, lit, survival, elapsed, navigation } = state;
    if (e.hp <= 0 || (e.id === "keeper" && lit.size < 3)) return;
    if (e.stun > 0) {
      e.stun -= stepDt;
      return;
    }
    const x = player.x - e.x;
    const y = player.y - e.y;
    const d = Math.hypot(x, y);
    const keeper = e.id === "keeper";
    const shield = e.id === "shield";
    const elite = e.max > 2;
    const nearby = d < (keeper ? 120 : elite ? 91 : 68);
    if (survival && nearby && !e.alerted)
      e.alerted = navigation.senses(e, player);
    if (!nearby && !e.wind && !e.charge) e.alerted = false;
    const close = nearby && (!survival || e.alerted);
    if (shield) {
      e.exposed = Math.max(0, (e.exposed ?? 0) - stepDt);
      if (close && d > 0 && !e.wind && !e.charge) {
        const facing = e.shieldAngle ?? Math.PI;
        const difference = Math.atan2(y, x) - facing;
        const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
        e.shieldAngle = facing + clamp(turn, -3 * stepDt, 3 * stepDt);
      }
    }
    e.rest = Math.max(0, e.rest - stepDt);
    if (e.charge > 0) {
      e.charge = Math.max(0, e.charge - stepDt);
      move(e, e.lastDX * 118 * stepDt, e.lastDY * 118 * stepDt, 5);
      if (shield && e.charge === 0) e.exposed = 0.85;
    } else if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - stepDt);
      if (e.wind <= 0) {
        e.charge = 0.27;
        e.rest = 1.35;
      }
    } else if (close && distance(e, e.home) < 126) {
      if (elite && d > (shield ? 7 : 18) && d < 60 && e.rest === 0) {
        e.wind = 0.48;
        e.lastDX = x / d;
        e.lastDY = y / d;
        sound("cue", (e.x - player.x) / 85);
      } else if (d > 2) {
        const speed = keeper ? 42 : elite ? 34 : e.id === "bat" ? 42 : 30;
        const mx = (x / d) * speed * stepDt;
        const my = (y / d) * speed * stepDt;
        if (survival) {
          navigation.steer(e, mx, my, chaseStep);
          move(e, chaseStep.x, chaseStep.y, 4);
        } else move(e, mx, my, 4);
      }
    } else {
      const angle = elapsed * 0.78 + e.index * 1.7;
      const tx = e.home.x + Math.cos(angle) * 11;
      const ty = e.home.y + Math.sin(angle) * 11;
      const len = Math.hypot(tx - e.x, ty - e.y);
      if (len > 1) {
        move(
          e,
          ((tx - e.x) / len) * 20 * stepDt,
          ((ty - e.y) / len) * 20 * stepDt,
          4,
        );
      }
    }
    if (distance(e, player) < (keeper ? 15 : 12)) {
      hurtFromEnemy(e, keeper && e.charge > 0 ? 2 : 1);
    }
  }

  function enemyUpdate(e, dt) {
    const state = getState();
    if (e._def) {
      stepSeededEnemy(e, dt, state);
      return;
    }
    stepClassicEnemy(e, dt, state);
  }

  return { enemyUpdate };
}
