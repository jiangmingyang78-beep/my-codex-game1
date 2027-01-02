import type { EraSim } from "../../../shared/contracts";

export type Point = Readonly<{ x: number; y: number }>;

/** World pixels, 16 to a Past tile. */
export interface World {
  readonly width: number;
  readonly height: number;
  readonly start: Point;
  /** Fires that light the map (card 1.2): the camp and the relay fire. */
  readonly fires: readonly Readonly<{ id: string; x: number; y: number }>[];
  blocked(x: number, y: number): boolean;
}

/** Fire light and fuel numbers; see past/data/light.json. */
export interface LightDef {
  maxFuel: number;
  startFuel: number;
  burnPerSecond: number;
  maxRadius: number;
  minRadius: number;
  feedRadius: number;
  woodChance: number;
  woodFuel: number;
  charcoalFuel: number;
  spawnFactorInLight: number;
  xpMultiplierOutside: number;
}

export interface FireState {
  id: string;
  x: number;
  y: number;
  fuel: number;
}

export type StatName =
  | "maxHp" | "attack" | "magic" | "speed" | "crit" | "critDmg" | "area" | "duration"
  | "pickup" | "haste" | "resistance" | "regen" | "xpGain";
export type Stats = Record<StatName, number>;

/**
 * Starting modifiers from outside the run: learned skills (card 1.5)
 * and chosen gear (card 1.6). Stat fields are shares added to the
 * base (attack 1 is +100%); resistance is flat points of damage
 * reduction. iframes is extra seconds after a hit, blockEverySec
 * blocks one hit per interval, fuelBurn and lightRadius are shares
 * of the fire's burn rate and light radius (fuelBurn -0.25 burns
 * 25% slower, lightRadius 0.35 is 35% wider).
 */
export type Bonus = Readonly<{
  maxHp?: number;
  attack?: number;
  area?: number;
  speed?: number;
  resistance?: number;
  iframes?: number;
  blockEverySec?: number;
  fuelBurn?: number;
  lightRadius?: number;
}>;

export interface WeaponLevel {
  damage: number;
  cooldown: number;
  knockback: number;
  amount?: number;
  area?: number;
  width?: number;
  sweep?: number;
  speed?: number;
  duration?: number;
  pierce?: number;
  hitRadius?: number;
  fireDamage?: number;
}
export type WeaponBehavior = "slash" | "projectile" | "orbit" | "aura" | "boomerang" | "area_drop";
export interface WeaponDef {
  behavior: WeaponBehavior;
  dmgType: "attack" | "magic";
  levels: WeaponLevel[];
}

export interface PassiveDef {
  stat: StatName;
  levels: number[];
  minLevel?: number;
}

export type EnemyBehavior = "chase" | "swarm" | "dash" | "ranged" | "boss";

/** Loot a creature drops (card 1.3); see past/data/drops.json. */
export type DropId =
  | "raw_meat" | "berry" | "pelt" | "feather" | "fiber" | "stone" | "charcoal" | "wood";

export interface DropDef {
  /** heal: hero health. xp: experience. fuel: carried fire fuel. */
  effect: "heal" | "xp" | "fuel";
  value: number;
}
export interface EnemyDef {
  behavior: EnemyBehavior;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  size: number;
  knockbackResist: number;
  wobble?: number;
  wobbleFreq?: number;
  range?: number;
  windup?: number;
  dashSpeed?: number;
  dashTime?: number;
  cooldown?: number;
  keep?: number;
  projSpeed?: number;
  projDamage?: number;
  projLife?: number;
  /** Loot dropped on death (card 1.3). Bosses have none. */
  drop?: DropId;
  /** snow_weasel: flee at or below this share of health, at this speed share. */
  fleeHpFraction?: number;
  fleeSpeedMul?: number;
  /** frost_rat: how far it smells food on the ground, and how close to eat. */
  foodSense?: number;
  eatRadius?: number;
  /** ash_wolf: sideways share of its approach, so the pack splits. */
  flankStrength?: number;
  /** shadow_lynx: seconds waiting at the light edge before it pounces anyway. */
  waitSeconds?: number;
  edgeMargin?: number;
  /** mill_spider: how far from where it appeared it will stray. */
  leash?: number;
  /** ice_ram: hero distance that ends its indifference; graze wander radius. */
  alertRange?: number;
  grazeRadius?: number;
  /** cinder_husk: distance from a fire where it stops and stands in it. */
  fireStop?: number;
}

