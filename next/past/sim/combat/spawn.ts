import { type Ctx, distanceSq, random } from "./context";
import type { Enemy, Point } from "./types";

function lateMinutes(ctx: Ctx): number {
  return Math.max(0, ctx.state.time - ctx.content.timeline.late.from) / 60;
}

/**
 * Speed multiplier for every enemy on the field, old ones included. Applying it only at spawn would let
 * a fast hero outrun a full field of early enemies forever.
 */
export function pace(ctx: Ctx): number {
  return 1 + ctx.content.timeline.late.speedPerMinute * lateMinutes(ctx);
}

/** A walkable point near the wanted one, or null when none is found. */
export function openPoint(ctx: Ctx, wanted: Point): Point | null {
  const { world } = ctx;
  const x = Math.min(world.width - 1, Math.max(0, wanted.x));
  const y = Math.min(world.height - 1, Math.max(0, wanted.y));
  if (!world.blocked(x, y)) return { x, y };
  for (let radius = 16; radius <= 96; radius += 16) {
    for (let i = 0; i < 8; i++) {
      const px = x + Math.cos((i * Math.PI) / 4) * radius;
      const py = y + Math.sin((i * Math.PI) / 4) * radius;
      if (!world.blocked(px, py)) return { x: px, y: py };
    }
  }
  return null;
}

/** A point just off screen. Tries other directions when the first lies outside the map. */
export function edgePoint(ctx: Ctx, angle = random(ctx.state) * Math.PI * 2): Point {
  const { hero } = ctx.state;
  const distance = ctx.content.rules.spawn.distance;
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4;
    const x = hero.x + Math.cos(a) * distance;
    const y = hero.y + Math.sin(a) * distance;
    if (x >= 0 && y >= 0 && x < ctx.world.width && y < ctx.world.height) return { x, y };
  }
  return { x: hero.x, y: hero.y };
}

export function spawnEnemy(ctx: Ctx, type: string, at: Point, boss = false): Enemy | null {
  const { state, content } = ctx;
  if (!boss && state.enemies.length >= content.rules.spawn.maxEnemies) return null;
  // frost_crow flies over obstacles, so it may spawn over sea or trunks.
  const point =
    type === "frost_crow" && at.x >= 0 && at.y >= 0 && at.x < ctx.world.width && at.y < ctx.world.height
      ? { x: at.x, y: at.y }
      : openPoint(ctx, at);
  if (!point) return null;
  const def = boss ? content.bosses[type] : content.enemies[type];
  const { scaling: rise, late } = content.timeline;
  const minutes = state.time / 60;
  // A boss grows with the hero's level instead of with the first fifteen minutes.
  const hp =
    (boss ? content.bosses[type].hpPerLevel * state.level : content.enemies[type].hp * (1 + rise.hpPerMinute * minutes)) *
    late.hpGrowth ** lateMinutes(ctx);
  const enemy: Enemy = {
    id: state.nextId++,
    type,
    boss,
    x: point.x,
    y: point.y,
    hp,
    maxHp: hp,
    size: def.size,
    speed: def.speed,
    damage: def.damage * (1 + rise.damagePerMinute * minutes) * late.damageGrowth ** lateMinutes(ctx),
    xp: def.xp,
    knockX: 0,
    knockY: 0,
    flash: 0,
    phase: "move",
    timer: def.behavior === "dash" || def.behavior === "ranged" ? 0.5 + random(state) * def.cooldown! : 0,
    vx: 0,
    vy: 0,
    hitAt: {},
    dead: false,
    stuck: 0,
    homeX: point.x,
    homeY: point.y,
    side: state.nextId % 2 === 0 ? 1 : -1,
    wait: 0,
    cooldowns: boss ? content.bosses[type].attacks.map((a) => a.cooldown * 0.5) : [],
    volleys: boss ? content.bosses[type].attacks.map(() => ({ left: 0, wait: 0, fired: 0 })) : [],
    attack: 0,
    enraged: false,
  };
  state.enemies.push(enemy);
  return enemy;
}

/** Enemies left far behind reappear ahead of the hero. */
export function recall(ctx: Ctx, enemy: Enemy): void {
  const { hero } = ctx.state;
  if (distanceSq(enemy.x, enemy.y, hero.x, hero.y) <= ctx.content.rules.spawn.despawnDistance ** 2) return;
  const heading = Math.atan2(hero.dirY, hero.dirX) + (random(ctx.state) - 0.5) * 2.2;
  const point = openPoint(ctx, edgePoint(ctx, heading));
  if (!point) return;
  enemy.x = point.x;
  enemy.y = point.y;
  enemy.homeX = point.x;
  enemy.homeY = point.y;
  enemy.wait = 0;
  if (enemy.phase === "wait") enemy.phase = "move";
  enemy.knockX = 0;
  enemy.knockY = 0;
}
