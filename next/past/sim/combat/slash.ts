import { type Ctx, distanceSq } from "./context";
import { addShot } from "./shots";
import type { Enemy, Weapon, WeaponLevel } from "./types";

type Group = { x: number; y: number; angle: number };

/** The densest nearby cluster not yet taken in this series, with the angle along which it stretches. */
function bestGroup(ctx: Ctx, taken: readonly number[]): Group | null {
  const { hero } = ctx.state;
  const rules = ctx.content.rules.slash;
  const near = ctx.grid.touching(hero.x, hero.y, rules.searchRange);
  const clusterSq = rules.clusterRadius ** 2;
  const apartSq = (rules.apart * rules.clusterRadius) ** 2;
  const stride = Math.max(1, near.length / rules.candidates);
  let best: Enemy[] | null = null;
  let bestD = 0;
  for (let at = 0; at < near.length; at += stride) {
    const c = near[Math.floor(at)];
    let used = false;
    for (let i = 0; i < taken.length; i += 2) {
      if (distanceSq(c.x, c.y, taken[i], taken[i + 1]) < apartSq) used = true;
    }
    if (used) continue;
    const members = near.filter((e) => distanceSq(e.x, e.y, c.x, c.y) <= clusterSq);
    const d = distanceSq(c.x, c.y, hero.x, hero.y);
    if (!best || members.length > best.length || (members.length === best.length && d < bestD)) {
      best = members;
      bestD = d;
    }
  }
  if (!best) return null;
  const x = best.reduce((sum, e) => sum + e.x, 0) / best.length;
  const y = best.reduce((sum, e) => sum + e.y, 0) / best.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const e of best) {
    xx += (e.x - x) ** 2;
    yy += (e.y - y) ** 2;
    xy += (e.x - x) * (e.y - y);
  }
  const spread = Math.hypot(xx - yy, 2 * xy);
  const long = (xx + yy + spread) / 2;
  const short = (xx + yy - spread) / 2;
  const stretched = best.length >= 2 && long > 0 && short < long * rules.elongation;
  const angle = stretched ? 0.5 * Math.atan2(2 * xy, xx - yy) : Math.atan2(y - hero.y, x - hero.x) + Math.PI / 2;
  return { x, y, angle };
}

function place(ctx: Ctx, weapon: Weapon, params: WeaponLevel, group: Group, direction: number): void {
  const { hero } = ctx.state;
  const rules = ctx.content.rules.slash;
  const length = params.area!;
  const half = params.width! / 2;
  const clear = half + ctx.content.rules.hero.radius + rules.clear;
  let { x, y, angle } = group;
  // A stroke that would cut through the hero is turned across the hero's line of sight and pushed out.
  const side = Math.abs((hero.x - x) * Math.sin(angle) - (hero.y - y) * Math.cos(angle));
  const along = Math.abs((hero.x - x) * Math.cos(angle) + (hero.y - y) * Math.sin(angle));
  if (side < clear && along < length / 2 + clear) {
    let rx = x - hero.x;
    let ry = y - hero.y;
    const d = Math.hypot(rx, ry);
    [rx, ry] = d > 0 ? [rx / d, ry / d] : [hero.dirX, hero.dirY];
    x = hero.x + rx * Math.max(d, clear);
    y = hero.y + ry * Math.max(d, clear);
    angle = Math.atan2(ry, rx) + Math.PI / 2;
  }
  if (direction < 0) angle += Math.PI;
  addShot(ctx.state, {
    kind: "slash",
    weapon: weapon.id,
    x: x - (Math.cos(angle) * length) / 2,
    y: y - (Math.sin(angle) * length) / 2,
    angle,
    radius: length,
    b: half,
    sweep: params.sweep!,
    damage: params.damage,
    knockback: params.knockback,
    life: params.sweep! + rules.fade,
  });
}

function strike(ctx: Ctx, weapon: Weapon, params: WeaponLevel): void {
  const { hero } = ctx.state;
  const turn = weapon.turn++;
  const direction = turn % 2 === 0 ? 1 : -1;
  const found = bestGroup(ctx, weapon.taken);
  if (found) {
    weapon.taken.push(found.x, found.y);
    place(ctx, weapon, params, found, direction);
    return;
  }
  // No other cluster: cross the first one again, or sweep the air ahead.
  const [tx, ty] = weapon.taken;
  const angle = Math.atan2(hero.dirY, hero.dirX) + (turn * 2 * Math.PI) / Math.max(2, params.amount!);
  const reach = params.area! * 0.35;
  const group =
    tx === undefined
      ? { x: hero.x + Math.cos(angle) * reach, y: hero.y + Math.sin(angle) * reach, angle: angle + Math.PI / 2 }
      : { x: tx, y: ty, angle };
  place(ctx, weapon, params, group, direction);
}

export function updateSlash(ctx: Ctx, weapon: Weapon, params: WeaponLevel, dt: number): void {
  if (weapon.queued > 0) {
    weapon.wait -= dt;
    if (weapon.wait <= 0) {
      strike(ctx, weapon, params);
      weapon.queued--;
      weapon.wait = ctx.content.rules.slash.gap;
    }
  }
  weapon.cooldown -= dt;
  if (weapon.cooldown > 0 || weapon.queued > 0) return;
  weapon.cooldown = params.cooldown;
  weapon.queued = params.amount!;
  weapon.turn = 0;
  weapon.wait = 0;
  weapon.taken = [];
  ctx.state.events.push({ type: "fire", weapon: weapon.id });
}
