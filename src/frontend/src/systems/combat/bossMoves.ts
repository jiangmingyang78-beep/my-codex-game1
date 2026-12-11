import type { EnemyDef, EnemyPhaseStage } from "@/core/dataTypes";
import type { EnemyState } from "@/core/types";
import type { BossBeat } from "./bossFsm";
import { categoryOf } from "./spawnRules";

export interface BossMove extends BossBeat {
  kind: "sweep" | "charge" | "lunge" | "projectile" | "aoe";
  triggerTiles: number;
  reachTiles: number;
  arcDegrees: number;
  damage: number;
  projectileSpeed?: number;
  projectileLifetime?: number;
}

const specialBosses = new Set([
  "front_shield",
  "pack_howl",
  "immobile_turret",
  "light_phase",
]);

export function isBossCombatEnemy(enemy: EnemyState, def: EnemyDef): boolean {
  return (
    enemy.boss === true ||
    def.seedType === "warden_phase" ||
    def.attack.type === "alternating" ||
    (enemy.category ?? categoryOf(enemy.enemyId)) === "elite" ||
    (def.specialKey !== undefined && specialBosses.has(def.specialKey))
  );
}

type BossPattern = { speed: number; moves: [BossMove, BossMove, BossMove] };
const patterns = new WeakMap<EnemyDef, Map<number, BossPattern[]>>();

export function bossProfileAtHealth(def: EnemyDef, hp: number): number {
  let profile = 0;
  for (const [i, stage] of (def.phases ?? []).entries())
    if (hp / def.maxHp <= stage.hpThreshold) profile = i;
  return profile;
}

function normalizedMove(
  def: EnemyDef,
  attack: EnemyDef["attack"],
  stage?: EnemyPhaseStage,
  slot = 0,
): BossMove {
  const move = attack.moves?.[slot] ?? attack;
  const seed = stage?.seedType ?? def.seedType;
  const kind =
    seed === "ranged_telegraph"
      ? (attack.mode ?? "projectile")
      : seed === "lunge"
        ? "lunge"
        : move.type === "charge" ||
            move.type === "lunge" ||
            move.type === "projectile"
          ? move.type
          : "sweep";
  const projectileSpeed = move.projectileSpeedPxPerSec ?? 140;
  const projectileLifetime = move.projectileLifetimeSec ?? 2;
  const triggerTiles =
    move.triggerRangeTiles ??
    attack.triggerTiles ??
    attack.preferredTiles ??
    attack.reachTiles ??
    2;
  const reachTiles =
    kind === "aoe"
      ? (attack.radiusTiles ?? 1.4)
      : kind === "charge" || kind === "lunge"
        ? (move.distanceTiles ?? 2.5)
        : kind === "projectile"
          ? triggerTiles
          : (move.rangeTiles ?? attack.reachTiles ?? 1.6);
  return {
    kind,
    triggerTiles,
    reachTiles,
    arcDegrees: move.arcDegrees ?? 130,
    damage: stage?.overrides?.attackDamage ?? def.attackDamage,
    windupSec: Math.max(0.46, move.windupSec ?? 0.5),
    delayedSlash: move.delayedSlash ?? attack.delayedSlash,
    activeSec:
      move.travelSec ?? attack.dashDurationSec ?? move.activeSec ?? 0.13,
    recoverySec: Math.max(
      0.55,
      move.recoverySec ?? attack.recoverSec ?? attack.cooldownSec ?? 0.65,
    ),
    ...(kind === "projectile" && { projectileSpeed, projectileLifetime }),
  };
}

function makePattern(
  def: EnemyDef,
  windupMultiplier: number,
  stage?: EnemyPhaseStage,
): BossPattern {
  const attack = { ...def.attack, ...stage?.overrides?.attack };
  const first = normalizedMove(def, attack, stage);
  const next = def.attack.moves?.[1]
    ? normalizedMove(def, attack, stage, 1)
    : { ...first };
  if (
    !def.attack.moves?.[1] &&
    (first.kind === "lunge" || first.kind === "charge")
  ) {
    next.kind = "sweep";
    next.reachTiles = 1.85;
    next.activeSec = 0.14;
  }
  first.delayedSlash &&= first.kind === "sweep";
  next.delayedSlash &&= next.kind === "sweep";
  next.windupSec = Math.max(0.9, next.windupSec);
  const finisher: BossMove = {
    ...next,
    kind: "aoe",
    delayedSlash: false,
    reachTiles: Math.max(
      2.5,
      first.kind === "aoe" ? first.reachTiles + 0.8 : 0,
    ),
    windupSec: 1.05,
    activeSec: 0.18,
    recoverySec: 0.8,
  };
  const moves: BossPattern["moves"] = [first, next, finisher];
  for (const move of moves) move.windupSec *= windupMultiplier;
  return {
    speed: stage?.overrides?.moveSpeedPxPerSec ?? def.moveSpeedPxPerSec,
    moves,
  };
}

export function bossPattern(
  def: EnemyDef,
  profile: number,
  windupMultiplier = 1,
): BossPattern {
  let variants = patterns.get(def);
  if (!variants) {
    variants = new Map();
    patterns.set(def, variants);
  }
  let list = variants.get(windupMultiplier);
  if (!list) {
    list = def.phases?.length
      ? def.phases.map((stage) => makePattern(def, windupMultiplier, stage))
      : [makePattern(def, windupMultiplier)];
    variants.set(windupMultiplier, list);
  }
  return list[profile] ?? list[0];
}
