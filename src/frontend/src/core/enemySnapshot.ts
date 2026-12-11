import type { BossFsm, BossStrike } from "@/systems/combat/bossFsm";
import { readChemistryStatus } from "./chemistryStatus";
import { BOSS_PHASES } from "./combatConstants";
import { SnapshotError, isRecord } from "./saveMigration";
import { enemyMaxHealth } from "./spatialEncounters";
import type { EnemyPhase, EnemyState, Systems } from "./types";

export type Rec = Record<string, unknown>;

export function num(
  v: unknown,
  field: string,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
    throw new SnapshotError(`invalid_${field}`);
  return v;
}
export function int(
  v: unknown,
  field: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const n = num(v, field, min, max);
  if (!Number.isInteger(n)) throw new SnapshotError(`invalid_${field}`);
  return n;
}
export function str(v: unknown, field: string): string {
  if (typeof v !== "string" || v.length === 0)
    throw new SnapshotError(`invalid_${field}`);
  return v;
}
export function rec(v: unknown, field: string): Rec {
  if (!isRecord(v)) throw new SnapshotError(`invalid_${field}`);
  return v;
}

const PHASES: readonly EnemyPhase[] = [
  "idle",
  "SKIRT_LIGHT",
  "chase",
  "windup",
  "attack",
  "recovery",
];

export function readEnemies(
  raw: unknown,
  sys: Systems,
): Record<string, EnemyState> {
  const out: Record<string, EnemyState> = {};
  for (const [id, v] of Object.entries(rec(raw, "enemies"))) {
    const e = rec(v, "enemy");
    const def = sys.data.enemies.get(str(e.enemyId, "enemy_id"));
    if (!def) throw new SnapshotError("invalid_enemy_id");
    const phase = PHASES.find((p) => p === e.phase);
    if (!phase) throw new SnapshotError("invalid_enemy_phase");
    const homeX = num(e.homeX, "enemy_pos");
    const homeY = num(e.homeY, "enemy_pos");
    out[id] = {
      id,
      enemyId: def.id,
      targetId: typeof e.targetId === "string" ? e.targetId : undefined,
      threatId: typeof e.threatId === "string" ? e.threatId : undefined,
      threatUntil: num(e.threatUntil ?? 0, "threat_time", 0),
      retreating: e.retreating === true,
      persistent:
        e.persistent === true || sys.world.spawns.has(String(e.spawnId)),
      chemistryStatus: readChemistryStatus(e.chemistryStatus),
      taskLocked: e.taskLocked === true,
      playerInteracted: e.playerInteracted === true,
      boss: e.boss === true || Boolean(def.phases),
      category:
        e.category === "neutral" ||
        e.category === "elite" ||
        e.category === "hostile"
          ? e.category
          : undefined,
      spawnId: str(e.spawnId, "spawn_id"),
      homeX,
      homeY,
      x: num(e.x, "enemy_pos"),
      y: num(e.y, "enemy_pos"),
      hp: num(
        e.hp,
        "enemy_hp",
        Number.MIN_VALUE,
        enemyMaxHealth(def.maxHp, sys, homeX, homeY),
      ),
      phase,
      phaseSec: num(e.phaseSec ?? 0, "enemy_timer", -10, 60),
      cooldownSec: num(e.cooldownSec ?? 0, "enemy_timer", 0, 60),
      dirX: num(e.dirX ?? 0, "enemy_dir", -1, 1),
      dirY: num(e.dirY ?? 1, "enemy_dir", -1, 1),
      moveIndex: int(e.moveIndex ?? 0, "enemy_move"),
      hitDone: e.hitDone === true,
      aimX: e.aimX === undefined ? undefined : num(e.aimX, "enemy_aim"),
      aimY: e.aimY === undefined ? undefined : num(e.aimY, "enemy_aim"),
      wardenPhase:
        e.wardenPhase === undefined
          ? undefined
          : int(e.wardenPhase, "warden_phase"),
      bossFsm:
        e.bossFsm === undefined
          ? undefined
          : readBossFsm(e.bossFsm, def.phases?.length ?? 1),
      hurtTimer: num(e.hurtTimer ?? 0, "enemy_hurt", 0, 1),
      knockbackTimer: num(e.knockbackTimer ?? 0, "enemy_knockback", 0, 1),
      knockbackVx: num(e.knockbackVx ?? 0, "enemy_knockback"),
      knockbackVy: num(e.knockbackVy ?? 0, "enemy_knockback"),
      nightRound:
        e.nightRound === null || e.nightRound === undefined
          ? null
          : int(e.nightRound, "night_round"),
    };
  }
  return out;
}

export function readBossStrike(raw: unknown): BossStrike {
  const value = rec(raw, "boss_strike");
  return {
    cycle: int(value.cycle, "boss_cycle"),
    segment: int(value.segment, "boss_segment", 0, 2),
  };
}

function readBossFsm(raw: unknown, profiles: number): BossFsm {
  const value = rec(raw, "boss_fsm");
  const phase = BOSS_PHASES.find((p) => p === value.phase);
  const tier = value.tier;
  if (
    !phase ||
    (tier !== 1 && tier !== 2) ||
    typeof value.striking !== "boolean" ||
    (value.striking && phase !== "combo")
  )
    throw new SnapshotError("invalid_boss_fsm");
  const durationSec = num(value.durationSec, "boss_duration", 0, 60);
  return {
    ...readBossStrike(value),
    phase,
    tier,
    durationSec,
    remainingSec: num(value.remainingSec, "boss_remaining", 0, durationSec),
    striking: value.striking,
    parryMask: int(value.parryMask, "boss_parries", 0, 7),
    profile: int(value.profile, "boss_profile", 0, profiles - 1),
  };
}
