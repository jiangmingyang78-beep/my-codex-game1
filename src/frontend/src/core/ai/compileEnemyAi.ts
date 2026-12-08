import type { EnemyAttack, EnemyDef, GameData } from "../dataTypes";
import { mergeBlueprint } from "../schema/blueprintResolver";
import { invalid } from "../schemaChecks";
import { type AiBlueprint, type AiBlueprints, aiBlueprint } from "./aiSchema";
import type {
  CompiledEnemyAi,
  CompiledPlan,
  CompiledRule,
  SeedName,
} from "./aiTypes";
import { makeAction, makeCondition, validateNode } from "./atomicAiNodes";

function compilePlan(
  base: AiBlueprint,
  patch: Record<string, unknown> | undefined,
  attack: EnemyAttack,
  path: string,
): CompiledPlan {
  const blueprint = patch ? mergeBlueprint(base, patch, path) : base;
  aiBlueprint(blueprint, path);
  const compilePhase = (phase: keyof CompiledPlan): readonly CompiledRule[] => {
    const branches = (blueprint as AiBlueprint)[phase];
    if (!branches) return [];
    const rows = Object.entries(branches);
    if (!rows.length)
      invalid(`${path}.${phase}`, "expected at least one AI rule");
    return rows
      .sort(([, a], [, b]) => (b.priority ?? 0) - (a.priority ?? 0))
      .map(([key, rule]) => {
        const field = `${path}.${phase}.${key}`;
        const conditions = (rule.when ?? []).map((node, i) => {
          validateNode(node, attack, `${field}.when[${i}]`);
          return makeCondition(node);
        });
        const steps = Object.entries(rule.actions);
        if (!steps.length)
          invalid(`${field}.actions`, "expected at least one AI action");
        const actions = steps.map(([id, node]) => {
          validateNode(node, attack, `${field}.actions.${id}`);
          return makeAction(node, attack);
        });
        return { conditions, actions, proceed: rule.continue === true };
      });
  };
  return {
    chase: compilePhase("chase"),
    windup: compilePhase("windup"),
    attack: compilePhase("attack"),
  };
}

const compiledByTable = new WeakMap<
  GameData["enemies"],
  ReadonlyMap<string, CompiledEnemyAi>
>();

export function compileEnemyAi(
  enemies: GameData["enemies"],
  blueprints: AiBlueprints,
): ReadonlyMap<string, CompiledEnemyAi> {
  const result = new Map<string, CompiledEnemyAi>();
  let index = 0;
  for (const enemy of enemies.values()) {
    const path = `enemies.json.enemies[${index++}]`;
    const compile = (
      seed: SeedName,
      attack: EnemyAttack,
      stagePatch?: Record<string, unknown>,
      stagePath = `${path}.ai`,
    ) => {
      const base = blueprints[seed];
      const extended = enemy.ai
        ? (mergeBlueprint(base, enemy.ai, `${path}.ai`) as AiBlueprint)
        : base;
      return compilePlan(
        extended,
        stagePatch,
        attack,
        stagePatch
          ? stagePath
          : enemy.ai
            ? `${path}.ai`
            : `enemyAiBlueprints.json.${seed}`,
      );
    };
    if (enemy.seedType === "warden_phase") {
      result.set(enemy.id, {
        phases: enemy.phases!.map((phase, j) => {
          const attack = { ...enemy.attack, ...phase.overrides?.attack };
          return {
            attack,
            plan: compile(
              phase.seedType,
              attack,
              phase.overrides?.ai,
              `${path}.phases[${j}].overrides.ai`,
            ),
          };
        }),
      });
    } else if (enemy.seedType)
      result.set(enemy.id, {
        plan: compile(enemy.seedType, enemy.attack),
      });
    else if (enemy.ai || enemy.aiDriver)
      invalid(
        `${path}.${enemy.ai ? "ai" : "aiDriver"}`,
        "atomic AI requires a behavior seed",
      );
  }
  compiledByTable.set(enemies, result);
  return result;
}

/** A new validated table is already compiled. Cloned data used by tools can build its own cache. */
export function enemyAiPrograms(
  data: GameData,
): ReadonlyMap<string, CompiledEnemyAi> {
  return (
    compiledByTable.get(data.enemies) ??
    compileEnemyAi(data.enemies, data.enemyAiBlueprints)
  );
}
