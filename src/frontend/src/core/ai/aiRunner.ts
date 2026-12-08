import type { EnemyAttack } from "../dataTypes";
import { EVT } from "../events";
import type {
  CompiledEnemyAi,
  CompiledPlan,
  Point,
  SeedActor,
  SeedContext,
  SeedName,
} from "./aiTypes";

function execute(
  plan: CompiledPlan,
  actor: SeedActor,
  dt: number,
  target: Point,
  ctx: SeedContext,
  attack: EnemyAttack,
  damage: number | undefined,
  speed: number,
  seed: SeedName,
): void {
  const phase = actor.phase;
  if (phase !== "chase" && phase !== "windup" && phase !== "attack") return;
  const rules = plan[phase];
  for (let i = 0; i < rules.length; i++) {
    const { conditions, actions, proceed } = rules[i];
    let matches = true;
    for (let j = 0; j < conditions.length; j++) {
      if (!conditions[j](actor, dt, target, ctx, attack, damage, speed, seed)) {
        matches = false;
        break;
      }
    }
    if (!matches) continue;
    for (let j = 0; j < actions.length; j++)
      if (
        actions[j](actor, dt, target, ctx, attack, damage, speed, seed) === true
      )
        return;
    if (!proceed || actor.phase !== phase) return;
  }
}

/** Compiled plans reuse the persisted phase, aim and hit latch. */
export function runEnemyAi(
  compiled: CompiledEnemyAi,
  actor: SeedActor,
  dt: number,
  target: Point,
  ctx: SeedContext,
): void {
  const { config } = ctx;
  if (compiled.plan) {
    execute(
      compiled.plan,
      actor,
      dt,
      target,
      ctx,
      config.attack,
      undefined,
      config.moveSpeedPxPerSec,
      config.seedType as SeedName,
    );
    return;
  }
  const stages = config.phases!;
  let index = 0;
  for (let i = 1; i < stages.length; i++)
    if (actor.hp / config.maxHp <= stages[i].hpThreshold) index = i;
  if (actor.wardenPhase !== index) {
    actor.wardenPhase = index;
    actor.phase = "chase";
    actor.phaseSec = 0;
    actor.hitDone = false;
    actor.aimX = actor.aimY = undefined;
    ctx.emitEvent(EVT.enemyPhaseChanged, actor.x, actor.y, {
      id: actor.id,
      enemyId: actor.enemyId,
      phaseIndex: index,
    });
  }
  const stage = stages[index];
  const { plan, attack } = compiled.phases![index];
  execute(
    plan,
    actor,
    dt,
    target,
    ctx,
    attack,
    stage.overrides?.attackDamage ?? config.attackDamage,
    stage.overrides?.moveSpeedPxPerSec ?? config.moveSpeedPxPerSec,
    stage.seedType,
  );
}
