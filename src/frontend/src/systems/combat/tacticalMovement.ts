import { hashString } from "@/core/rng";
import { distance2D } from "@/core/spatialHash";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { blockedAt } from "../world/collision";
import type { IWorldContext } from "../world/worldContext";
import { ENEMY_RADIUS } from "./combatMath";

type Point = { x: number; y: number };
export interface TorchBand {
  near: number;
  far: number;
}

export function flankSide(id: string | number): -1 | 1 {
  const value = String(id);
  const last = value.charCodeAt(value.length - 1) - 48;
  const parity = last >= 0 && last <= 9 ? last : hashString(value);
  return parity % 2 === 0 ? -1 : 1;
}

function rotateSteering({ x, y }: Point, angle: number, out: Point): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  out.x = x * cos - y * sin;
  out.y = x * sin + y * cos;
  return out;
}

/** Preserve speed and forward progress while a pack approaches on both wings. */
export function flankDisplacement(
  toward: Point,
  id: string | number,
  pack: number,
  peak = false,
  out: Point = { x: 0, y: 0 },
): Point {
  if (pack < 2) return toward;
  return rotateSteering(toward, flankSide(id) * (peak ? 0.62 : 0.42), out);
}

export function torchBand(
  radius: number,
  out: TorchBand = { near: 0, far: 0 },
): TorchBand {
  out.near = radius * 0.95;
  out.far = radius * 1.15;
  return out;
}

/** Signed radial step. Inside the band, the ranged attacker holds position. */
export function edgeDisplacement(
  toHero: Point,
  band: TorchBand,
  maxStep: number,
  id: string | number,
  distance = distance2D(toHero.x, toHero.y),
  out: Point = { x: 0, y: 0 },
): Point {
  if (!distance) {
    out.x = flankSide(id) * Math.min(band.near, maxStep);
    out.y = 0;
    return out;
  }
  const inset = (band.far - band.near) * 0.15;
  const desired =
    distance > band.far
      ? distance - band.far + inset
      : distance < band.near
        ? distance - band.near - inset
        : 0;
  const scale = Math.max(-maxStep, Math.min(maxStep, desired)) / distance;
  out.x = toHero.x * scale;
  out.y = toHero.y * scale;
  return out;
}

export function smoothSteering(
  previous: Point,
  desired: Point,
  sec: number,
  out: Point = { x: 0, y: 0 },
): Point {
  const blend = 1 - Math.exp(-14 * sec);
  out.x = previous.x + (desired.x - previous.x) * blend;
  out.y = previous.y + (desired.y - previous.y) * blend;
  return out;
}
type Step = (enemy: EnemyState, dx: number, dy: number) => void;
const next = { x: 0, y: 0 };
const desiredVelocity = { x: 0, y: 0 };
const blendedStep = { x: 0, y: 0 };
const wingStep = { x: 0, y: 0 };
const radial = { x: 0, y: 0 };
const edgeStep = { x: 0, y: 0 };
const probePoint = { x: 0, y: 0 };
export type SteeringMemory = {
  id: string;
  time: number;
  mode: "melee" | "edge";
  velocity: Point;
};
function smooth(
  enemy: EnemyState,
  raw: Point,
  dt: number,
  state: RunState,
  mode: "melee" | "edge",
) {
  const desired = desiredVelocity;
  desired.x = raw.x / dt;
  desired.y = raw.y / dt;
  const time = state.elapsedSec;
  const prior = enemy.steering;
  let velocity = desired;
  if (prior) {
    velocity = prior.velocity;
    if (
      prior.id === enemy.id &&
      prior.mode === mode &&
      time - prior.time < 0.22
    ) {
      smoothSteering(velocity, desired, dt, velocity);
    } else {
      velocity.x = desired.x;
      velocity.y = desired.y;
    }
    prior.id = enemy.id;
    prior.time = time;
    prior.mode = mode;
  } else {
    velocity = { x: desired.x, y: desired.y };
    enemy.steering = { id: enemy.id, time, mode, velocity };
  }
  const cap = Math.min(
    dt,
    distance2D(raw.x, raw.y) / (distance2D(velocity.x, velocity.y) || 1),
  );
  if (velocity.x * raw.x + velocity.y * raw.y < 0) return raw;
  blendedStep.x = velocity.x * cap;
  blendedStep.y = velocity.y * cap;
  return blendedStep;
}

