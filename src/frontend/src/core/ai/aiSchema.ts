import {
  type Check,
  type InferCheck,
  boolean,
  dict,
  list,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  shape,
  string,
  variant,
} from "../schemaChecks";

export const baseSeeds = ["lunge", "stalk_melee", "ranged_telegraph"] as const;
const attackKeys = [
  "triggerTiles",
  "reachTiles",
  "preferredTiles",
  "distanceTiles",
  "windupSec",
  "dashDurationSec",
  "recoverSec",
  "cooldownSec",
  "radiusTiles",
] as const;
type AttackKey = (typeof attackKeys)[number];
const attackKey = oneOf(...attackKeys);
const aiArg: Check<AiArg> = (value, path) =>
  typeof value === "number" ? positive(value, path) : attackKey(value, path);

const condition = variant("op", {
  InRange: { distance: aiArg },
  OutOfRange: { distance: aiArg },
  HasTag: { tag: string },
  CooldownReady: {},
  HpBelowRatio: { ratio },
  AttackMode: { mode: oneOf("projectile", "aoe") },
});
const action = variant("op", {
  Approach: { speed: optional(number(-4, 4)) },
  StrafeOrKite: {
    preferred: aiArg,
    near: ratio,
    far: positive,
    retreatSpeed: number(-4, 0),
  },
  WindupTelegraph: {
    kind: oneOf("lunge_windup", "melee_windup", "projectile"),
    duration: aiArg,
    radius: optional(aiArg),
    travel: optional(aiArg),
  },
  LungeDash: {
    mode: oneOf("begin", "travel"),
    duration: aiArg,
    distance: optional(aiArg),
  },
  MeleeStrike: {
    once: optional(boolean),
    reach: optional(aiArg),
    cone: optional(number(0, 360)),
  },
  FireProjectile: {},
  CastAoeTelegraph: { duration: aiArg, radius: optional(aiArg) },
  CastAoe: {},
  Recover: { duration: aiArg },
});

const phase = dict(
  shape({
    priority: optional(number(-1000, 1000, true)),
    when: optional(list(condition)),
    actions: dict(action),
    continue: optional(boolean),
  }),
);
export const aiBlueprint = shape({
  chase: phase,
  windup: phase,
  attack: optional(phase),
});
export const seedBlueprints = shape({
  lunge: aiBlueprint,
  stalk_melee: aiBlueprint,
  ranged_telegraph: aiBlueprint,
});
export type AiBlueprints = InferCheck<typeof seedBlueprints>;
export type AiBlueprint = InferCheck<typeof aiBlueprint>;
export type AiCondition = InferCheck<typeof condition>;
export type AiAction = InferCheck<typeof action>;
export type AiArg = number | AttackKey;
