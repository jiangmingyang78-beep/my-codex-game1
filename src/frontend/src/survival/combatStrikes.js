import { applyEnemyHit } from "../shared/monsterCatalog.js";
import { survivalEnemyLoot } from "../systems/survival/frontierEcology.ts";
import { distance } from "./config.js";

const strikeKinds = ["", "strike", "finisher", "boss"];

export function createCombatStrikes(deps) {
  const {
    ATTACK_PATH_STEP,
    altars,
    getState,
    clearAt,
    move,
    sound,
    impact,
    sparks,
    rect,
    setMessage,
    loadout,
  } = deps;

  function attackable(enemy) {
    const { lit } = getState();
    return enemy.hp > 0 && (enemy.id !== "keeper" || lit.size === 3);
  }

  function shieldRaised(enemy) {
    return (
      enemy.id === "shield" &&
      !enemy.wind &&
      !enemy.charge &&
      !(enemy.exposed > 0)
    );
  }

  function sparkCombatHit(x, y, finishing, dx, dy) {
    sparks(x, y, "#ffe1a3", finishing ? 15 : 9, "metal", dx, dy);
  }

  function defeatFeedback(enemy) {
    deps.onDefeated();
    sparks(enemy.x, enemy.y, "#fd9c72", 13, "ember");
  }

  function strikeEnemy(
    enemy,
    damage,
    dx,
    dy,
    fromFacility = false,
    melee = true,
  ) {
    if (enemy._def)
      return strikeSurvivalEnemy(enemy, damage, dx, dy, fromFacility, melee);
    const { drops } = getState();
    const angle = enemy.shieldAngle ?? Math.PI;
    if (
      shieldRaised(enemy) &&
      -(Math.cos(angle) * dx + Math.sin(angle) * dy) > 0.5
    ) {
      sparks(enemy.x, enemy.y - 6, "#eac997", 6, "metal", -dx, -dy);
      return { power: 0, x: enemy.x, y: enemy.y };
    }
    const isKeeper = enemy.id === "keeper";
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.stun = isKeeper ? 0.15 : 0.22;
    enemy.wind = 0;
    enemy.charge = 0;
    enemy.rest = 0.55;
    const power = enemy.hp > 0 ? 1 : isKeeper ? 3 : 2;
    const shove = isKeeper ? 4 : power === 2 ? 10 : 7;
    move(enemy, dx * shove, dy * shove, 4);
    sparkCombatHit(enemy.x, enemy.y - 4, power !== 1, dx, dy);
    if (enemy.hp === 0) {
      defeatFeedback(enemy);
      if (enemy.max > 2 && !isKeeper) drops.push(deps.healingDrop(enemy));
      const altar = altars.find((value) => value.guard === enemy.id);
      if (altar) {
        setMessage(
          `${altar.region}The guards have fallen. Now we can light the altar.`,
        );
      }
      if (isKeeper) {
        setMessage(
          "Ashes guard down. Close to the fire, press E to get it back.",
        );
      }
      if (enemy.id === "shield") {
        setMessage("The shield has been defeated. the camp is commissioned.");
      }
      deps.renderAdventureQuests();
    }
    return { power, x: enemy.x, y: enemy.y };
  }

  function strikeSurvivalEnemy(
    enemy,
    damage,
    dx,
    dy,
    fromFacility,
    melee = true,
  ) {
    const run = getState();
    const { player, survival, drops, navigation } = run;
    const charm =
      !fromFacility &&
      carriesMythItem(survival.stock, "peachwood_charm") &&
      (enemy.raid || enemy._def?.faction === "shadow")
        ? gearEffect("peachwood_charm")
        : undefined;
    const polarity = !fromFacility && survivalInkBreak(run, enemy);
    const brittle = !fromFacility && melee && consumeBrittle(enemy);
    if (brittle) {
      const events = [];
      chemistryCue(
        events,
        polarity ? "polarity_shatter" : "shatter",
        enemy.x,
        enemy.y,
        survivalInkField(run).stage,
      );
      deps.presentElements(events);
    }
    enemy.playerInteracted = true;
    applyEnemyHit(
      enemy,
      damage *
        (charm?.shadowDamageMultiplier ?? 1) *
        (polarity ? INK_RESONANCE.breakDamageMultiplier : 1) *
        (brittle ? chemistryRules.shatterMultiplier : 1),
      fromFacility === "ward" ? enemy : player,
      {
        config: enemy._def,
        knockbackMultiplier: polarity
          ? INK_RESONANCE.breakKnockbackMultiplier
          : 1,
        emitEvent(type, x, y, payload) {
          if (type === "combat.hit") {
            sparkCombatHit(x, y - 4, payload.kind !== "strike", dx, dy);
          }
        },
        onEnemyKilled(targetEnemy) {
          defeatFeedback(targetEnemy);
          const max = targetEnemy.baseMax ?? targetEnemy.max;
          const loot = survivalEnemyLoot(max);
          deps.dropGroundItems(targetEnemy, loot.stock);
          if (loot.healing) drops.push(deps.healingDrop(targetEnemy));
        },
      },
    );
    enemy.hp = Math.max(0, enemy.hp);
    if (polarity) sparks(enemy.x, enemy.y - 4, "#f5ebd6", 7, "magic", dx, dy);
    if (charm) {
      enemy.knockbackVx *= charm.knockbackMultiplier;
      enemy.knockbackVy *= charm.knockbackMultiplier;
    }
    if (enemy.hp === 0 && (enemy.encounterEnemyKey || enemy.raid)) {
      if (enemy.raid) deps.tickRaid();
      deps.writeSave();
    }
    if (!fromFacility && survival.stock.emberBlade > 0) {
      const cell = deps.worldCell(enemy);
      const events = [];
      run.elementGrid?.chemistry.requestHeat(cell.x, cell.y);
      navigation.ignite(cell.x, cell.y, events);
      deps.presentElements(events);
      enemy.knockbackVx *= 1.45;
      enemy.knockbackVy *= 1.45;
      enemy.knockbackTimer = 0.18;
      sparks(enemy.x, enemy.y - 4, "#ff8a4c", 8, "ember", dx, dy);
    }
    return { power: enemy.hp > 0 ? 1 : 2, x: enemy.x, y: enemy.y };
  }

  function strikeFeedback(result, dx, dy) {
    const { player } = getState();
    if (result.power === 0) {
      sound("block", (result.x - player.x) / 48);
      setMessage(
        "Shields are blocking the front. Go around the back, or wait until it hits the back.",
      );
      return;
    }
    const kind = strikeKinds[result.power];
    impact(kind, result.x, result.y, dx, dy);
    sound(kind === "strike" ? "hit" : kind, (result.x - player.x) / 48);
  }

  function arrowTarget(enemies, arrow) {
    for (let i = 0, count = enemies.length; i < count; i++) {
      const enemy = enemies[i];
      if (!attackable(enemy)) continue;
      const radius = enemy.id === "keeper" ? 12 : 8;
      const dx = enemy.x - arrow.x;
      const dy = enemy.y - arrow.y;
      if (
        Math.abs(dx) < radius &&
        Math.abs(dy) < radius &&
        distance(enemy, arrow) < radius
      )
        return enemy;
    }
  }

  function advanceArrows(dt) {
    const { enemies, hitStop } = getState();
    const gear = loadout();
    if (!gear) return;
    for (let i = gear.arrows.length - 1; i >= 0; i--) {
      const arrow = gear.arrows[i];
      const travel = Math.min(arrow.left, 210 * dt);
      let spent = 0;
      let done = false;
      while (spent < travel) {
        const step = Math.min(ATTACK_PATH_STEP, travel - spent);
        const x = arrow.x + arrow.dx * step;
        const y = arrow.y + arrow.dy * step;
        spent += step;
        if (!clearAt(x, y, 1)) {
          sparks(
            arrow.x,
            arrow.y - 4,
            "#c4b49a",
            4,
            "wood",
            -arrow.dx,
            -arrow.dy,
          );
        } else {
          arrow.x = x;
          arrow.y = y;
          const enemy = arrowTarget(enemies, arrow);
          if (!enemy) continue;
          strikeFeedback(
            strikeEnemy(enemy, arrow.damage, arrow.dx, arrow.dy, false, false),
            arrow.dx,
            arrow.dy,
          );
        }
        done = true;
        break;
      }
      arrow.left -= spent;
      if (done || arrow.left <= 0) gear.arrows.splice(i, 1);
      if (hitStop > 0) return;
    }
  }

  function drawArrows() {
    const gear = loadout();
    if (!gear) return;
    for (const arrow of gear.arrows) {
      for (let i = 0; i < 8; i++) {
        rect(
          i < 2 ? "#f8e3b1" : "#bc966b",
          arrow.x - arrow.dx * i,
          arrow.y - 5 - arrow.dy * i,
          1,
          1,
        );
      }
    }
  }

  return {
    attackable,
    shieldRaised,
    strikeEnemy,
    strikeSurvivalEnemy,
    strikeFeedback,
    advanceArrows,
    drawArrows,
  };
}
import { chemistryCue } from "../core/chemistryCue";
import { consumeBrittle } from "../core/chemistryStatus";
import { chemistryRules } from "../core/elementAttributes";
import { INK_RESONANCE } from "../features/ink/sim/inkAbilityConfig";
import { carriesMythItem, gearEffect } from "../systems/myth/mythEquipment.ts";
import { survivalInkBreak, survivalInkField } from "./inkCombat.js";
