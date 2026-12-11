import { ATTR } from "@/core/features/attributes";
import {
  type EffectSpec,
  GameplayEffects,
  type Modifier,
  applyModifier,
  effectAllowed,
} from "@/core/gas/gameplayEffects";
import { GameplayTags } from "@/core/gas/gameplayTags";
import type { RunState, Systems } from "@/core/types";
import { heroMaxHp } from "@/systems/itemEffects";
import { INK_LIMITS, INK_STAGES, type InkStage } from "./inkAbilityConfig";
import {
  getInkState,
  heroCombatPolarity,
  isInsideInkSeal,
  isTileScarred,
} from "./inkPolarity";
import { inkResonance } from "./inkResonance";

const stageTags = [
  "State.Ink.Natural",
  "State.Ink.Tier1",
  "State.Ink.Tier2",
  "State.Ink.Tier3",
  "State.Ink.Tier4",
] as const;
const SEAL = "Protection.CinnabarSeal";
const PAPER = "State.Ink.Paper";
const DARK = "State.Ink.Dark";
const FROZEN = "State.Ink.FrozenWater";
const EROSION = "State.Ink.Erosion";
const BACKLASH = "State.Ink.Backlash";
const SCAR = "State.Ink.Scar";
const BURN_IMMUNITY = "Immunity.Burn";
const DRAIN = "Health.InkDrain";
const PAPER_GRACE = "Protection.Ink.PaperGrace";
const untagged = new GameplayTags();
const owners = new WeakMap<RunState, { tags: GameplayTags; tier: InkStage }>();

export function inkTags(
  state: RunState,
  sys?: Systems,
  tx?: number,
  ty?: number,
): GameplayTags {
  const ink = getInkState(state);
  const tier = ink.stage;
  let cache = owners.get(state);
  if (!cache) {
    cache = { tags: new GameplayTags(), tier };
    owners.set(state, cache);
  }
  const { tags } = cache;
  tags.set(stageTags[cache.tier], cache.tier === tier && tier > 0);
  tags.set(stageTags[tier], tier > 0);
  cache.tier = tier;
  const size = sys?.world.tileSize;
  const x =
    tx ?? (size === undefined ? undefined : Math.floor(state.hero.x / size));
  const y =
    ty ?? (size === undefined ? undefined : Math.floor(state.hero.y / size));
  tags.set(
    SEAL,
    x !== undefined && y !== undefined && isInsideInkSeal(state, x, y),
  );
  tags.set(
    SCAR,
    x !== undefined &&
      y !== undefined &&
      ink.scarMask.size > 0 &&
      isTileScarred(state, x, y),
  );
  tags.set(PAPER, tier === 4 && ink.heroPolarity === "PAPER_WHITE");
  tags.set(DARK, tier === 4 && ink.heroPolarity === "INK_BLACK");
  const combatPolarity =
    tier !== 4
      ? null
      : tags.has(SEAL)
        ? "neutral"
        : sys && tx === undefined && ty === undefined
          ? heroCombatPolarity(state, sys)
          : ink.heroPolarity === "PAPER_WHITE"
            ? "white"
            : "black";
  tags.set("ink.polarity.white", combatPolarity === "white");
  tags.set("ink.polarity.black", combatPolarity === "black");
  tags.set("ink.polarity.neutral", combatPolarity === "neutral");
  tags.set(PAPER_GRACE, tier === 4 && inkResonance(state).paperGraceSec > 0);
  tags.set("State.Ink.PolarityInverted", ink.inverted);
  tags.set(FROZEN, INK_STAGES[tier].waterFrozen);
  tags.set(BURN_IMMUNITY, INK_STAGES[tier].burnImmune);
  tags.set(EROSION, ink.erosionSec > 0);
  tags.set(BACKLASH, ink.backlashSec > 0);
  tags.set("Env.Weather.Blizzard", state.weather.weatherId === "blizzard");
  return tags;
}

const multiply = (
  value: Modifier["value"],
  requires?: readonly string[],
  blockedBy?: readonly string[],
): Modifier => ({ op: "multiply", value, requires, blockedBy });
const override = (
  value: Modifier["value"],
  requires?: readonly string[],
  blockedBy?: readonly string[],
): Modifier => ({ op: "override", value, requires, blockedBy });

