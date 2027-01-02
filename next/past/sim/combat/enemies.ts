import { updateBoss } from "./boss";
import { type Ctx, distanceSq, moveBody } from "./context";
import { hurtHero } from "./damage";
import { fireRadius, inLight } from "./light";
import { addShot } from "./shots";
import { edgePoint, openPoint, pace, recall } from "./spawn";
import type { Enemy, EnemyDef, FireState, Gem, World } from "./types";

/** frost_crow flies over obstacles; only the map edge stops it. */
function flyWorld(world: World): World {
  return {
    ...world,
    blocked: (x, y) => x < 0 || y < 0 || x >= world.width || y >= world.height,
  };
}

function badlyHurt(enemy: Enemy, def: EnemyDef): boolean {
  return def.fleeHpFraction !== undefined && enemy.hp <= enemy.maxHp * def.fleeHpFraction;
}

/** The lit fire nearest a point, or null when every fire is out. */
function nearestFire(ctx: Ctx, x: number, y: number): FireState | null {
  let best: FireState | null = null;
  let bestSq = Infinity;
  for (const fire of ctx.state.fires) {
    if (fire.fuel <= 0) continue;
    const dSq = distanceSq(fire.x, fire.y, x, y);
    if (dSq < bestSq) {
      best = fire;
      bestSq = dSq;
    }
  }
  return best;
}

/**
 * Creature rules (card 1.3). Each animal has a visible reason for what
 * it does: the weasel flees when badly hurt, the rat goes for food on
 * the ground, wolves split to close from two sides, the lynx waits at
 * the edge of the light, the crow keeps its distance in the air, the
 * spider stays where it appeared, the ram ignores the hero until the
 * hero is close, and the husk (not an animal) walks to fire or hero.
 * The numbers live in past/data/enemies.json.
 */
function behave(ctx: Ctx, enemy: Enemy, def: EnemyDef, dt: number, foods: Gem[]): void {
  const { state, content } = ctx;
  const world = enemy.type === "frost_crow" ? flyWorld(ctx.world) : ctx.world;
  const dx = state.hero.x - enemy.x;
  const dy = state.hero.y - enemy.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const speed = enemy.speed * pace(ctx);
  const walk = (factor: number) => moveBody(world, enemy, nx * speed * factor * dt, ny * speed * factor * dt);
  const toward = (tx: number, ty: number, at: number) => {
    const vx = tx - enemy.x;
    const vy = ty - enemy.y;
    const length = Math.hypot(vx, vy) || 1;
    moveBody(world, enemy, (vx / length) * at * dt, (vy / length) * at * dt);
  };

  // Badly hurt, the weasel runs from the hero instead of dashing.
  if (badlyHurt(enemy, def)) {
    enemy.phase = "move";
    enemy.timer = Math.max(enemy.timer, def.cooldown ?? 0);
    walk(-(def.fleeSpeedMul ?? 1));
    return;
  }

  if (def.behavior === "chase") {
    // The husk walks toward the nearest lit fire or the hero,
    // whichever is closer, and stands in the fire when it arrives.
    const fire = nearestFire(ctx, enemy.x, enemy.y);
    const fireDist = fire ? Math.hypot(fire.x - enemy.x, fire.y - enemy.y) : Infinity;
    if (fire && fireDist < d) {
      if (fireDist > (def.fireStop ?? 0)) toward(fire.x, fire.y, speed);
    } else walk(1);
  } else if (def.behavior === "swarm") {
    // The rat goes for food on the ground and eats it, healing itself.
    let food: Gem | null = null;
    let foodSq = (def.foodSense ?? 0) ** 2;
    for (const gem of foods) {
      if (gem.pulled) continue;
      const dSq = distanceSq(gem.x, gem.y, enemy.x, enemy.y);
      if (dSq < foodSq) {
        food = gem;
        foodSq = dSq;
      }
    }
    if (food) {
      if (Math.sqrt(foodSq) <= (def.eatRadius ?? 0)) {
        foods.splice(foods.indexOf(food), 1);
        state.gems = state.gems.filter((gem) => gem !== food);
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + food.value);
      } else toward(food.x, food.y, speed);
      return;
    }
    const wobble = Math.sin(state.time * def.wobbleFreq! + enemy.id) * def.wobble!;
    moveBody(world, enemy, (nx * speed - ny * wobble) * dt, (ny * speed + nx * wobble) * dt);
  } else if (def.behavior === "ranged") {
    if (def.leash !== undefined) {
      // The spider stays near where it appeared; it only spits when
      // the hero comes within range, below.
      const homeDist = Math.hypot(enemy.homeX - enemy.x, enemy.homeY - enemy.y);
      if (homeDist > def.leash) toward(enemy.homeX, enemy.homeY, speed);
    } else {
      // The crow keeps its distance and throws from the air.
      walk(d > def.keep! ? 1 : d < def.keep! * 0.7 ? -0.6 : 0);
    }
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
    if (enemy.phase === "windup") {
      if (enemy.timer > 0) return;
      enemy.phase = "dash";
      enemy.timer = def.dashTime!;
      enemy.vx = nx * def.dashSpeed!;
      enemy.vy = ny * def.dashSpeed!;
      return;
    }
    if (enemy.phase === "dash") {
      moveBody(world, enemy, enemy.vx * dt, enemy.vy * dt);
      if (enemy.timer > 0) return;
      enemy.phase = "move";
      enemy.timer = def.cooldown!;
      return;
    }
    // phase "move" or "wait": how each dasher closes in.
    if (def.alertRange !== undefined && d > def.alertRange) {
      // The ram ignores the hero and grazes around where it appeared.
      enemy.phase = "move";
      enemy.timer = Math.max(enemy.timer, 0);
      const angle = state.time * 0.25 + enemy.id;
      const graze = def.grazeRadius ?? 0;
      toward(enemy.homeX + Math.cos(angle) * graze, enemy.homeY + Math.sin(angle) * graze, speed * 0.3);
      return;
    }
    if (def.waitSeconds !== undefined && d >= def.range!) {
      // The lynx waits at the edge of the light while the hero stands
      // in it. It pounces when the hero steps out or comes close
      // (the generic close below), or after waiting long enough that
      // camping in the light is not a permanent stalemate.
      const fire = nearestFire(ctx, state.hero.x, state.hero.y);
      if (fire && inLight(state, content.light, state.hero.x, state.hero.y)) {
        const fx = enemy.x - fire.x;
        const fy = enemy.y - fire.y;
        const fireDist = Math.hypot(fx, fy) || 1;
        const edge = fireRadius(content.light, fire, state.bonus) + (def.edgeMargin ?? 0);
        const edgeX = fire.x + (fx / fireDist) * edge;
        const edgeY = fire.y + (fy / fireDist) * edge;
        if (Math.hypot(edgeX - enemy.x, edgeY - enemy.y) > 14) {
          enemy.phase = "move";
          enemy.wait = 0;
          toward(edgeX, edgeY, speed);
        } else {
          enemy.phase = "wait";
          enemy.wait += dt;
          if (enemy.wait >= def.waitSeconds) {
            enemy.wait = 0;
            enemy.phase = "windup";
            enemy.timer = def.windup!;
          }
        }
        return;
      }
    }
    enemy.phase = "move";
    enemy.wait = 0;
    if (def.flankStrength !== undefined && d > def.range!) {
      // Wolves veer to alternating sides, so the pack closes from
      // two sides instead of in one line.
      const vx = nx - ny * enemy.side * def.flankStrength;
      const vy = ny + nx * enemy.side * def.flankStrength;
      const length = Math.hypot(vx, vy) || 1;
      moveBody(world, enemy, (vx / length) * speed * dt, (vy / length) * speed * dt);
    } else walk(1);
    if (enemy.timer <= 0 && d < def.range!) {
      enemy.phase = "windup";
      enemy.timer = def.windup!;
    }
  }
}

