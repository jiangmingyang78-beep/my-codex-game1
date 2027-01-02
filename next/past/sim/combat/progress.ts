import { type Ctx, distanceSq, random } from "./context";
import { xpFactor } from "./light";
import { refreshStats, xpForLevel } from "./stats";
import type { Card } from "./types";
import { newWeapon } from "./weapons";

export function updateGems(ctx: Ctx, dt: number): void {
  const { state, content } = ctx;
  const { hero } = state;
  const reach = (content.rules.hero.pickupRadius * state.stats.pickup) ** 2;
  const step = content.rules.hero.magnetSpeed * dt;
  if (state.status === "dead") return;
  state.gems = state.gems.filter((gem) => {
    if (!gem.pulled) {
      // Food stays where it fell until the hero is hurt enough to want it.
      const heal = gem.kind !== "xp" && content.drops[gem.kind].effect === "heal";
      if (heal && hero.hp >= hero.maxHp) return true;
      if (distanceSq(gem.x, gem.y, hero.x, hero.y) > reach) return true;
      gem.pulled = true;
    }
    const d = Math.hypot(hero.x - gem.x, hero.y - gem.y);
    if (d > step + 3) {
      gem.x += ((hero.x - gem.x) / d) * step;
      gem.y += ((hero.y - gem.y) / d) * step;
      return true;
    }
    if (gem.kind === "xp" || content.drops[gem.kind].effect === "xp") {
      // Experience picked up outside fire light is worth more.
      const gained = gem.value * state.stats.xpGain * xpFactor(ctx);
      state.xp += gained;
      state.xpEarned += gained;
    } else if (gem.kind === "wood") state.wood += gem.value;
    else if (gem.kind === "charcoal") state.charcoal += gem.value;
    else hero.hp = Math.min(hero.maxHp, hero.hp + gem.value);
    state.events.push({ type: "pickup", kind: gem.kind });
    return false;
  });
}

/** Up to `cards` distinct upgrades of this pick's kind, or of the other kind when that one is used up. */
function draw(ctx: Ctx): Card[] {
  const { state, content } = ctx;
  const rules = content.rules.level;
  const pool: Card[] = [];
  const offer = (kind: "weapon" | "passive", ids: string[], owned: { id: string; level: number }[], slots: number) => {
    for (const id of ids) {
      const have = owned.find((o) => o.id === id);
      const max = kind === "weapon" ? content.weapons[id].levels.length : content.passives[id].levels.length;
      if (have) {
        if (have.level < max) pool.push({ kind, id, level: have.level + 1 });
      } else if (owned.length < slots && (kind === "weapon" || state.level >= (content.passives[id].minLevel ?? 0))) {
        pool.push({ kind, id, level: 1 });
      }
    }
  };
  offer("weapon", Object.keys(content.weapons), state.weapons, rules.weaponSlots);
  offer("passive", Object.keys(content.passives), state.passives, rules.passiveSlots);
  const kind = state.picks % 2 === 0 ? "weapon" : "passive";
  const same = pool.filter((card) => card.kind === kind);
  const from = same.length > 0 ? same : pool;
  const cards: Card[] = [];
  while (cards.length < rules.cards && from.length > 0) {
    cards.push(...from.splice(Math.floor(random(state) * from.length), 1));
  }
  return cards.length > 0 ? cards : [{ kind: "heal" }];
}

export function checkLevel(ctx: Ctx): void {
  const { state, content } = ctx;
  while (state.xp >= state.xpNext) {
    state.xp -= state.xpNext;
    state.level++;
    state.xpNext = xpForLevel(content.rules.level, state.level);
    state.pendingLevels++;
    state.events.push({ type: "levelup", level: state.level });
  }
  if (state.pendingLevels > 0 && state.status === "running") {
    state.status = "choosing";
    state.cards = draw(ctx);
  }
}

export function choose(ctx: Ctx, index: number): void {
  const { state, content } = ctx;
  if (state.status !== "choosing") return;
  const card = state.cards[index];
  if (!card) return;
  if (card.kind === "heal") {
    state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + state.hero.maxHp * content.rules.level.healFraction);
  } else if (card.kind === "weapon") {
    const weapon = state.weapons.find((w) => w.id === card.id);
    if (weapon) weapon.level = card.level;
    else state.weapons.push(newWeapon(card.id));
  } else {
    const passive = state.passives.find((p) => p.id === card.id);
    if (passive) passive.level = card.level;
    else state.passives.push({ id: card.id, level: card.level });
    refreshStats(content, state);
  }
  state.cards = [];
  state.picks++;
  state.pendingLevels--;
  state.status = "running";
  checkLevel(ctx);
}