function stageEffects(tier: InkStage) {
  const stack = new GameplayEffects();
  const stage = () => INK_STAGES[tier];
  const apply = (id: string, modifiers: EffectSpec["modifiers"]) =>
    stack.apply({ id, modifiers }, untagged);
  apply("Effect.Ink.Stage", {
    [ATTR.move]: multiply(() => stage().moveMult),
    [ATTR.hunger]: multiply(() => stage().hungerDrainMult),
    [ATTR.torch]: multiply(() => stage().torchDrainMult),
    [ATTR.fireSpread]: multiply(() => stage().fireSpreadMult),
    [ATTR.heatSense]: multiply(() => stage().heatSenseMult),
    [ATTR.warmFire]: multiply(() => (stage().coldFire ? 0 : 1)),
    [ATTR.resistance]: multiply(() => (stage().resistanceZero ? 0 : 1)),
    [ATTR.moisture]: override(0, [FROZEN]),
    [ATTR.regen]: multiply(() => (stage().regenBlocked ? 0 : 1), undefined, [
      SEAL,
    ]),
    [ATTR.growth]: multiply(() => (stage().regenBlocked ? 0 : 1), undefined, [
      SEAL,
    ]),
    [DRAIN]: override(() => stage().hpDrainPerSec),
  });
  apply("Effect.Ink.CinnabarSeal", { [DRAIN]: multiply(0.25, [SEAL]) });
  apply("Effect.Ink.PaperSoulDrain", {
    [DRAIN]: {
      op: "add",
      value: () => INK_LIMITS.paperSoulDrainPerSec,
      requires: [PAPER],
      blockedBy: [SEAL, PAPER_GRACE],
    },
  });
  apply("Effect.Ink.Polarity", {
    [ATTR.move]: multiply(() => INK_LIMITS.paperSpeedMult, [PAPER], [SEAL]),
  });
  apply("Effect.Ink.DarkPolarity", {
    [ATTR.move]: multiply(() => INK_LIMITS.inkSpeedMult, [DARK], [SEAL]),
  });
  apply("Effect.Ink.Erosion", {
    [ATTR.move]: multiply(() => INK_LIMITS.erosionSpeedMult, [EROSION]),
  });
  apply("Effect.Ink.Backlash", {
    [ATTR.move]: multiply(() => INK_LIMITS.backlashSpeedMult, [BACKLASH]),
  });
  apply("Effect.Ink.Scar", {
    [ATTR.regen]: override(0, [SCAR]),
    [ATTR.growth]: override(0, [SCAR]),
  });
  return stack;
}

const stages = ([0, 1, 2, 3, 4] as const).map(stageEffects);
export const frostSpike = {
  id: "Effect.Ink.FrostSpike",
  requires: [FROZEN],
  blockedBy: [SEAL],
};
const burn = { blockedBy: [BURN_IMMUNITY] };

export function inkBlocksDamage(state: RunState, cause: string): boolean {
  return cause === "burn" && !effectAllowed(inkTags(state), burn);
}

export function applyInkDrain(tier: InkStage, tags: GameplayTags): number {
  return stages[tier].value(DRAIN, 0, tags);
}

export function inkAdjustedMaxHp(state: RunState, baseMaxHp: number): number {
  const { maxHpPenalty } = getInkState(state);
  const floor = Math.min(baseMaxHp, INK_LIMITS.minMaxHpFloor);
  return Math.max(floor, applyModifier(baseMaxHp, "add", -maxHpPenalty));
}

export function inkHpPenaltyRoom(state: RunState, sys: Systems): number {
  const base = heroMaxHp(sys.data, state.inventory, state.heroId);
  return Math.max(
    0,
    base - INK_LIMITS.minMaxHpFloor - getInkState(state).maxHpPenalty,
  );
}

export function coarseInkCost(hero: { hp: number; hunger: number }): void {
  hero.hp = Math.min(
    hero.hp,
    Math.max(1, hero.hp - INK_LIMITS.coarseReshapeHpCost),
  );
  hero.hunger = Math.max(0, hero.hunger - INK_LIMITS.coarseReshapeHungerCost);
}

export function inkPenaltyForCells(cells: number): number {
  return Math.min(
    INK_LIMITS.maxHpPenaltyPerCast,
    Math.ceil(cells / INK_LIMITS.cellsPerHpPenalty),
  );
}

export function applyInkHpPenalty(
  state: RunState,
  sys: Systems,
  penalty: number,
): number {
  const ink = getInkState(state);
  const base = heroMaxHp(sys.data, state.inventory, state.heroId);
  const previous = ink.maxHpPenalty;
  ink.maxHpPenalty = Math.min(
    Math.max(0, base - INK_LIMITS.minMaxHpFloor),
    previous + penalty,
  );
  state.hero.hp = Math.min(state.hero.hp, inkAdjustedMaxHp(state, base));
  return ink.maxHpPenalty - previous;
}

export function modifyInkAttribute(
  state: RunState,
  attribute: string,
  base: number,
  sys?: Systems,
  tx?: number,
  ty?: number,
): number {
  if (attribute === ATTR.maxHp) return inkAdjustedMaxHp(state, base);
  const tier = getInkState(state).stage;
  const tags =
    attribute === ATTR.move ||
    attribute === ATTR.moisture ||
    attribute === ATTR.regen ||
    attribute === ATTR.growth
      ? inkTags(state, sys, tx, ty)
      : untagged;
  const stack = stages[tier];
  return attribute === ATTR.move
    ? base * stack.value(attribute, 1, tags)
    : stack.value(attribute, base, tags);
}
