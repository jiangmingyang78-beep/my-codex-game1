import { updateBoss } from "./boss";
import { type Ctx, distanceSq, moveBody } from "./context";
import { hurtHero } from "./damage";
import { addShot } from "./shots";
import { pace, recall } from "./spawn";
import type { Enemy, EnemyDef } from "./types";

function behave(ctx: Ctx, enemy: Enemy, def: EnemyDef, dt: number): void {
  const { state, content, world } = ctx;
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
      moveBody(world, enemy, enemy.knockX * dt, enemy.knockY * dt);
      enemy.knockX *= decay;
      enemy.knockY *= decay;
      if (Math.abs(enemy.knockX) < 1 && Math.abs(enemy.knockY) < 1) enemy.knockX = enemy.knockY = 0;
    }
    if (enemy.boss) updateBoss(ctx, enemy, dt);
    else {
      behave(ctx, enemy, content.enemies[enemy.type], dt);
      recall(ctx, enemy);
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
      moveBody(ctx.world, a, ((a.x - b.x) / d) * push, ((a.y - b.y) / d) * push);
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