export type BossAttack =
  | { type: "fan"; cooldown: number; count: number; spread: number; speed: number; damage: number; life: number; volleys: number; interval: number }
  | { type: "ring"; cooldown: number; count: number; spin: number; speed: number; damage: number; life: number; volleys: number; interval: number }
  | { type: "slam"; cooldown: number; count: number; radius: number; delay: number; interval: number; damage: number }
  | { type: "summon"; cooldown: number; enemy: string; count: number; radius: number }
  | { type: "dash"; cooldown: number; windup: number; speed: number; time: number };

export interface BossDef extends Omit<EnemyDef, "hp"> {
  hpPerLevel: number;
  attacks: BossAttack[];
  rage: { hpFraction: number; cooldownMul: number; speedMul: number };
}

export interface HeroDef {
  weapon: string;
  stats: Stats;
}

export type TimelineEvent =
  | { at: number; type: "spawn"; enemy: string; rate: number; rateEnd: number; until: number; group: number; min?: number; minEnd?: number }
  | { at: number; type: "ring" | "burst"; enemy: string; count: number };

export interface Timeline {
  scaling: { hpPerMinute: number; damagePerMinute: number };
  bosses: { first: number; every: number; warning: number; order: string[] };
  late: {
    from: number;
    hpGrowth: number;
    damageGrowth: number;
    speedPerMinute: number;
    rate: number;
    rateRamp: number;
    group: number;
    ringEvery: number;
    ringEnemy: string;
    ringCount: number;
    enemies: string[];
  };
  events: TimelineEvent[];
}

export interface Rules {
  hero: { radius: number; iframes: number; pickupRadius: number; magnetSpeed: number };
  combat: { critMul: number; minDamage: number; knockbackDecay: number; separation: number; enemyShotRadius: number; maxEnemyShots: number; hitFlash: number };
  spawn: { maxEnemies: number; distance: number; despawnDistance: number };
  drops: { maxGems: number };
  level: { base: number; steps: { below: number; per: number }[]; costMul: number; cards: number; weaponSlots: number; passiveSlots: number; healFraction: number };
  caps: Partial<Record<StatName, number>>;
  speedCapOfBase: number;
  slash: { first: number; gap: number; searchRange: number; clusterRadius: number; candidates: number; apart: number; elongation: number; fade: number; clear: number };
  projectile: { range: number; hitRadius: number; spread: number };
  boomerang: { range: number; hitRadius: number; spread: number; returnBoost: number };
  bomb: { range: number; flight: number; fireTick: number; fireRadius: number; scatter: number };
  shield: { rehit: number; blockRadius: number };
}

export interface PastContent {
  heroes: Record<string, HeroDef>;
  weapons: Record<string, WeaponDef>;
  passives: Record<string, PassiveDef>;
  enemies: Record<string, EnemyDef>;
  drops: Record<DropId, DropDef>;
  bosses: Record<string, BossDef>;
  timeline: Timeline;
  rules: Rules;
  light: LightDef;
}

export interface Hero {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  dirX: number;
  dirY: number;
  iframes: number;
  /** Seconds until the next blocked hit, when blockEverySec is set. */
  blockIn: number;
}

