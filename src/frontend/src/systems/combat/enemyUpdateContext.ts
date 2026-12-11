import type { Point } from "@/core/ai/aiTypes";
import type { EnemyDef } from "@/core/dataTypes";
import { enemyIds } from "@/core/enemyRoster";
import { makeEvent } from "@/core/events";
import { simFeatures } from "@/core/features/featureRegistry";
import { withinRadius } from "@/core/spatialHash";
import type {
  EnemyState,
  GameEvent,
  Projectile,
  RunState,
  Systems,
} from "@/core/types";
import type { AdventureSpecialBehavior } from "@/entities/adventureSpecialEnemies";
import { isEternalRun } from "../eternal/eternalRuntime";
import { HERO_RADIUS, chaseDisplacement } from "../movement";
import { runContext } from "../world/runContext";
import { heldTorchRadius, syncRunLight } from "../world/runLight";
import type { updateBossCombat } from "./bossCombat";
import { ENEMY_RADIUS, inCone } from "./combatMath";
import { difficultyModifiers } from "./difficultyContracts";
import { snapshotEnemyCrowd } from "./enemyCrowd";
import { moveEnemyBy } from "./enemyMovement";
import { clearPath, spawnThreat, strike } from "./enemyThreats";
import {
  SteeringScratch,
  positionAtTorchEdge,
  tacticalPursuit,
  torchBand,
} from "./tacticalMovement";

type Route = "direct" | "pursue" | "flank";
type BossContext = Parameters<typeof updateBossCombat>[3];

class EnemyHooks implements BossContext {
  readonly direction = { x: 0, y: 0 };
  config!: EnemyDef;
  distance = 0;
  tileSize = 0;
  windupMultiplier = 1;
  route: Route = "direct";
  pursuit: Route = "pursue";
  positionRanged?: BossContext["positionRanged"];

  constructor(private readonly frame: EnemyUpdateFrame) {}

  hasTag(tag: Parameters<NonNullable<BossContext["hasTag"]>>[0]) {
    return simFeatures.hasTag(this.frame.state, tag, this.frame.sys);
  }
  moveBy(enemy: EnemyState, dx: number, dy: number) {
    this.frame.move(enemy, dx, dy, this.route);
  }
  pursue(enemy: EnemyState, dx: number, dy: number) {
    this.frame.move(enemy, dx, dy, this.pursuit);
  }
  clearPath() {
    return this.frame.clearShot();
  }
  emitEvent(
    type: string,
    x: number,
    y: number,
    payload: Record<string, unknown>,
  ) {
    this.frame.events.push(makeEvent(type, x, y, payload));
  }
  checkPlayerHit(
    source: EnemyState,
    reach = ENEMY_RADIUS + HERO_RADIUS + 3,
    damage = this.config.attackDamage,
    coneDeg?: number,
  ) {
    const { state, sys, target } = this.frame;
    return (
      (coneDeg
        ? inCone(
            source.x,
            source.y,
            source.dirX,
            source.dirY,
            target.x,
            target.y,
            reach,
            coneDeg,
            HERO_RADIUS,
          )
        : withinRadius(target.x - source.x, target.y - source.y, reach)) &&
      clearPath(state, sys, source.x, source.y, target.x, target.y) &&
      this.frame.hit(damage)
    );
  }
  spawnEnemyThreat(
    source: EnemyState,
    aim: Point,
    attack: Parameters<BossContext["spawnEnemyThreat"]>[2],
    damage = this.config.attackDamage,
  ) {
    const { state, sys, events } = this.frame;
    spawnThreat(state, sys, events, source, aim, attack, damage);
  }
}

class EnemyUpdateFrame {
  active = false;
  ids: readonly string[] = [];
  tileSize = 0;
  dt = 0;
  events: GameEvent[] = [];
  context!: ReturnType<typeof runContext>;
  light!: ReturnType<typeof syncRunLight>;
  adventure = false;
  pack = 0;
  target: Point;
  private enemy!: EnemyState;
  private peak = false;
  private hasBand = false;
  private shadowFlank = false;
  private readonly band = torchBand(0);
  private readonly steering = new SteeringScratch();
  private readonly desired = { x: 0, y: 0 };
  private readonly ai = new EnemyHooks(this);

  constructor(
    readonly state: RunState,
    readonly sys: Systems,
  ) {
    this.target = state.hero;
  }

  private readonly direct = (enemy: EnemyState, dx: number, dy: number) =>
    moveEnemyBy(this.state, this.sys, enemy, dx, dy);

