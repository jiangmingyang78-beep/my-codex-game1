import { type Ctx, random } from "./context";
import type { Enemy, Gem } from "./types";

export function dropGem(ctx: Ctx, kind: Gem["kind"], x: number, y: number, value: number): void {
  const { gems } = ctx.state;
  // At the cap, loot merges into the newest pile of its kind instead
  // of growing the ground list without bound (card 1.3 drops on
  // every kill). The pile keeps the total value.
  if (gems.length >= ctx.content.rules.drops.maxGems) {
    const pile = gems.findLast((gem) => gem.kind === kind);
    if (pile) {
      pile.value += value;
      return;
    }
  }
  gems.push({ kind, x, y, value, pulled: false });
}

function fell(ctx: Ctx, enemy: Enemy): void {
  const { state, content } = ctx;
  enemy.dead = true;
  state.felled++;
  state.events.push({ type: "kill", x: enemy.x, y: enemy.y, enemy: enemy.type, boss: enemy.boss });
  dropGem(ctx, "xp", enemy.x, enemy.y, enemy.xp);
  // Each creature drops its loot (card 1.3), in the run only.
  const drop = enemy.boss ? undefined : content.enemies[enemy.type].drop;
  if (drop) dropGem(ctx, drop, enemy.x, enemy.y, content.drops[drop].value);
  // Some enemies drop wood for the fires (card 1.2).
  if (random(state) < content.light.woodChance) {
    dropGem(ctx, "wood", enemy.x, enemy.y, 1);
  }
}

/** (fromX, fromY) is where the blow came from; the push never drags an enemy toward the hero. */
export function damageEnemy(
  ctx: Ctx,
  enemy: Enemy,
  damage: number,
  knockback: number,
  fromX: number,
  fromY: number,
): void {
  if (enemy.dead) return;
  const { state, content } = ctx;
  const crit = random(state) < state.stats.crit;
  const amount = crit ? damage * (content.rules.combat.critMul + state.stats.critDmg) : damage;
  enemy.hp -= amount;
  enemy.flash = content.rules.combat.hitFlash;
  state.events.push({ type: "hit", x: enemy.x, y: enemy.y, amount: Math.max(1, Math.round(amount)), crit });
  const def = enemy.boss ? content.bosses[enemy.type] : content.enemies[enemy.type];
  const push = knockback * (1 - def.knockbackResist);
  if (push > 0) {
    let dx = enemy.x - fromX;
    let dy = enemy.y - fromY;
    if (dx * (enemy.x - state.hero.x) + dy * (enemy.y - state.hero.y) < 0) {
      dx = enemy.x - state.hero.x;
      dy = enemy.y - state.hero.y;
    }
    const length = Math.hypot(dx, dy) || 1;
    enemy.knockX = (dx / length) * push;
    enemy.knockY = (dy / length) * push;
  }
  if (enemy.hp <= 0) fell(ctx, enemy);
}

export function hurtHero(ctx: Ctx, raw: number): void {
  const { state, content } = ctx;
  const { hero } = state;
  if (state.status === "dead" || hero.iframes > 0) return;
  const iframes = content.rules.hero.iframes + (state.bonus.iframes ?? 0);
  if (state.bonus.blockEverySec !== undefined && hero.blockIn <= 0) {
    hero.blockIn = state.bonus.blockEverySec;
    hero.iframes = iframes;
    state.events.push({ type: "blocked" });
    return;
  }
  const amount = Math.max(content.rules.combat.minDamage, raw * (1 - state.stats.resistance));
  hero.hp -= amount;
  hero.iframes = iframes;
  state.events.push({ type: "hurt", amount });
  if (hero.hp > 0) return;
  hero.hp = 0;
  state.status = "dead";
  state.events.push({ type: "dead" });
}