function probe(enemy: Point, step: Point, distance: number): Point {
  const scale = distance / (distance2D(step.x, step.y) || 1);
  probePoint.x = enemy.x + step.x * scale;
  probePoint.y = enemy.y + step.y * scale;
  return probePoint;
}

function passable(state: RunState, sys: Systems, at: Point) {
  return !blockedAt(
    sys.world,
    state.changesByObjectId,
    at.x,
    at.y,
    ENEMY_RADIUS,
  );
}

export function tacticalPursuit(
  enemy: EnemyState,
  desired: Point,
  dt: number,
  state: RunState,
  sys: Systems,
  context: IWorldContext,
  shadowFlank: boolean,
  pack: number,
  peak: boolean,
): Point {
  const route = context.steer(enemy, desired.x, desired.y, next, shadowFlank);
  if (dt <= 0 || pack < 2) return route;
  const tile = context.tileSize;
  const wing = flankDisplacement(route, enemy.id, pack, peak, wingStep);
  const maxLight = shadowFlank
    ? lightAt(context, probe(enemy, route, tile * 0.7), tile) + 1
    : 15;
  const wingAhead = probe(enemy, wing, tile * 0.7);
  if (
    !passable(state, sys, wingAhead) ||
    (shadowFlank && lightAt(context, wingAhead, tile) > maxLight)
  ) {
    enemy.steering = undefined;
    return route;
  }
  const blended = smooth(enemy, wing, dt, state, "melee");
  const blendedAhead = probe(enemy, blended, tile * 0.7);
  return passable(state, sys, blendedAhead) &&
    (!shadowFlank || lightAt(context, blendedAhead, tile) <= maxLight)
    ? blended
    : wing;
}

function lightAt(context: IWorldContext, p: Point, tile: number) {
  return context.light.blockAt(Math.floor(p.x / tile), Math.floor(p.y / tile));
}

/** Returns true while repositioning. Only a clear shot within the band arms a tell. */
export function positionAtTorchEdge(
  enemy: EnemyState,
  speed: number,
  dt: number,
  state: RunState,
  sys: Systems,
  context: IWorldContext,
  band: TorchBand,
  clearShot: boolean,
  move: Step,
) {
  const toHero = radial;
  toHero.x = state.hero.x - enemy.x;
  toHero.y = state.hero.y - enemy.y;
  const distance = distance2D(toHero.x, toHero.y);
  const maxStep = speed * dt;
  if (distance >= band.near && distance <= band.far && clearShot) {
    enemy.steering = undefined;
    return false;
  }
  if (dt <= 0) return true;
  let desired = edgeDisplacement(
    toHero,
    band,
    maxStep,
    enemy.id,
    distance,
    edgeStep,
  );
  const reach = context.tileSize * 0.55;
  const blocked = !passable(state, sys, probe(enemy, desired, reach));
  if (distance > band.far && (!clearShot || blocked)) {
    desired = context.steer(enemy, desired.x, desired.y, next);
  } else if (blocked || (!desired.x && !desired.y)) {
    let facing = desired;
    if (!desired.x && !desired.y) {
      wingStep.x = (toHero.x * maxStep) / distance;
      wingStep.y = (toHero.y * maxStep) / distance;
      facing = wingStep;
    }
    const turn = flankSide(enemy.id) * (blocked ? Math.PI / 3 : Math.PI / 2);
    const side = rotateSteering(facing, turn, radial);
    desired = passable(state, sys, probe(enemy, side, reach))
      ? side
      : rotateSteering(facing, -turn, radial);
  }
  const blended = smooth(enemy, desired, dt, state, "edge");
  const delta = passable(state, sys, probe(enemy, blended, reach))
    ? blended
    : desired;
  move(enemy, delta.x, delta.y);
  return true;
}