  move(enemy: EnemyState, dx: number, dy: number, route: Route = "direct") {
    if (route === "flank") {
      const desired = this.desired;
      desired.x = dx;
      desired.y = dy;
      const step = tacticalPursuit(
        enemy,
        desired,
        this.dt,
        this.state,
        this.sys,
        this.context,
        this.shadowFlank,
        this.pack,
        this.peak,
        this.steering,
      );
      moveEnemyBy(this.state, this.sys, enemy, step.x, step.y);
    } else if (route === "pursue") {
      const step = chaseDisplacement(this.state, this.sys, enemy, dx, dy);
      moveEnemyBy(this.state, this.sys, enemy, step.x, step.y);
    } else moveEnemyBy(this.state, this.sys, enemy, dx, dy);
  }

  clearShot() {
    const { state, sys, enemy, target } = this;
    return clearPath(state, sys, enemy.x, enemy.y, target.x, target.y);
  }

  private readonly edge = (enemy: EnemyState, speed: number) =>
    positionAtTorchEdge(
      enemy,
      speed,
      this.dt,
      this.state,
      this.sys,
      this.context,
      this.band,
      this.clearShot(),
      this.direct,
      this.steering,
    );

  readonly hit = (damage: number) => {
    const { state, sys, enemy, target, events } = this;
    return strike(
      state,
      sys,
      target,
      damage,
      events,
      enemy.id,
      enemy,
      enemy.enemyId,
    );
  };

  readonly hitProjectile = (p: Projectile, target: Point) => {
    const { state, sys, events } = this;
    strike(
      state,
      sys,
      target,
      p.damage,
      events,
      p.sourceId ?? "projectile",
      (p.bossStrike && state.enemiesById[p.sourceId ?? ""]) || {
        x: p.x - p.vx,
        y: p.y - p.vy,
      },
      "projectile",
      p,
    );
  };

  readonly legacy = {
    pursue: (enemy: EnemyState, dx: number, dy: number) =>
      this.move(enemy, dx, dy, this.ai.pursuit),
    positionRanged: undefined as BossContext["positionRanged"],
  };

  updateSpecial(
    special: AdventureSpecialBehavior | undefined,
    enemy: EnemyState,
    config: EnemyDef,
  ) {
    const { state, sys, dt, events } = this;
    return special?.onUpdate?.(enemy, {
      state,
      sys,
      config,
      dt,
      events,
      distance: Math.hypot(state.hero.x - enemy.x, state.hero.y - enemy.y),
    });
  }

  select(enemy: EnemyState, target: Point, flank: boolean) {
    this.enemy = enemy;
    this.target = target;
    this.shadowFlank = flank;
  }

  hooksFor(
    config: EnemyDef,
    distance: number,
    route: Route,
    pursuit: Route,
    ranged: boolean,
  ) {
    const hooks = this.ai;
    hooks.config = config;
    hooks.distance = distance;
    hooks.route = route;
    hooks.pursuit = pursuit;
    hooks.positionRanged = ranged && this.hasBand ? this.edge : undefined;
    this.legacy.positionRanged = hooks.positionRanged;
    return hooks;
  }

  prepare(dt: number, events: GameEvent[]) {
    const { state, sys } = this;
    this.dt = dt;
    this.events = events;
    this.tileSize = sys.data.tileSize;
    this.context = runContext(state, sys);
    this.light = syncRunLight(state, sys);
    this.adventure = !isEternalRun(state);
    this.peak = this.adventure && state.tension?.phase === "peak";
    const radius = this.adventure ? heldTorchRadius(state, sys) : 0;
    this.hasBand = radius > 0;
    if (this.hasBand) torchBand(radius, this.band);
    this.target = state.hero;
    this.ids = enemyIds(state);
    this.pack = snapshotEnemyCrowd(
      state,
      sys,
      this.context,
      this.adventure,
      this.tileSize,
      this.ids,
    );
    this.ai.windupMultiplier = difficultyModifiers(state).enemyWindupMultiplier;
    this.ai.tileSize = this.tileSize;
  }

  get moveDirect() {
    return this.direct;
  }
  get hasTorchBand() {
    return this.hasBand;
  }
}

const contexts = new WeakMap<RunState, EnemyUpdateFrame>();

/** A nested update receives its own frame, including target and hook state. */
export function acquireEnemyFrame(state: RunState, sys: Systems) {
  const cached = contexts.get(state);
  if (cached?.active) return new EnemyUpdateFrame(state, sys);
  if (cached?.sys === sys) return cached;
  const frame = new EnemyUpdateFrame(state, sys);
  contexts.set(state, frame);
  return frame;
}
