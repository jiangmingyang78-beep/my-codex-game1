import { ADVENTURE_SPECIAL_IDS } from "@/core/combatConstants";
import type { EnemyDef } from "@/core/dataTypes";
import { publishEnemy } from "@/core/enemyRoster";
import { EVT, makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { fixtureRadius } from "@/systems/campCircle";

interface SpecialHitContext {
  state: RunState;
  sys: Systems;
  config: EnemyDef;
  events: GameEvent[];
  attackDirX: number;
  attackDirY: number;
}

interface SpecialHitDecision {
  blocked?: boolean;
  damage?: number;
  blockReason?: string;
}

interface SpecialUpdateContext {
  state: RunState;
  sys: Systems;
  config: EnemyDef;
  dt: number;
  distance: number;
  events: GameEvent[];
}

export interface AdventureSpecialBehavior {
  readonly id: string;
  isUnlocked?(enemy: EnemyState, state: RunState, sys: Systems): boolean;
  onBeforeHit?(
    enemy: EnemyState,
    incomingDamage: number,
    ctx: SpecialHitContext,
  ): SpecialHitDecision | undefined;
  onUpdate?(enemy: EnemyState, ctx: SpecialUpdateContext): boolean | undefined;
  onKilled?(
    enemy: EnemyState,
    state: RunState,
    sys: Systems,
    events: GameEvent[],
  ): void;
}

const registry = new Map<string, AdventureSpecialBehavior>();

type RegisteredSpecial = AdventureSpecialBehavior & {
  id: (typeof ADVENTURE_SPECIAL_IDS)[number];
};

function registerAdventureSpecial(b: RegisteredSpecial): void {
  registry.set(b.id, b);
}

export function getAdventureSpecial(
  enemyId: string,
  specialKey?: string,
): AdventureSpecialBehavior | undefined {
  return (
    (specialKey ? registry.get(specialKey) : undefined) ?? registry.get(enemyId)
  );
}

/** @public Registry listing retained for existing special-enemy consumers. */
export function listAdventureSpecialIds(): string[] {
  return [...ADVENTURE_SPECIAL_IDS];
}

registerAdventureSpecial({
  id: "front_shield",
  onBeforeHit(enemy, incomingDamage, ctx) {
    const shieldUp = enemy.phase === "idle" || enemy.phase === "chase";
    if (!shieldUp) return { damage: incomingDamage };
    const dot = enemy.dirX * ctx.attackDirX + enemy.dirY * ctx.attackDirY;
    if (dot < -0.5) {
      const msg =
        "Frost Shield blocked the frontal attack. Flank it or strike after it lunges!";
      ctx.events.push(
        makeEvent(EVT.blocked, enemy.x, enemy.y, {
          enemyId: enemy.enemyId,
          targetId: enemy.id,
          dx: enemy.dirX,
          dy: enemy.dirY,
          reason: "front_shield",
          message: msg,
        }),
      );
      return { blocked: true, damage: 0, blockReason: msg };
    }
    return { damage: incomingDamage };
  },
});

registerAdventureSpecial({
  id: "pack_howl",
  onUpdate(enemy, { state, sys, events }) {
    const flagKey = `howl:${enemy.id}`;
    const def = sys.data.enemies.get(enemy.enemyId);
    if (!def || state.changesByObjectId[flagKey]?.opened) return;
    if (enemy.hp / def.maxHp > 0.6) return;
    state.changesByObjectId[flagKey] = { opened: true };
    const ratDef = sys.data.enemies.get("frost_rat");
    if (!ratDef) return;
    for (const offset of [-18, 18]) {
      const id = `pack_rat_${state.idCounter++}`;
      publishEnemy(state, id, {
        id,
        enemyId: "frost_rat",
        spawnId: enemy.spawnId,
        homeX: enemy.x + offset,
        homeY: enemy.y,
        x: enemy.x + offset,
        y: enemy.y,
        hp: ratDef.maxHp,
        phase: "chase",
        phaseSec: 0,
        cooldownSec: 0,
        dirX: 1,
        dirY: 0,
        moveIndex: 0,
        hitDone: false,
        nightRound: 0,
      });
    }
    events.push(
      makeEvent(EVT.notice, enemy.x, enemy.y, {
        message:
          "The Scarred Alpha howled, and Frost Rats burst from the snow!",
      }),
    );
  },
});

registerAdventureSpecial({
  id: "immobile_turret",
  onUpdate(enemy) {
    enemy.knockbackTimer = 0;
    enemy.knockbackVx = 0;
    enemy.knockbackVy = 0;
    enemy.x = enemy.homeX;
    enemy.y = enemy.homeY;
  },
});

registerAdventureSpecial({
  id: "light_phase",
  onBeforeHit(enemy, incomingDamage, { state, sys, events }) {
    const lampRadius = fixtureRadius("mirror_lamp", sys);
    const illuminated = sys.world.objectList.some(
      (o) =>
        o.kind === "mirror_lamp" &&
        state.changesByObjectId[o.id]?.lit &&
        Math.hypot(o.x - enemy.x, o.y - enemy.y) <= lampRadius,
    );
    if (!illuminated) {
      const msg =
        "The Mirror Wisp is immune in shadow. Light a brass mirror lamp and lure it into the light!";
      events.push(
        makeEvent(EVT.blocked, enemy.x, enemy.y, {
          enemyId: enemy.enemyId,
          targetId: enemy.id,
          dx: enemy.dirX,
          dy: enemy.dirY,
          reason: "light_phase",
          message: msg,
        }),
      );
      return { blocked: true, damage: 0, blockReason: msg };
    }
    return { damage: incomingDamage };
  },
});

const coalDrainBehavior: RegisteredSpecial = {
  id: "coal_drain",
  onUpdate(_enemy, { state, dt, distance }) {
    if (distance <= 24 && !state.hero.inFire) {
      state.hero.light = Math.max(0, state.hero.light - 6 * dt);
    }
  },
};
registerAdventureSpecial(coalDrainBehavior);
registerAdventureSpecial({ ...coalDrainBehavior, id: "coal_shade" });
