import { shatterChemistryIce } from "@/core/chemistryReactions";
import { EVT, makeEvent } from "@/core/events";
import {
  type InkGestureCommand,
  type InkTile,
  isInkGestureCommand,
} from "@/core/inkGestureCommand";
import { tileDisk, withinRadius } from "@/core/spatialHash";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { hitEnemy } from "@/systems/combat/enemyDamage";
import { runTerrain } from "@/systems/world/runTerrain";
import { INK_LIMITS, INK_GESTURE as rules } from "./inkAbilityConfig";
import { inkBreakPolarity } from "./inkCounter";
import { INK_CUE, inkCue } from "./inkCues";
import {
  applyInkHpPenalty,
  coarseInkCost,
  inkPenaltyForCells,
} from "./inkEffects";
import {
  inkLine,
  inkLineContact,
  limitInkTarget,
  nudgeInkTarget,
} from "./inkGestureGeometry";
import { castReshapeHeavenEarth } from "./inkGridBake";
import {
  getInkState,
  heroCombatPolarity,
  isInsideInkSeal,
  isTileScarred,
  scarKey,
} from "./inkPolarity";
import { enemyInkPolarity } from "./inkResonance";

export function castInkGesture(
  state: RunState,
  sys: Systems,
  command: InkGestureCommand,
  events: GameEvent[],
): boolean {
  if (!isInkGestureCommand(command)) return false;
  const ink = getInkState(state);
  if (ink.reshapeCooldownSec > 0) {
    castReshapeHeavenEarth(state, sys, events);
    return false;
  }
  const { world } = sys;
  const { tileSize: size } = world;
  const toTile = (p: InkTile) => ({
    x: Math.floor(p.x / size),
    y: Math.floor(p.y / size),
  });
  const pixels = (p: InkTile) => ({
    x: (p.x + 0.5) * size,
    y: (p.y + 0.5) * size,
  });
  const clip = (p: InkTile) => ({
    x: Math.min(world.widthTiles - 1, Math.max(0, p.x)),
    y: Math.min(world.heightTiles - 1, Math.max(0, p.y)),
  });
  const hero = toTile(state.hero);
  const target = (p: InkTile) =>
    clip(limitInkTarget(hero, p, rules.maxReachTiles));
  const protectedTile = (p: InkTile) => isInsideInkSeal(state, p.x, p.y);
  const gesture = command.gestureType;
  const center = target(gesture === "slash" ? command.start : command.center);
  const end =
    gesture === "slash"
      ? clip(limitInkTarget(center, command.end, rules.slashLengthTiles))
      : center;
  const at = pixels(center);
  const to = pixels(end);
  let radius = 0;
  let affected = 0;
  const scarTiles: { tx: number; ty: number }[] = [];

  if (gesture === "slash") {
    const terrain = runTerrain(state, sys);
    for (const tile of inkLine(center, end)) {
      const { x, y } = tile;
      if (protectedTile(tile)) continue;
      state.elements.chemistry.breakCrystal(
        x,
        y,
        events,
        ink.stage,
        state.hero,
      );
      shatterChemistryIce(
        state.elements.chemistry,
        x,
        y,
        size,
        ink.stage,
        events,
      );
      if (
        ink.stage === 4 &&
        !terrain.fireproof(x, y) &&
        !isTileScarred(state, x, y)
      ) {
        ink.scarMask.add(scarKey(x, y));
        scarTiles.push({ tx: x, ty: y });
        affected++;
      }
    }
    for (const enemy of Object.values(state.enemiesById)) {
      if (enemy.hp <= 0 || protectedTile(toTile(enemy))) continue;
      const contact = inkLineContact(at, to, enemy);
      if (contact.distance > rules.slashWidthTiles * size) continue;
      const along =
        at.x === to.x && at.y === to.y
          ? { x: state.hero.facingX, y: state.hero.facingY }
          : { x: to.x - at.x, y: to.y - at.y };
      const shove = contact.distance > 1 ? contact : along;
      if (
        hitEnemy(
          state,
          sys,
          enemy,
          rules.slashDamage,
          events,
          undefined,
          { x: enemy.x - shove.x, y: enemy.y - shove.y },
          true,
        ) &&
        enemy.hp > 0
      ) {
        enemy.knockbackVx = (enemy.knockbackVx ?? 0) * rules.slashKnockback;
        enemy.knockbackVy = (enemy.knockbackVy ?? 0) * rules.slashKnockback;
      }
    }
  } else if (gesture === "circle") {
    radius =
      ink.stage === 4
        ? INK_LIMITS.reshapeRadiusTiles
        : INK_LIMITS.coarseReshapeRadiusTiles;
    castReshapeHeavenEarth(state, sys, events, false, center);
    for (const enemy of Object.values(state.enemiesById)) {
      if (
        enemy.hp > 0 &&
        !protectedTile(toTile(enemy)) &&
        withinRadius(enemy.x - at.x, enemy.y - at.y, radius * size)
      )
        nudgeInkTarget(enemy, at, rules.circleKnockback);
    }
  } else {
    const boosted =
      ink.seal?.active &&
      withinRadius(hero.x - center.x, hero.y - center.y, rules.sealNearTiles) &&
      withinRadius(
        hero.x - ink.seal.tx,
        hero.y - ink.seal.ty,
        ink.seal.radiusTiles + (ink.sealBoostSec ? rules.sealBonusTiles : 0),
      );
    const seal = boosted
      ? ink.seal!
      : {
          tx: center.x,
          ty: center.y,
          ...at,
          active: true,
          radiusTiles: rules.sealRadiusTiles,
        };
    radius = seal.radiusTiles + (boosted ? rules.sealBonusTiles : 0);
    const footprint = tileDisk(radius);
    for (let i = 0; i < footprint.length; i += 2) {
      const x = seal.tx + footprint[i];
      const y = seal.ty + footprint[i + 1];
      if (x >= 0 && y >= 0 && x < world.widthTiles && y < world.heightTiles)
        affected++;
    }
    const polarity = heroCombatPolarity(state, sys);
    for (const enemy of Object.values(state.enemiesById)) {
      const tile = toTile(enemy);
      if (
        enemy.hp <= 0 ||
        !withinRadius(tile.x - seal.tx, tile.y - seal.ty, radius)
      )
        continue;
      const status = enemy.chemistryStatus;
      if (
        !(status && (status.wet > 0 || status.brittle > 0)) &&
        !inkBreakPolarity(polarity, enemyInkPolarity(state, sys, enemy))
      )
        continue;
      if (
        hitEnemy(
          state,
          sys,
          enemy,
          rules.sealDamage,
          events,
          undefined,
          seal,
        ) &&
        enemy.hp > 0
      )
        nudgeInkTarget(enemy, seal, rules.sealKnockback);
    }
    if (boosted) ink.sealBoostSec = rules.sealSec;
    else ink.spellSeal = { ...seal, remaining: rules.sealSec };
    at.x = seal.x;
    at.y = seal.y;
  }

  if (gesture !== "circle") {
    ink.reshapeCooldownSec = INK_LIMITS.reshapeCooldownSec;
    ink.erosionSec = Math.max(
      ink.erosionSec,
      INK_LIMITS.erosionDurationSec * (ink.stage === 4 ? 1 : 0.7),
    );
    if (ink.stage < 4) coarseInkCost(state.hero);
    else {
      const penalty = applyInkHpPenalty(
        state,
        sys,
        inkPenaltyForCells(affected),
      );
      ink.recentModifiedCells += affected;
      if (penalty)
        events.push(
          makeEvent(EVT.notice, at.x, at.y, {
            tone: "warn",
            message: `HP Cap -${penalty}`,
          }),
        );
    }
  }
  inkCue(events, INK_CUE.gesture, at.x, at.y, {
    gesture,
    endX: to.x,
    endY: to.y,
    radius: radius * size,
    scarTiles,
  });
  return true;
}
