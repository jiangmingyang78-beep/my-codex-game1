import type { Bonus, PastContent, PastState, Rules, StatName, Stats, Weapon, WeaponLevel } from "./types";

const FLAT: readonly StatName[] = ["crit", "critDmg", "resistance", "regen"];

export function computeStats(
  content: PastContent,
  heroId: string,
  passives: PastState["passives"],
  bonus: Bonus,
): Stats {
  const base = content.heroes[heroId].stats;
  const added: Partial<Record<StatName, number>> = {
    maxHp: bonus.maxHp,
    attack: bonus.attack,
    area: bonus.area,
    speed: bonus.speed,
    resistance: bonus.resistance,
  };
  for (const passive of passives) {
    const def = content.passives[passive.id];
    added[def.stat] = (added[def.stat] ?? 0) + def.levels[passive.level - 1];
  }
  const out = { ...base };
  for (const name of Object.keys(out) as StatName[]) {
    const extra = added[name] ?? 0;
    out[name] = FLAT.includes(name) ? base[name] + extra : base[name] * (1 + extra);
    out[name] = Math.min(out[name], content.rules.caps[name] ?? Infinity);
  }
  out.speed = Math.min(out.speed, base.speed * content.rules.speedCapOfBase);
  return out;
}

export function refreshStats(content: PastContent, state: PastState): void {
  state.stats = computeStats(content, state.heroId, state.passives, state.bonus);
  const gained = state.stats.maxHp - state.hero.maxHp;
  state.hero.maxHp = state.stats.maxHp;
  state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + Math.max(0, gained));
}

/** The weapon's numbers at its level, with the hero's stats applied. */
export function weaponParams(content: PastContent, state: PastState, weapon: Weapon): WeaponLevel {
  const def = content.weapons[weapon.id];
  const level = def.levels[weapon.level - 1];
  const { stats } = state;
  return {
    ...level,
    damage: level.damage * stats[def.dmgType],
    cooldown: level.cooldown / stats.haste,
    area: level.area === undefined ? undefined : level.area * stats.area,
    width: level.width === undefined ? undefined : level.width * stats.area,
    duration: level.duration === undefined ? undefined : level.duration * stats.duration,
  };
}

export function xpForLevel(rules: Rules["level"], level: number): number {
  let need = rules.base;
  let from = 1;
  for (const step of rules.steps) {
    const to = Math.min(level, step.below);
    if (to > from) need += step.per * (to - from);
    from = Math.max(from, to);
  }
  return need * rules.costMul;
}
