import type { BossFsm, BossStrike } from "@/systems/combat/bossFsm";
import type { EmberBoonState } from "@/systems/combat/emberBoons";
import type { TensionState } from "@/systems/combat/tensionDirector";
import { heroMaxHp } from "@/systems/itemEffects";
import {
  BOON_OFFER_SIZE,
  BOON_SOURCES,
  BOSS_PHASES,
  TENSION_PHASES,
} from "./combatConstants";
import { SnapshotError, isRecord } from "./saveMigration";
import { type Rec, int, num, rec, str } from "./snapshotFields";
import type {
  BuffState,
  EnemyPhase,
  EnemyState,
  GroundLoot,
  HeroState,
  Inventory,
  ObjectChange,
  Projectile,
  RunState,
  Systems,
} from "./types";

const PHASES: readonly EnemyPhase[] = [
  "idle",
  "SKIRT_LIGHT",
  "chase",
  "windup",
  "attack",
  "recovery",
];

export function readHero(
  raw: unknown,
  sys: Systems,
  inventory: Inventory,
  heroId: string,
): HeroState {
  const h = rec(raw, "hero");
  const { stats } = sys.data.balance;
  return {
    x: num(h.x, "hero_x"),
    y: num(h.y, "hero_y"),
    facingX: num(h.facingX, "facing", -1, 1),
    facingY: num(h.facingY, "facing", -1, 1),
    hp: num(h.hp, "hp", 0, heroMaxHp(sys.data, inventory, heroId)),
    hunger: num(h.hunger, "hunger", 0, stats.hunger.max),
    light: num(h.light, "light", 0, stats.light.max),
    attackCooldownSec: num(h.attackCooldownSec ?? 0, "timer", 0, 60),
    attackAnimSec: num(h.attackAnimSec ?? 0, "timer", 0, 60),
    invulnerableSec: num(h.invulnerableSec ?? 0, "timer", 0, 60),
    hungerDamageSec: num(h.hungerDamageSec ?? 0, "timer", 0, 600),
    darknessDamageSec: num(h.darknessDamageSec ?? 0, "timer", 0, 600),
    inFire: h.inFire === true,
  };
}

// Previous releases allowed 30 of these drops. Existing excess stays usable.
const LEGACY_STACK_LIMIT = new Map([
  ["raw_meat", 30],
  ["pelt", 30],
  ["herb", 30],
]);

export function readInventory(raw: unknown, sys: Systems): Inventory {
  const out: Inventory = {};
  for (const [id, n] of Object.entries(rec(raw, "inventory"))) {
    const item = sys.data.items.get(id);
    if (!item) throw new SnapshotError("invalid_inventory_item");
    const count = int(
      n,
      "inventory_count",
      0,
      Math.max(item.maxStack, LEGACY_STACK_LIMIT.get(id) ?? 0),
    );
    if (count > 0) out[id] = count;
  }
  return out;
}

