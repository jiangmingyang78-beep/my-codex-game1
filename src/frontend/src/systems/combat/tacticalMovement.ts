import type { EnemyState, RunState, Systems } from "@/core/types";
import { blockedAt } from "../world/collision";
import type { IWorldContext } from "../world/worldContext";
import { ENEMY_RADIUS } from "./combatMath";
import {
  type TorchBand,
  edgeDisplacement,
  flankDisplacement,
  flankSide,
  rotateSteering,
  smoothSteering,
} from "./stealthFlank";

type Point = { x: number; y: number };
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