export interface Enemy {
  id: number;
  type: string;
  boss: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  size: number;
  speed: number;
  damage: number;
  xp: number;
  knockX: number;
  knockY: number;
  flash: number;
  /** Behaviour state: phase, timer and a stored velocity. */
  phase: "move" | "windup" | "dash" | "cast" | "wait";
  timer: number;
  vx: number;
  vy: number;
  /** Last hit time per weapon slot, for weapons that hit again. */
  hitAt: Record<string, number>;
  dead: boolean;
  /** Boss only: cooldown and queued volleys per attack, and the attack being prepared. */
  /** Seconds spent trying to move without getting anywhere (card 1.2). */
  stuck: number;
  /** Where it appeared (card 1.3): spider leash, ram graze centre. */
  homeX: number;
  homeY: number;
  /** ash_wolf flank side, -1 or 1, alternating as wolves spawn. */
  side: number;
  /** shadow_lynx: seconds spent waiting at the light edge. */
  wait: number;
  cooldowns: number[];
  volleys: { left: number; wait: number; fired: number }[];
  attack: number;
  enraged: boolean;
}

export type ShotKind = "slash" | "bolt" | "shield" | "aura" | "axe" | "bomb" | "boom" | "fire" | "enemy";

export interface Shot {
  id: number;
  kind: ShotKind;
  weapon: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  damage: number;
  knockback: number;
  life: number;
  age: number;
  /** slash: seconds the head takes to cross the band. */
  sweep: number;
  pierce: number;
  /** 0 hits each target once; otherwise seconds before it may hit the same target again. */
  rehit: number;
  hit: number[];
  /** slash: head position and length. axe: distance flown. bomb: target. shield: index. */
  a: number;
  b: number;
  returning: boolean;
}

export interface Telegraph {
  x: number;
  y: number;
  radius: number;
  left: number;
  damage: number;
}

export interface Gem {
  kind: "xp" | DropId;
  x: number;
  y: number;
  value: number;
  pulled: boolean;
}

export interface Weapon {
  id: string;
  level: number;
  cooldown: number;
  /** Slashes left in the current series and the time until the next one. */
  queued: number;
  wait: number;
  turn: number;
  /** Shields: whether they are out, and the time left in that phase. */
  active: boolean;
  timer: number;
  spin: number;
  taken: number[];
}

export interface Passive {
  id: string;
  level: number;
}

export type Card =
  | { kind: "weapon" | "passive"; id: string; level: number }
  | { kind: "heal" };

export type PastEvent =
  | { type: "hit"; x: number; y: number; amount: number; crit: boolean }
  | { type: "kill"; x: number; y: number; enemy: string; boss: boolean }
  | { type: "hurt"; amount: number }
  | { type: "blocked" }
  | { type: "fire"; weapon: string }
  | { type: "pickup"; kind: Gem["kind"] }
  | { type: "feed"; fire: string; wood: number; charcoal: number }
  | { type: "levelup"; level: number }
  | { type: "bossWarning"; boss: string; seconds: number }
  | { type: "bossSpawn"; boss: string }
  | { type: "dead" };

export interface PastState {
  status: "running" | "choosing" | "dead";
  seed: number;
  /** nextRandom state. */
  random: number;
  run: number;
  time: number;
  frame: number;
  heroId: string;
  hero: Hero;
  bonus: Bonus;
  stats: Stats;
  move: { x: number; y: number };
  level: number;
  xp: number;
  xpNext: number;
  pendingLevels: number;
  /** Upgrades chosen so far: even picks offer weapons, odd picks passives. */
  picks: number;
  cards: Card[];
  felled: number;
  /** Wood carried; feeding a fire spends all of it. */
  wood: number;
  /** Charcoal carried, from cinder_husks; also fire fuel (card 1.3). */
  charcoal: number;
  /** Total experience gained this run, before level costs. */
  xpEarned: number;
  fires: FireState[];
  weapons: Weapon[];
  passives: Passive[];
  enemies: Enemy[];
  shots: Shot[];
  telegraphs: Telegraph[];
  gems: Gem[];
  director: {
    nextEvent: number;
    spawners: { event: number; owed: number; check: number }[];
    bosses: number;
    warned: number;
    lateOwed: number;
    lateRing: number;
    lateNext: number;
  };
  nextId: number;
  events: PastEvent[];
}

export type PastCommand = { type: "move"; x: number; y: number } | { type: "choose"; index: number };

export interface PastOptions {
  content: PastContent;
  world: World;
  heroId?: string;
  bonus?: Bonus;
}

export type PastSim = EraSim<PastState, PastCommand>;
