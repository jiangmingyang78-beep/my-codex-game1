import { remainingEffectTime } from "../core/gas/gameplayEffects";
import { withinRadius } from "../core/spatialHash";
import {
  INK_GESTURE,
  INK_LIMITS,
  INK_RESONANCE,
} from "../features/ink/sim/inkAbilityConfig";
import {
  inkAbsorbMultiplier,
  inkBreakPolarity,
} from "../features/ink/sim/inkCounter";
import { resolveEnemyPolarity } from "../features/ink/sim/inkResonance";
import { hearth } from "../systems/survival/campProjects";
import { SIZE } from "./config.js";

const worlds = new WeakMap();
export function survivalInkState(run, create = false) {
  let ink = worlds.get(run.survival);
  if (!ink && create) {
    ink = {
      stage: 0,
      sec: 0,
      cooldown: 0,
      shiftCooldown: 0,
      inverted: false,
      seal: null,
      stamp: null,
      boost: 0,
    };
    worlds.set(run.survival, ink);
  }
  return ink;
}

export function survivalInkField(run) {
  const ink = survivalInkState(run);
  return {
    stage: ink?.stage ?? 0,
    protectedCell: (x, y) =>
      Boolean(
        (ink?.seal &&
          withinRadius(
            x - ink.seal.tx,
            y - ink.seal.ty,
            INK_LIMITS.sealRadiusTiles +
              (ink.boost ? INK_GESTURE.sealBonusTiles : 0),
          )) ||
          (ink?.stamp &&
            withinRadius(
              x - ink.stamp.tx,
              y - ink.stamp.ty,
              INK_GESTURE.sealRadiusTiles,
            )),
      ),
  };
}

const keys = new Set(["c", "v", "z", "r"]);

function activeInk(run) {
  if (run.mode !== "survival" || !INK_RESONANCE.survival.enabled) return;
  const ink = worlds.get(run.survival);
  if (ink?.stage === 4) return ink;
}

function survivalHeroInkPolarity(run) {
  const ink = activeInk(run);
  if (!ink) return null;
  const { x, y } = run.player;
  const tx = Math.floor(x / SIZE);
  const ty = Math.floor(y / SIZE);
  if (survivalInkField(run).protectedCell(tx, ty)) return "neutral";
  const chemical = run.elementGrid?.chemistry;
  const override = run.elementGrid?.at(tx, ty)?.burning
    ? "white"
    : chemical?.polarity(tx, ty);
  if (override) return override;
  const light = run.syncSurvivalLight().getLightLevel(x, y, true);
  const white = light.effective / 15 >= INK_LIMITS.polarityThreshold;
  return white !== ink.inverted ? "white" : "black";
}

export function survivalEnemyInkPolarity(run, enemy) {
  const ink = activeInk(run);
  if (!ink) return;
  const def = enemy._def;
  return resolveEnemyPolarity(
    def?.inkPolarity,
    enemy.enemyId ?? def?.id ?? "",
    enemy.id,
    ink.sec,
    enemy.boss || enemy.max > 2 ? INK_RESONANCE.survival.eliteSwapSec : 0,
  );
}

function setReadout(run, polarity) {
  const badge = run.$("survivalInkPolarity");
  badge.hidden = !polarity;
  const text =
    polarity === "white"
      ? "White · Paper"
      : polarity === "black"
        ? "Black · Ink"
        : "Cinnabar";
  if (polarity && badge.textContent !== text) badge.textContent = text;
}

export function survivalInkKey(run, key) {
  if (
    run.mode !== "survival" ||
    !run.survival ||
    !INK_RESONANCE.survival.enabled ||
    !keys.has(key)
  )
    return false;
  const ink = survivalInkState(run, key === "c");
  if (!ink) return false;
  if (key === "v") {
    ink.stage = 0;
    ink.inverted = false;
    ink.seal = null;
    ink.boost = 0;
    ink.shiftCooldown = 0;
    setReadout(run, null);
    run.setMessage("Color restored.");
  } else if (key === "c" && ink.stage < 4 && ink.shiftCooldown === 0) {
    ink.stage++;
    ink.shiftCooldown = INK_LIMITS.stageStepCooldownSec;
    run.setMessage(
      ink.stage === 4
        ? "Return to Ink · [Z] Seal · [R] Invert"
        : `Ink shift ${ink.stage}/4`,
    );
  } else if (ink.stage > 0) {
    if (key === "z") {
      ink.boost = 0;
      ink.seal = ink.seal
        ? null
        : {
            tx: Math.floor(run.player.x / SIZE),
            ty: Math.floor(run.player.y / SIZE),
          };
    } else if (ink.stage === 4 && key === "r" && ink.cooldown === 0) {
      ink.inverted = !ink.inverted;
      ink.cooldown = INK_LIMITS.reshapeCooldownSec;
    }
  }
  if (ink.stage === 4 && key !== "v")
    setReadout(run, survivalHeroInkPolarity(run));
  return true;
}

export function tickSurvivalInk(run, dt) {
  const ink = worlds.get(run.survival);
  if (!ink) {
    const badge = run.$("survivalInkPolarity");
    if (badge && !badge.hidden) badge.hidden = true;
    return;
  }
  ink.shiftCooldown = remainingEffectTime(ink.shiftCooldown, dt);
  ink.cooldown = remainingEffectTime(ink.cooldown, dt);
  ink.boost = remainingEffectTime(ink.boost, dt);
  if (ink.stamp) {
    ink.stamp.remaining = remainingEffectTime(ink.stamp.remaining, dt);
    if (!ink.stamp.remaining) ink.stamp = null;
  }
  if (ink.stage === 4) {
    ink.sec += dt;
    setReadout(run, survivalHeroInkPolarity(run));
  }
}

export function survivalInkAbsorb(run, source, damage) {
  const multiplier = inkAbsorbMultiplier(survivalHeroInkPolarity(run), source);
  if (multiplier === 1) return damage;
  const { survival, player } = run;
  const previous = survival.fuel;
  survival.fuel = Math.min(
    hearth.capacity,
    previous + INK_RESONANCE.absorbFuel,
  );
  if (previous === 0 && survival.fuel > 0) run.invalidateHeatSources();
  run.sound("heal");
  run.sparks(player.x, player.y, "#eee3ce", 6, "water");
  return damage * multiplier;
}

export function survivalInkBreak(run, enemy) {
  return inkBreakPolarity(
    survivalHeroInkPolarity(run),
    survivalEnemyInkPolarity(run, enemy),
  );
}
