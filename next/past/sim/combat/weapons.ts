import { type Ctx, distanceSq, random } from "./context";
import { addShot } from "./shots";
import { updateSlash } from "./slash";
import { weaponParams } from "./stats";
import type { Enemy, Weapon, WeaponLevel } from "./types";

export function newWeapon(id: string, level = 1): Weapon {
  return { id, level, cooldown: 0.3, queued: 0, wait: 0, turn: 0, active: false, timer: 0.2, spin: 0, taken: [] };
}

export function nearestEnemy(ctx: Ctx, range: number, skip?: ReadonlySet<Enemy>): Enemy | null {
  const { hero } = ctx.state;
  let best: Enemy | null = null;
  let bestD = range * range;
  for (const enemy of ctx.state.enemies) {
    if (enemy.dead || skip?.has(enemy)) continue;
    const d = distanceSq(enemy.x, enemy.y, hero.x, hero.y);
    if (d < bestD) {
      best = enemy;
      bestD = d;
    }
  }
  return best;
}

/** Daggers and axes: a fan of moving shots at the nearest enemy. */
function volley(ctx: Ctx, weapon: Weapon, params: WeaponLevel, kind: "bolt" | "axe"): void {
  const rules = kind === "bolt" ? ctx.content.rules.projectile : ctx.content.rules.boomerang;
  const target = nearestEnemy(ctx, rules.range);
  if (!target) {
    weapon.cooldown = 0.1;
    return;
  }
  weapon.cooldown = params.cooldown;
  const { hero } = ctx.state;
  const base = Math.atan2(target.y - hero.y, target.x - hero.x);
  for (let i = 0; i < params.amount!; i++) {
    const angle = base + (i - (params.amount! - 1) / 2) * rules.spread;
    addShot(ctx.state, {
      kind,
      weapon: weapon.id,
      x: hero.x,
      y: hero.y,
      vx: Math.cos(angle) * params.speed!,
      vy: Math.sin(angle) * params.speed!,
      angle,
      radius: rules.hitRadius,
      damage: params.damage,
      knockback: params.knockback,
      life: params.duration!,
      pierce: kind === "axe" ? Infinity : params.pierce!,
      // For an axe: how far it flies before turning back.
      b: params.area ?? 0,
    });
  }
  ctx.state.events.push({ type: "fire", weapon: weapon.id });
}

function bombs(ctx: Ctx, weapon: Weapon, params: WeaponLevel): void {
  const rules = ctx.content.rules.bomb;
  if (!nearestEnemy(ctx, rules.range)) {
    weapon.cooldown = 0.15;
    return;
  }
  weapon.cooldown = params.cooldown;
  const { hero } = ctx.state;
  const chosen = new Set<Enemy>();
  for (let i = 0; i < params.amount!; i++) {
    const target = nearestEnemy(ctx, rules.range, chosen);
    if (target) chosen.add(target);
    const tx = target ? target.x : hero.x + (random(ctx.state) - 0.5) * rules.scatter;
    const ty = target ? target.y : hero.y + (random(ctx.state) - 0.5) * rules.scatter;
    addShot(ctx.state, {
      kind: "bomb",
      weapon: weapon.id,
      x: hero.x,
      y: hero.y,
      vx: (tx - hero.x) / rules.flight,
      vy: (ty - hero.y) / rules.flight,
      radius: params.area!,
      damage: params.damage,
      knockback: params.knockback,
      life: rules.flight,
      a: tx,
      b: ty,
    });
  }
  ctx.state.events.push({ type: "fire", weapon: weapon.id });
}

/** Shields circle for `duration`, then rest for `cooldown`. */
function shields(ctx: Ctx, weapon: Weapon, params: WeaponLevel, dt: number): void {
  const { state } = ctx;
  weapon.spin += params.speed! * dt;
  weapon.timer -= dt;
  const out = state.shots.filter((shot) => shot.kind === "shield" && shot.weapon === weapon.id);
  if (weapon.timer <= 0) {
    weapon.active = !weapon.active;
    weapon.timer = weapon.active ? params.duration! : params.cooldown;
    if (weapon.active) state.events.push({ type: "fire", weapon: weapon.id });
  }
  if (!weapon.active) {
    for (const shot of out) shot.life = 0;
    return;
  }
  for (let i = out.length; i < params.amount!; i++) {
    out.push(
      addShot(state, {
        kind: "shield",
        weapon: weapon.id,
        x: state.hero.x,
        y: state.hero.y,
        rehit: ctx.content.rules.shield.rehit,
        pierce: Infinity,
        life: Infinity,
        a: i,
      }),
    );
  }
  out.forEach((shot) => {
    const angle = weapon.spin + (shot.a * 2 * Math.PI) / params.amount!;
    shot.x = state.hero.x + Math.cos(angle) * params.area!;
    shot.y = state.hero.y + Math.sin(angle) * params.area!;
    shot.angle = angle + Math.PI / 2;
    shot.radius = params.hitRadius!;
    shot.damage = params.damage;
    shot.knockback = params.knockback;
  });
}

function aura(ctx: Ctx, weapon: Weapon, params: WeaponLevel): void {
  const { state } = ctx;
  const shot =
    state.shots.find((s) => s.kind === "aura" && s.weapon === weapon.id) ??
    addShot(state, { kind: "aura", weapon: weapon.id, pierce: Infinity, life: Infinity });
  shot.x = state.hero.x;
  shot.y = state.hero.y;
  shot.radius = params.area!;
  shot.damage = params.damage;
  shot.rehit = params.cooldown;
  shot.knockback = params.knockback;
}

export function updateWeapons(ctx: Ctx, dt: number): void {
  for (const weapon of ctx.state.weapons) {
    const params = weaponParams(ctx.content, ctx.state, weapon);
    const { behavior } = ctx.content.weapons[weapon.id];
    if (behavior === "slash") updateSlash(ctx, weapon, params, dt);
    else if (behavior === "orbit") shields(ctx, weapon, params, dt);
    else if (behavior === "aura") aura(ctx, weapon, params);
    else {
      weapon.cooldown -= dt;
      if (weapon.cooldown > 0) continue;
      if (behavior === "area_drop") bombs(ctx, weapon, params);
      else volley(ctx, weapon, params, behavior === "projectile" ? "bolt" : "axe");
    }
  }
}
