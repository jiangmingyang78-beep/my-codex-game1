import { updateBoss } from "./boss";
import { type Ctx, distanceSq, moveBody } from "./context";
import { hurtHero } from "./damage";
import { addShot } from "./shots";
import { edgePoint, openPoint, pace, recall } from "./spawn";
import type { Enemy, EnemyDef, World } from "./types";

/** frost_crow flies over obstacles; only the map edge stops it. */
function flyWorld(world: World): World {
  return {
    ...world,
    blocked: (x, y) => x < 0 || y < 0 || x >= world.width || y >= world.height,
  };
}

function behave(ctx: Ctx, enemy: Enemy, def: EnemyDef, dt: number): void {
  const { state, content } = ctx;
  const world = enemy.type === "frost_crow" ? flyWorld(ctx.world) : ctx.world;
  const dx = state.hero.x - enemy.x;
  const dy = state.hero.y - enemy.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const speed = enemy.speed * pace(ctx);
  const walk = (factor: number) => moveBody(world, enemy, nx * speed * factor * dt, ny * speed * factor * dt);
  if (def.behavior === "chase") walk(1);
  else if (def.behavior === "swarm") {
    const wobble = Math.sin(state.time * def.wobbleFreq! + enemy.id) * def.wobble!;
    moveBody(world, enemy, (nx * speed - ny * wobble) * dt, (ny * speed + nx * wobble) * dt);
  } else if (def.behavior === "ranged") {
    walk(d > def.keep! ? 1 : d < def.keep! * 0.7 ? -0.6 : 0);
    enemy.timer -= dt;
    if (enemy.timer > 0 || d >= def.range!) return;
    enemy.timer = def.cooldown!;
    if (state.shots.filter((s) => s.kind === "enemy" && !(s.weapon in content.bosses)).length >= content.rules.combat.maxEnemyShots) return;
    addShot(state, {
      kind: "enemy",
      weapon: enemy.type,
      x: enemy.x,
      y: enemy.y,
      vx: nx * def.projSpeed!,
      vy: ny * def.projSpeed!,
      angle: Math.atan2(dy, dx),
      radius: content.rules.combat.enemyShotRadius,
      damage: def.projDamage! * (enemy.damage / def.damage),
      life: def.projLife!,
    });
  } else {
    enemy.timer -= dt;
    if (enemy.phase === "move") {
      walk(1);
      if (enemy.timer <= 0 && d < def.range!) {
        enemy.phase = "windup";
        enemy.timer = def.windup!;
      }
    } else if (enemy.phase === "windup") {
      if (enemy.timer > 0) return;
      enemy.phase = "dash";
      enemy.timer = def.dashTime!;
      enemy.vx = nx * def.dashSpeed!;
      enemy.vy = ny * def.dashSpeed!;
    } else {
      moveBody(world, enemy, enemy.vx * dt, enemy.vy * dt);
      if (enemy.timer > 0) return;
      enemy.phase = "move";
      enemy.timer = def.cooldown!;
    }
  }
}

const STUCK_SECONDS = 2;
/** Below this speed (px/s) a trying-to-move enemy counts as stopped. */
const STUCK_SPEED = 4;

/** True while this enemy is trying to travel, not winding up or keeping range. */
function travelling(enemy: Enemy, def: EnemyDef | undefined): boolean {
  if (enemy.type === "frost_crow") return false;
  if (enemy.boss) return enemy.phase === "move" && enemy.timer <= 0;
  if (!def) return false;
  if (def.behavior === "chase" || def.behavior === "swarm") return true;
  if (def.behavior === "dash") return enemy.phase === "move" || enemy.phase === "dash";
  return false;
}

export function updateEnemies(ctx: Ctx, dt: number): void {
  const { state, content, world } = ctx;
  const decay = Math.max(0, 1 - content.rules.combat.knockbackDecay * dt);
  // Summons append while this loop runs; they act from the next step.
  const count = state.enemies.length;
  for (let i = 0; i < count; i++) {
    const enemy = state.enemies[i];
    if (enemy.dead) continue;
    enemy.flash = Math.max(0, enemy.flash - dt);
    if (enemy.knockX !== 0 || enemy.knockY !== 0) {
      moveBody(enemy.type === "frost_crow" ? flyWorld(world) : world, enemy, enemy.knockX * dt, enemy.knockY * dt);
      enemy.knockX *= decay;
      enemy.knockY *= decay;
      if (Math.abs(enemy.knockX) < 1 && Math.abs(enemy.knockY) < 1) enemy.knockX = enemy.knockY = 0;
    }
    const beforeX = enemy.x;
    const beforeY = enemy.y;
    if (enemy.boss) updateBoss(ctx, enemy, dt);
    else {
      behave(ctx, enemy, content.enemies[enemy.type], dt);
      recall(ctx, enemy);
    }
    // An enemy stopped by an obstacle for 2 seconds moves to a new
    // spawn point (card 1.2), so a trunk or shoreline cannot park it
    // forever. Recall already moved it if it was far behind.
    const moved = Math.hypot(enemy.x - beforeX, enemy.y - beforeY);
    if (travelling(enemy, content.enemies[enemy.type]) && moved < STUCK_SPEED * dt) {
      enemy.stuck += dt;
      if (enemy.stuck >= STUCK_SECONDS) {
        enemy.stuck = 0;
        enemy.knockX = 0;
        enemy.knockY = 0;
        // The edge landing itself can be sea or a trunk (hero near a
        // shore); fall back to the nearest walkable point instead of
        // leaving the enemy parked until the next retry.
        const point = openPoint(ctx, edgePoint(ctx));
        if (point) {
          enemy.x = point.x;
          enemy.y = point.y;
        }
      }
    } else {
      enemy.stuck = 0;
    }
  }
}

/** Pushes overlapping enemies apart, half of them each step. */
export function separate(ctx: Ctx): void {
  const strength = ctx.content.rules.combat.separation;
  const { enemies, frame } = ctx.state;
  for (let i = frame % 2; i < enemies.length; i += 2) {
    const a = enemies[i];
    if (a.boss || a.dead) continue;
    for (const b of ctx.grid.touching(a.x, a.y, a.size)) {
      if (b === a) continue;
      const min = (a.size + b.size) * 0.7;
      const d2 = distanceSq(a.x, a.y, b.x, b.y);
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01;
      const push = (min - d) * strength;
      // A crow pushed by flockmates flies over sea and trunks, the
      // same exemption as its movement, knockback and spawn.
      const world = a.type === "frost_crow" ? flyWorld(ctx.world) : ctx.world;
      moveBody(world, a, ((a.x - b.x) / d) * push, ((a.y - b.y) / d) * push);
    }
  }
}

/** One contact hit per step; invulnerability after it covers the rest of the pack. */
export function contact(ctx: Ctx): void {
  const { hero } = ctx.state;
  if (hero.iframes > 0) return;
  const radius = ctx.content.rules.hero.radius;
  for (const enemy of ctx.grid.touching(hero.x, hero.y, radius)) {
    const r = radius + enemy.size * 0.8;
    if (distanceSq(enemy.x, enemy.y, hero.x, hero.y) > r * r) continue;
    hurtHero(ctx, enemy.damage);
    return;
  }
}
