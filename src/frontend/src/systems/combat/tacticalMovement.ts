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
export class SteeringScratch {
  readonly next = { x: 0, y: 0 };
  readonly desired = { x: 0, y: 0 };
  readonly blended = { x: 0, y: 0 };
  readonly wing = { x: 0, y: 0 };
  readonly radial = { x: 0, y: 0 };
  readonly edge = { x: 0, y: 0 };
  readonly probe = { x: 0, y: 0 };
  readonly memory = new WeakMap<EnemyState, SteeringMemory>();
}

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
  scratch: SteeringScratch,
) {
  const desired = scratch.desired;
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
    let memory = scratch.memory.get(enemy);
    if (!memory) {
      memory = { id: enemy.id, time, mode, velocity: { x: 0, y: 0 } };
      scratch.memory.set(enemy, memory);
    }
    memory.id = enemy.id;
    memory.time = time;
    memory.mode = mode;
    velocity = memory.velocity;
    velocity.x = desired.x;
    velocity.y = desired.y;
    enemy.steering = memory;
  }
  const cap = Math.min(
    dt,
    distance2D(raw.x, raw.y) / (distance2D(velocity.x, velocity.y) || 1),
  );
  if (velocity.x * raw.x + velocity.y * raw.y < 0) return raw;
  scratch.blended.x = velocity.x * cap;
  scratch.blended.y = velocity.y * cap;
  return scratch.blended;
}

function probe(
  enemy: Point,
  step: Point,
  distance: number,
  probePoint: Point,
): Point {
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
  scratch: SteeringScratch,
): Point {
  const route = context.steer(
    enemy,
    desired.x,
    desired.y,
    scratch.next,
    shadowFlank,
  );
  if (dt <= 0 || pack < 2) return route;
  const tile = context.tileSize;
  const wing = flankDisplacement(route, enemy.id, pack, peak, scratch.wing);
  const maxLight = shadowFlank
    ? lightAt(context, probe(enemy, route, tile * 0.7, scratch.probe), tile) + 1
    : 15;
  const wingAhead = probe(enemy, wing, tile * 0.7, scratch.probe);
  if (
    !passable(state, sys, wingAhead) ||
    (shadowFlank && lightAt(context, wingAhead, tile) > maxLight)
  ) {
    enemy.steering = undefined;
    return route;
  }
  const blended = smooth(enemy, wing, dt, state, "melee", scratch);
  const blendedAhead = probe(enemy, blended, tile * 0.7, scratch.probe);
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
  scratch: SteeringScratch,
) {
  const toHero = scratch.radial;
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
    scratch.edge,
  );
  const reach = context.tileSize * 0.55;
  const blocked = !passable(
    state,
    sys,
    probe(enemy, desired, reach, scratch.probe),
  );
  if (distance > band.far && (!clearShot || blocked)) {
    desired = context.steer(enemy, desired.x, desired.y, scratch.next);
  } else if (blocked || (!desired.x && !desired.y)) {
    let facing = desired;
    if (!desired.x && !desired.y) {
      scratch.wing.x = (toHero.x * maxStep) / distance;
      scratch.wing.y = (toHero.y * maxStep) / distance;
      facing = scratch.wing;
    }
    const turn = flankSide(enemy.id) * (blocked ? Math.PI / 3 : Math.PI / 2);
    const side = rotateSteering(facing, turn, scratch.radial);
    desired = passable(state, sys, probe(enemy, side, reach, scratch.probe))
      ? side
      : rotateSteering(facing, -turn, scratch.radial);
  }
  const blended = smooth(enemy, desired, dt, state, "edge", scratch);
  const delta = passable(
    state,
    sys,
    probe(enemy, blended, reach, scratch.probe),
  )
    ? blended
    : desired;
  move(enemy, delta.x, delta.y);
  return true;
}
