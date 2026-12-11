import { shatterChemistryIce } from "../core/chemistryReactions";
import { isInkGestureCommand } from "../core/inkGestureCommand";
import { tileDisk, withinRadius } from "../core/spatialHash";
import {
  INK_LIMITS,
  INK_GESTURE as rules,
} from "../features/ink/sim/inkAbilityConfig";
import { INK_CUE, inkCue } from "../features/ink/sim/inkCues";
import {
  coarseInkCost,
  inkPenaltyForCells,
} from "../features/ink/sim/inkEffects";
import {
  inkLine,
  inkLineContact,
  limitInkTarget,
  nudgeInkTarget,
} from "../features/ink/sim/inkGestureGeometry";
import { forceCycleWeather } from "../systems/survival/weatherSystem";
import { SIZE, hash, point } from "./config.js";
import {
  survivalInkBreak,
  survivalInkField,
  survivalInkState,
} from "./inkCombat.js";
import { survivalInkMaxHp } from "./survivalInkHealth.js";

function survivalImpulse(run, enemy, origin, speed) {
  nudgeInkTarget(enemy, origin, speed);
  if (!enemy._def)
    run.move(enemy, enemy.knockbackVx * 0.12, enemy.knockbackVy * 0.12, 4);
}

function disk(center, radius, visit) {
  const offsets = tileDisk(radius);
  for (let i = 0; i < offsets.length; i += 2)
    visit(center.x + offsets[i], center.y + offsets[i + 1]);
}

function rewriteSurvival(run, center, radius, full, protectedCell, events) {
  const { elementGrid, elementTerrain, survival, dailyClock } = run;
  const salt = (survival.seed ?? 0) ^ Math.floor(survival.age * 60);
  const light = full ? run.syncSurvivalLight() : undefined;
  const candidates = [];
  disk(center, radius, (x, y) => {
    if (
      !run.containsTile(x, y) ||
      protectedCell(x, y) ||
      elementTerrain.fireproof(x, y) ||
      survival.inkScars?.[`${x},${y}`]
    )
      return;
    if (!full) {
      candidates.push({ x, y, paper: false });
      return;
    }
    const at = point(x, y);
    const chemical = elementGrid.at(x, y)?.burning
      ? "white"
      : elementGrid.chemistry.polarity(x, y);
    const paper = chemical
      ? chemical === "white"
      : light?.getLightLevel(at.x, at.y, true).effective / 15 >=
          INK_LIMITS.polarityThreshold !==
        survivalInkState(run).inverted;
    candidates.push({ x, y, paper });
  });
  for (const { x, y, paper } of candidates) {
    if (full) {
      if (paper) elementGrid.blastGround(x, y, true, events);
      else elementGrid.scorch(x, y, 45, elementTerrain, events);
      if (Math.hypot(x - center.x, y - center.y) >= radius - 1.05) {
        survival.inkScars ??= {};
        survival.inkScars[`${x},${y}`] = true;
      }
    } else {
      const roll = hash(x, y, salt) % 4;
      if (roll === 0) elementGrid.scorch(x, y, 24, elementTerrain, events);
      else if (roll === 1)
        elementGrid.freeze(x, y, elementTerrain, events, true);
      else elementGrid.meltGround(x, y, events, false);
    }
    elementGrid.terrainChanged(x, y);
  }
  if (full) {
    const elapsed = survival.age % run.DAY_SECONDS;
    survival.age +=
      elapsed >= dailyClock.nightStart
        ? run.DAY_SECONDS - elapsed + dailyClock.duskStart / 2
        : (dailyClock.nightStart + run.DAY_SECONDS) / 2 - elapsed;
    run.dayTime = survival.age % run.DAY_SECONDS;
    forceCycleWeather(run.weatherState, "clear", rules.clearSec);
    run.weatherState.clearUntilSec = survival.age + rules.clearSec;
  } else forceCycleWeather(run.weatherState, "blizzard", 35);
  return candidates.length;
}

