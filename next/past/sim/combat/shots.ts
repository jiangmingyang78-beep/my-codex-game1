import { type Ctx, distanceSq } from "./context";
import { damageEnemy, hurtHero } from "./damage";
import type { Enemy, PastState, Shot } from "./types";

type NewShot = Partial<Shot> & Pick<Shot, "kind" | "weapon">;

export function addShot(state: PastState, fields: NewShot): Shot {
  const shot: Shot = {
    id: state.nextId++,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 0,
    damage: 0,
    knockback: 0,
    life: 1,
    age: 0,
    sweep: 0,
    pierce: 0,
    rehit: 0,
    hit: [],
    a: 0,
    b: 0,
    returning: false,
    ...fields,
  };
  state.shots.push(shot);
  return shot;
}

/** True when this shot may damage this enemy now, and remembers that it did. */
function claim(ctx: Ctx, shot: Shot, enemy: Enemy): boolean {
  if (shot.rehit > 0) {
    const slot = `${shot.weapon}:${shot.kind === "shield" ? shot.a : shot.kind}`;
    if (ctx.state.time - (enemy.hitAt[slot] ?? -Infinity) < shot.rehit) return false;
    enemy.hitAt[slot] = ctx.state.time;
    return true;
  }
  if (shot.hit.includes(enemy.id)) return false;
  shot.hit.push(enemy.id);
  return true;
}

function strikeCircle(ctx: Ctx, shot: Shot): void {
  for (const enemy of ctx.grid.touching(shot.x, shot.y, shot.radius)) {
    if (!claim(ctx, shot, enemy)) continue;
    damageEnemy(ctx, enemy, shot.damage, shot.knockback, shot.x, shot.y);
    if (--shot.pierce < 0) {
      shot.life = 0;
      return;
    }
  }
}

/** A slash is a band whose head travels from its start; `a` is the head and `b` the half width. */
function sweepSlash(ctx: Ctx, shot: Shot): void {
  const head = Math.min(shot.radius, (shot.radius * shot.age) / shot.sweep);
  if (head <= shot.a) return;
  shot.a = head;
  const ux = Math.cos(shot.angle);
  const uy = Math.sin(shot.angle);
  const reach = shot.b;
  const mid = head / 2;
  for (const enemy of ctx.grid.touching(shot.x + ux * mid, shot.y + uy * mid, mid + reach)) {
    const along = (enemy.x - shot.x) * ux + (enemy.y - shot.y) * uy;
    const nearest = Math.min(head, Math.max(0, along));
    const px = shot.x + ux * nearest;
    const py = shot.y + uy * nearest;
    if (distanceSq(enemy.x, enemy.y, px, py) > (reach + enemy.size) ** 2 || !claim(ctx, shot, enemy)) continue;
    damageEnemy(ctx, enemy, shot.damage, shot.knockback, px, py);
  }
}

function explode(ctx: Ctx, bomb: Shot): void {
  const rules = ctx.content.rules.bomb;
  const weapon = ctx.state.weapons.find((w) => w.id === bomb.weapon)!;
  const level = ctx.content.weapons[bomb.weapon].levels[weapon.level - 1];
  const at = { weapon: bomb.weapon, x: bomb.a, y: bomb.b, damage: bomb.damage, pierce: Infinity };
  addShot(ctx.state, { ...at, kind: "boom", radius: bomb.radius, knockback: bomb.knockback, life: 0.3 });
  addShot(ctx.state, {
    ...at,
    kind: "fire",
    radius: bomb.radius * rules.fireRadius,
    damage: bomb.damage * level.fireDamage!,
    life: level.duration! * ctx.state.stats.duration,
    rehit: rules.fireTick,
  });
}

function move(ctx: Ctx, shot: Shot, dt: number): void {
  const { hero } = ctx.state;
  if (shot.kind === "axe") {
    const speed = Math.hypot(shot.vx, shot.vy);
    if (!shot.returning) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.a += speed * dt;
      if (shot.a >= shot.b) {
        shot.returning = true;
        shot.hit = [];
      }
      return;
    }
    const d = Math.hypot(hero.x - shot.x, hero.y - shot.y);
    if (d < 10) {
      shot.life = 0;
      return;
    }
    const step = (speed * ctx.content.rules.boomerang.returnBoost * dt) / d;
    shot.x += (hero.x - shot.x) * step;
    shot.y += (hero.y - shot.y) * step;
  } else if (shot.kind === "bolt" || shot.kind === "bomb" || shot.kind === "enemy") {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
  }
}

export function updateShots(ctx: Ctx, dt: number): void {
  const { state, content } = ctx;
  // Explosions append while this loop runs; they act from the next step.
  const count = state.shots.length;
  for (let i = 0; i < count; i++) {
    const shot = state.shots[i];
    shot.age += dt;
    move(ctx, shot, dt);
    shot.life -= dt;
    if (shot.kind === "bomb") {
      if (shot.life <= 0) explode(ctx, shot);
    } else if (shot.life <= 0) {
      continue;
    } else if (shot.kind === "slash") {
      sweepSlash(ctx, shot);
    } else if (shot.kind === "enemy") {
      const r = shot.radius + content.rules.hero.radius;
      const touching = distanceSq(shot.x, shot.y, state.hero.x, state.hero.y) <= r * r;
      const blocked = state.shots.some(
        (s) => s.kind === "shield" && s.life > 0 && distanceSq(s.x, s.y, shot.x, shot.y) <= (content.rules.shield.blockRadius + shot.radius) ** 2,
      );
      if (blocked) shot.life = 0;
      else if (touching) {
        hurtHero(ctx, shot.damage);
        shot.life = 0;
      }
    } else {
      strikeCircle(ctx, shot);
    }
  }
  state.shots = state.shots.filter((shot) => shot.life > 0);
}