export function readChanges(raw: unknown): Record<string, ObjectChange> {
  const out: Record<string, ObjectChange> = {};
  for (const [id, v] of Object.entries(rec(raw, "changes"))) {
    const c = rec(v, "change");
    const change: ObjectChange = {};
    for (const key of ["gathered", "opened", "lit", "defeated"] as const)
      if (c[key] === true) change[key] = true;
    if (c.renewals !== undefined) change.renewals = int(c.renewals, "renewals");
    if (Object.hasOwn(c, "loot") && Object.keys(change).length === 0) continue;
    out[id] = change;
  }
  return out;
}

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
    out[id] = {
      id,
      enemyId: def.id,
      targetId: typeof e.targetId === "string" ? e.targetId : undefined,
      threatId: typeof e.threatId === "string" ? e.threatId : undefined,
      threatUntil: num(e.threatUntil ?? 0, "threat_time", 0),
      retreating: e.retreating === true,
      persistent:
        e.persistent === true || sys.world.spawns.has(String(e.spawnId)),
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
      homeX: num(e.homeX, "enemy_pos"),
      homeY: num(e.homeY, "enemy_pos"),
      x: num(e.x, "enemy_pos"),
      y: num(e.y, "enemy_pos"),
      hp: num(e.hp, "enemy_hp", Number.MIN_VALUE, def.maxHp),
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

function readBossStrike(raw: unknown): BossStrike {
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

export function readExtras(
  r: Rec,
  sys: Systems,
  collectedPickups: ReadonlySet<string>,
) {
  const projectiles: Projectile[] = (
    Array.isArray(r.projectiles) ? r.projectiles : []
  )
    .slice(0, sys.data.balance.limits.activeProjectiles)
    .map((v) => {
      const p = rec(v, "projectile");
      return {
        targetId: typeof p.targetId === "string" ? p.targetId : undefined,
        sourceId: typeof p.sourceId === "string" ? p.sourceId : undefined,
        bossStrike:
          p.bossStrike === undefined ? undefined : readBossStrike(p.bossStrike),
        id: str(p.id, "projectile"),
        x: num(p.x, "projectile"),
        y: num(p.y, "projectile"),
        vx: num(p.vx, "projectile"),
        vy: num(p.vy, "projectile"),
        lifeSec: num(p.lifeSec, "projectile", 0, 60),
        damage: int(p.damage, "projectile", 1, 9),
      };
    });
  const groundLoot: Record<string, GroundLoot> = {};
  for (const [id, v] of Object.entries(rec(r.groundLoot ?? {}, "loot"))) {
    const l = rec(v, "loot");
    const pickupId = typeof l.pickupId === "string" ? l.pickupId : null;
    if (pickupId && collectedPickups.has(pickupId)) continue;
    const lootId = pickupId ?? id;
    const item = sys.data.items.get(str(l.itemId, "loot_item"));
    if (!item) throw new SnapshotError("invalid_loot_item");
    groundLoot[lootId] = {
      id: lootId,
      itemId: item.id,
      count: int(l.count, "loot_count", 1, item.maxStack),
      x: num(l.x, "loot_pos"),
      y: num(l.y, "loot_pos"),
      pickupId,
      refusedNotified: false,
    };
  }
  const buffs: Record<string, BuffState> = {};
  for (const [id, v] of Object.entries(rec(r.buffs ?? {}, "buffs"))) {
    const b = rec(v, "buff");
    if (
      b.effect !== "night_light_drain_multiplier" &&
      b.effect !== "attack_speed_multiplier"
    )
      throw new SnapshotError("invalid_buff");
    buffs[id] = {
      effect: b.effect,
      multiplier:
        b.effect === "attack_speed_multiplier"
          ? num(b.multiplier, "buff", 1)
          : num(b.multiplier, "buff", 0.01, 1),
      remainingSec: num(b.remainingSec, "buff", 0.001, 3600),
    };
  }
  let nightRaid: RunState["nightRaid"] = null;
  if (isRecord(r.nightRaid)) {
    const n = r.nightRaid;
    nightRaid = {
      regionId: str(n.regionId, "raid"),
      round: int(n.round, "raid", 1),
      spawnedIds: Array.isArray(n.spawnedIds)
        ? n.spawnedIds.filter((s): s is string => typeof s === "string")
        : [],
    };
  }
  return {
    projectiles,
    groundLoot,
    buffs,
    nightRaid,
    ...(r.emberBoons === undefined
      ? {}
      : { emberBoons: readEmberBoons(r.emberBoons, sys) }),
    ...(r.tension === undefined
      ? {}
      : { tension: readTension(r.tension, sys) }),
  };
}

function readEmberBoons(raw: unknown, sys: Systems): EmberBoonState {
  const saved = rec(raw, "ember_boons");
  const catalog = sys.data.emberBoons;
  const ranks = Object.fromEntries(
    Object.entries(rec(saved.ranks, "boon_ranks")).map(([id, rank]) => {
      if (!catalog.has(id)) throw new SnapshotError("invalid_boon_id");
      return [id, int(rank, "boon_rank", 1)];
    }),
  );
  if (!Array.isArray(saved.offers))
    throw new SnapshotError("invalid_boon_offers");
  const offers = saved.offers.map((value) => {
    const offer = rec(value, "boon_offer");
    const source = BOON_SOURCES.find((s) => s === offer.source);
    if (
      !source ||
      !Array.isArray(offer.ids) ||
      offer.ids.length !== BOON_OFFER_SIZE
    )
      throw new SnapshotError("invalid_boon_offer");
    const ids = offer.ids.map((id) => str(id, "boon_id"));
    if (new Set(ids).size !== ids.length || ids.some((id) => !catalog.has(id)))
      throw new SnapshotError("invalid_boon_offer");
    return { source, ids };
  });
  return {
    ranks,
    offers,
    rngState: int(saved.rngState, "boon_rng", 0, 0xffffffff),
  };
}

function readTension(raw: unknown, sys: Systems): TensionState {
  const saved = rec(raw, "tension");
  const phase = TENSION_PHASES.find((p) => p === saved.phase);
  if (
    !phase ||
    !Array.isArray(saved.peakIds) ||
    saved.peakIds.length > sys.data.balance.limits.activeEnemies
  )
    throw new SnapshotError("invalid_tension");
  const peakIds = saved.peakIds.map((id) => str(id, "tension_enemy"));
  if (
    new Set(peakIds).size !== peakIds.length ||
    (phase === "peak") !== peakIds.length > 0
  )
    throw new SnapshotError("invalid_tension");
  return {
    phase,
    value: num(saved.value, "tension_value", 0, 1),
    timerSec: num(saved.timerSec, "tension_timer", 0, 3600),
    peakIds,
  };
}

export function pickupIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
}
