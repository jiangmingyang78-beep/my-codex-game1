import { hashString } from "@/core/rng";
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

function rotateSteering({ x, y }: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** Preserve speed and forward progress while a pack approaches on both wings. */
export function flankDisplacement(
  toward: Point,
  id: string | number,
  pack: number,
  peak = false,
): Point {
  if (pack < 2) return toward;
  return rotateSteering(toward, flankSide(id) * (peak ? 0.62 : 0.42));
}

export function torchBand(radius: number): TorchBand {
  return { near: radius * 0.95, far: radius * 1.15 };
}

/** Signed radial step. Inside the band, the ranged attacker holds position. */
export function edgeDisplacement(
  toHero: Point,
  band: TorchBand,
  maxStep: number,
  id: string | number,
  distance = Math.hypot(toHero.x, toHero.y),
): Point {
  if (!distance)
    return { x: flankSide(id) * Math.min(band.near, maxStep), y: 0 };
  const inset = (band.far - band.near) * 0.15;
  const desired =
    distance > band.far
      ? distance - band.far + inset
      : distance < band.near
        ? distance - band.near - inset
        : 0;
  const scale = Math.max(-maxStep, Math.min(maxStep, desired)) / distance;
  return { x: toHero.x * scale, y: toHero.y * scale };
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
type SteeringMemory = {
  id: string;
  time: number;
  mode: "melee" | "edge";
  velocity: Point;
};
const memory = new WeakMap<RunState, WeakMap<EnemyState, SteeringMemory>>();

function smooth(
  enemy: EnemyState,
  raw: Point,
  dt: number,
  state: RunState,
  mode: "melee" | "edge",
) {
  const desired = { x: raw.x / dt, y: raw.y / dt };
  let actors = memory.get(state);
  if (!actors) {
    actors = new WeakMap();
    memory.set(state, actors);
  }
  const time = state.elapsedSec;
  const prior = actors.get(enemy);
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
  } else actors.set(enemy, { id: enemy.id, time, mode, velocity });
  const cap = Math.min(
    dt,
    Math.hypot(raw.x, raw.y) / (Math.hypot(velocity.x, velocity.y) || 1),
  );
  if (velocity.x * raw.x + velocity.y * raw.y < 0) return raw;
  return { x: velocity.x * cap, y: velocity.y * cap };
}

function probe(enemy: Point, step: Point, distance: number): Point {
  const scale = distance / (Math.hypot(step.x, step.y) || 1);
  return { x: enemy.x + step.x * scale, y: enemy.y + step.y * scale };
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
  const wing = flankDisplacement(route, enemy.id, pack, peak);
  const lightAt = (p: Point) =>
    context.light.blockAt(Math.floor(p.x / tile), Math.floor(p.y / tile));
  const maxLight = shadowFlank
    ? lightAt(probe(enemy, route, tile * 0.7)) + 1
    : 15;
  const viable = (step: Point) => {
    const ahead = probe(enemy, step, tile * 0.7);
    return (
      passable(state, sys, ahead) &&
      (!shadowFlank || lightAt(ahead) <= maxLight)
    );
  };
  if (!viable(wing)) {
    memory.get(state)?.delete(enemy);
    return route;
  }
  const blended = smooth(enemy, wing, dt, state, "melee");
  return viable(blended) ? blended : wing;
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
  const toHero = { x: state.hero.x - enemy.x, y: state.hero.y - enemy.y };
  const distance = Math.hypot(toHero.x, toHero.y);
  const maxStep = speed * dt;
  if (distance >= band.near && distance <= band.far && clearShot) {
    memory.get(state)?.delete(enemy);
    return false;
  }
  if (dt <= 0) return true;
  let desired = edgeDisplacement(toHero, band, maxStep, enemy.id, distance);
  const ahead = (step: Point) =>
    passable(state, sys, probe(enemy, step, context.tileSize * 0.55));
  const blocked = !ahead(desired);
  if (distance > band.far && (!clearShot || blocked)) {
    desired = context.steer(enemy, desired.x, desired.y, next);
  } else if (blocked || (!desired.x && !desired.y)) {
    const facing =
      desired.x || desired.y
        ? desired
        : {
            x: (toHero.x * maxStep) / distance,
            y: (toHero.y * maxStep) / distance,
          };
    const turn = flankSide(enemy.id) * (blocked ? Math.PI / 3 : Math.PI / 2);
    const side = rotateSteering(facing, turn);
    desired = ahead(side) ? side : rotateSteering(facing, -turn);
  }
  const blended = smooth(enemy, desired, dt, state, "edge");
  const delta = ahead(blended) ? blended : desired;
  move(enemy, delta.x, delta.y);
  return true;
}