const STUCK_SECONDS = 2;
/** Below this speed (px/s) a trying-to-move enemy counts as stopped. */
const STUCK_SPEED = 4;

/**
 * True while this enemy is trying to travel, not winding up, keeping
 * range, waiting at the light edge, grazing, fleeing into a wall, or
 * standing in a fire it walked to (card 1.3).
 */
function travelling(ctx: Ctx, enemy: Enemy, def: EnemyDef | undefined): boolean {
  if (enemy.type === "frost_crow") return false;
  if (enemy.boss) return enemy.phase === "move" && enemy.timer <= 0;
  if (!def || badlyHurt(enemy, def)) return false;
  if (def.behavior === "swarm") return true;
  if (def.behavior === "chase") {
    const fire = nearestFire(ctx, enemy.x, enemy.y);
    if (!fire) return true;
    const fireDist = Math.hypot(fire.x - enemy.x, fire.y - enemy.y);
    const heroDist = Math.hypot(ctx.state.hero.x - enemy.x, ctx.state.hero.y - enemy.y);
    return !(fireDist < heroDist && fireDist <= (def.fireStop ?? 0) + 2);
  }
  if (def.behavior === "dash") {
    if (enemy.phase === "dash") return true;
    if (enemy.phase !== "move") return false;
    if (def.alertRange !== undefined) {
      const heroDist = Math.hypot(ctx.state.hero.x - enemy.x, ctx.state.hero.y - enemy.y);
      if (heroDist > def.alertRange) return false;
    }
    return true;
  }
  return false;
}

export function updateEnemies(ctx: Ctx, dt: number): void {
  const { state, content, world } = ctx;
  const decay = Math.max(0, 1 - content.rules.combat.knockbackDecay * dt);
  // Summons append while this loop runs; they act from the next step.
  const count = state.enemies.length;
  // Food on the ground, listed once per step so every rat does not
  // scan every gem (card 1.3).
  const foods = state.gems.filter(
    (gem) => gem.kind !== "xp" && content.drops[gem.kind].effect === "heal",
  );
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
      behave(ctx, enemy, content.enemies[enemy.type], dt, foods);
      recall(ctx, enemy);
    }
    // An enemy stopped by an obstacle for 2 seconds moves to a new
    // spawn point (card 1.2), so a trunk or shoreline cannot park it
    // forever. Recall already moved it if it was far behind.
    const moved = Math.hypot(enemy.x - beforeX, enemy.y - beforeY);
    if (travelling(ctx, enemy, content.enemies[enemy.type]) && moved < STUCK_SPEED * dt) {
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
          enemy.homeX = point.x;
          enemy.homeY = point.y;
          enemy.wait = 0;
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
