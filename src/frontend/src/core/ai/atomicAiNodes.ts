import type { EnemyAttack } from "../dataTypes";
import { EVT } from "../events";
import { invalid } from "../schemaChecks";
import { distance2D } from "../spatialHash";
import type { AiAction, AiArg, AiCondition } from "./aiSchema";
import type {
  ActionNode,
  ConditionNode,
  Point,
  SeedActor,
  SeedContext,
  SeedName,
} from "./aiTypes";

function parameter(arg: AiArg, attack: EnemyAttack): number {
  return typeof arg === "number" ? arg : attack[arg]!;
}

function toward(
  enemy: SeedActor,
  dt: number,
  target: Point,
  ctx: SeedContext,
  speed: number,
): void {
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const scale = (speed * dt) / (distance2D(dx, dy) || 1);
  ctx.moveBy(enemy, dx * scale, dy * scale);
}

function windup(
  enemy: SeedActor,
  target: Point,
  ctx: SeedContext,
  duration: number,
  seed: SeedName,
  kind: string,
  radius?: number,
  travel?: number,
): void {
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const distance = distance2D(dx, dy) || 1;
  enemy.dirX = dx / distance;
  enemy.dirY = dy / distance;
  enemy.phase = "windup";
  enemy.phaseSec = duration * (ctx.windupMultiplier ?? 1);
  enemy.hitDone = false;
  const payload: Record<string, unknown> = {
    id: enemy.id,
    enemyId: enemy.enemyId,
    kind,
    duration: enemy.phaseSec,
  };
  if (kind === "lunge_windup") {
    payload.dir = { x: enemy.dirX, y: enemy.dirY };
    payload.distancePx = travel;
  } else if (kind === "melee_windup") {
    payload.radiusPx = radius;
  } else {
    enemy.aimX = target.x;
    enemy.aimY = target.y;
    payload.targetX = enemy.aimX;
    payload.targetY = enemy.aimY;
    payload.radiusPx = radius;
  }
  ctx.emitEvent("enemy.telegraph", enemy.x, enemy.y, payload);
  ctx.emitEvent(EVT.windup, enemy.x, enemy.y, {
    id: enemy.id,
    enemyId: enemy.enemyId,
    attack: seed,
    seconds: enemy.phaseSec,
  });
}

export function makeCondition(node: AiCondition): ConditionNode {
  switch (node.op) {
    case "InRange":
      return (_e, _dt, _target, ctx, attack) =>
        ctx.distance <= parameter(node.distance, attack) * ctx.tileSize;
    case "OutOfRange":
      return (_e, _dt, _target, ctx, attack) =>
        ctx.distance > parameter(node.distance, attack) * ctx.tileSize;
    case "HasTag":
      return (_e, _dt, _target, ctx) => ctx.hasTag?.(node.tag) === true;
    case "CooldownReady":
      return (enemy) => enemy.phaseSec <= 0;
    case "HpBelowRatio":
      return (enemy, _dt, _target, ctx) =>
        enemy.hp / ctx.config.maxHp <= node.ratio;
    case "AttackMode":
      return (_e, _dt, _target, _ctx, attack) => attack.mode === node.mode;
  }
}

function releaseThreat(
  attack: EnemyAttack,
  mode: "projectile" | "aoe",
): ActionNode {
  const definition = attack.mode === mode ? attack : { ...attack, mode };
  const aim = { x: 0, y: 0 };
  return (enemy, _dt, target, ctx, _attack, damage) => {
    aim.x = enemy.aimX ?? target.x;
    aim.y = enemy.aimY ?? target.y;
    ctx.spawnEnemyThreat(enemy, aim, definition, damage);
  };
}

export function makeAction(node: AiAction, attack: EnemyAttack): ActionNode {
  switch (node.op) {
    case "Approach":
      return (e, dt, p, ctx, _attack, _damage, speed) =>
        toward(e, dt, p, ctx, speed * (node.speed ?? 1));
    case "StrafeOrKite":
      return (e, dt, p, ctx, attack, _damage, speed) => {
        const preferred = parameter(node.preferred, attack) * ctx.tileSize;
        if (ctx.positionRanged) return ctx.positionRanged(e, speed);
        if (ctx.distance > preferred * node.far) toward(e, dt, p, ctx, speed);
        else if (ctx.distance < preferred * node.near) {
          // Keep the original scale-then-retreat order for deterministic movement.
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const scale =
            (speed * dt * node.retreatSpeed) / (distance2D(dx, dy) || 1);
          ctx.moveBy(e, dx * scale, dy * scale);
        } else return false;
        return true;
      };
    case "WindupTelegraph":
      return (e, _dt, p, ctx, attack, _damage, _speed, seed) =>
        windup(
          e,
          p,
          ctx,
          parameter(node.duration, attack),
          seed,
          node.kind,
          (node.radius === undefined
            ? (attack.radiusTiles ?? 1.2)
            : parameter(node.radius, attack)) * ctx.tileSize,
          node.travel === undefined
            ? undefined
            : parameter(node.travel, attack) * ctx.tileSize,
        );
    case "CastAoeTelegraph":
      return (e, _dt, p, ctx, attack, _damage, _speed, seed) =>
        windup(
          e,
          p,
          ctx,
          parameter(node.duration, attack),
          seed,
          "aoe_zone",
          (node.radius === undefined
            ? (attack.radiusTiles ?? 1.2)
            : parameter(node.radius, attack)) * ctx.tileSize,
        );
    case "LungeDash":
      if (node.mode === "begin")
        return (enemy, _dt, _p, _ctx, attack) => {
          enemy.phase = "attack";
          enemy.phaseSec = parameter(node.duration, attack);
        };
      return (enemy, dt, _p, ctx, attack) => {
        const travel =
          (parameter(node.distance!, attack) * ctx.tileSize * dt) /
          parameter(node.duration, attack);
        ctx.moveBy(enemy, enemy.dirX * travel, enemy.dirY * travel);
      };
    case "MeleeStrike":
      return (enemy, _dt, _p, ctx, attack, damage) => {
        if (node.once && enemy.hitDone) return;
        const reach =
          node.reach === undefined
            ? undefined
            : parameter(node.reach, attack) * ctx.tileSize;
        if (ctx.checkPlayerHit(enemy, reach, damage, node.cone) && node.once)
          enemy.hitDone = true;
      };
    case "FireProjectile":
      return releaseThreat(attack, "projectile");
    case "CastAoe":
      return releaseThreat(attack, "aoe");
    case "Recover":
      return (enemy, _dt, _p, _ctx, attack) => {
        enemy.phase = "recovery";
        enemy.phaseSec = parameter(node.duration, attack);
        enemy.aimX = undefined;
        enemy.aimY = undefined;
      };
  }
}

export function validateNode(
  node: AiAction | AiCondition,
  attack: EnemyAttack,
  path: string,
): void {
  if (
    node.op === "LungeDash" &&
    node.mode === "travel" &&
    node.distance === undefined
  )
    invalid(`${path}.distance`, "travel requires a dash distance");
  for (const key of [
    "distance",
    "preferred",
    "duration",
    "radius",
    "travel",
    "reach",
  ] as const) {
    const value = (node as Partial<Record<typeof key, AiArg>>)[key];
    if (typeof value === "string" && attack[value] === undefined)
      invalid(`${path}.${key}`, `missing attack parameter ${value}`);
  }
  if (node.op === "StrafeOrKite" && node.near >= node.far)
    invalid(`${path}.far`, "must exceed near");
}