export function castSurvivalInkGesture(run, command) {
  if (
    run.mode !== "survival" ||
    run.phase !== "play" ||
    (command !== "reshape" && !isInkGestureCommand(command))
  )
    return false;
  const ink = survivalInkState(run, true);
  if (ink.cooldown > 0) {
    run.say(`Reshape ready in ${Math.ceil(ink.cooldown)}s.`);
    return false;
  }
  const { survival, player, elementGrid } = run;
  const { stage, protectedCell } = survivalInkField(run);
  const hero = run.worldCell(player);
  const gesture = command === "reshape" ? "circle" : command.gestureType;
  const target =
    command === "reshape"
      ? hero
      : command.gestureType === "slash"
        ? command.start
        : command.center;
  const center = limitInkTarget(hero, target, rules.maxReachTiles);
  const bound = (origin, target) => {
    if (run.containsTile(target.x, target.y)) return target;
    let inside = origin;
    for (const tile of inkLine(origin, target)) {
      if (!run.containsTile(tile.x, tile.y)) break;
      inside = tile;
    }
    return inside;
  };
  const start = bound(hero, center);
  const end =
    command !== "reshape" && command.gestureType === "slash"
      ? bound(start, limitInkTarget(start, command.end, rules.slashLengthTiles))
      : start;
  let at = point(start.x, start.y);
  const to = point(end.x, end.y);
  const events = [];
  let affected = 0;
  let radius = 0;
  const full = stage === 4;

  if (gesture === "slash") {
    for (const { x, y } of inkLine(start, end)) {
      if (protectedCell(x, y)) continue;
      elementGrid.chemistry.breakCrystal(x, y, events, stage, player);
      shatterChemistryIce(elementGrid.chemistry, x, y, SIZE, stage, events);
      const key = `${x},${y}`;
      if (
        full &&
        !run.elementTerrain.fireproof(x, y) &&
        !survival.inkScars?.[key]
      ) {
        survival.inkScars ??= {};
        survival.inkScars[key] = true;
        affected++;
      }
    }
    for (const enemy of run.enemies) {
      const cell = run.worldCell(enemy);
      if (enemy.hp <= 0 || protectedCell(cell.x, cell.y)) continue;
      const contact = inkLineContact(at, to, enemy);
      if (contact.distance > rules.slashWidthTiles * SIZE) continue;
      const dx = contact.distance > 1 ? contact.x : to.x - at.x;
      const dy = contact.distance > 1 ? contact.y : to.y - at.y;
      const length = Math.hypot(dx, dy) || 1;
      const hit = run.strikeEnemy(
        enemy,
        rules.slashDamage,
        dx / length,
        dy / length,
      );
      if (hit.power > 0 && enemy.hp > 0)
        survivalImpulse(
          run,
          enemy,
          { x: enemy.x - dx, y: enemy.y - dy },
          rules.circleKnockback * rules.slashKnockback,
        );
    }
  } else if (gesture === "circle") {
    radius = full
      ? INK_LIMITS.reshapeRadiusTiles
      : INK_LIMITS.coarseReshapeRadiusTiles;
    affected = rewriteSurvival(run, start, radius, full, protectedCell, events);
    if (command !== "reshape")
      for (const enemy of run.enemies) {
        const cell = run.worldCell(enemy);
        if (
          enemy.hp > 0 &&
          !protectedCell(cell.x, cell.y) &&
          withinRadius(enemy.x - at.x, enemy.y - at.y, radius * SIZE)
        )
          survivalImpulse(run, enemy, at, rules.circleKnockback);
      }
  } else {
    const boosted =
      ink.seal &&
      withinRadius(hero.x - start.x, hero.y - start.y, rules.sealNearTiles) &&
      withinRadius(
        hero.x - ink.seal.tx,
        hero.y - ink.seal.ty,
        INK_LIMITS.sealRadiusTiles + (ink.boost ? rules.sealBonusTiles : 0),
      );
    const seal = boosted ? { x: ink.seal.tx, y: ink.seal.ty } : start;
    at = point(seal.x, seal.y);
    radius = boosted
      ? INK_LIMITS.sealRadiusTiles + rules.sealBonusTiles
      : rules.sealRadiusTiles;
    disk(seal, radius, (x, y) => {
      if (run.containsTile(x, y)) affected++;
    });
    for (const enemy of run.enemies) {
      const cell = run.worldCell(enemy);
      const status = enemy.chemistryStatus;
      if (
        enemy.hp <= 0 ||
        !withinRadius(cell.x - seal.x, cell.y - seal.y, radius) ||
        !(
          status?.wet > 0 ||
          status?.brittle > 0 ||
          survivalInkBreak(run, enemy)
        )
      )
        continue;
      const dx = enemy.x - at.x;
      const dy = enemy.y - at.y;
      const length = Math.hypot(dx, dy) || 1;
      const hit = run.strikeEnemy(
        enemy,
        rules.sealDamage,
        dx / length,
        dy / length,
        false,
        false,
      );
      if (hit.power > 0 && enemy.hp > 0)
        survivalImpulse(run, enemy, at, rules.sealKnockback);
    }
    if (boosted) ink.boost = rules.sealSec;
    else ink.stamp = { tx: seal.x, ty: seal.y, remaining: rules.sealSec };
  }

  if (full) {
    const previous = survivalInkMaxHp(survival);
    const penalty = Math.min(
      inkPenaltyForCells(affected),
      previous - INK_LIMITS.minMaxHpFloor,
    );
    if (penalty > 0)
      survival.inkHpPenalty = (survival.inkHpPenalty ?? 0) + penalty;
    player.hp = Math.min(player.hp, survivalInkMaxHp(survival));
  } else {
    const vitals = { hp: player.hp, hunger: survival.hunger };
    coarseInkCost(vitals);
    player.hp = vitals.hp;
    survival.hunger = vitals.hunger;
  }
  ink.cooldown = INK_LIMITS.reshapeCooldownSec;
  inkCue(events, INK_CUE.gesture, at.x, at.y, {
    gesture,
    endX: to.x,
    endY: to.y,
    radius: radius * SIZE,
  });
  run.presentElements(events);
  run.renderHud();
  run.writeSave();
  return true;
}
