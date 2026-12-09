import type { EnemyState } from "@/core/types";

const defaults: EnemyState = {
  id: "",
  enemyId: "",
  spawnId: "",
  homeX: 0,
  x: 0,
  homeY: 0,
  y: 0,
  hp: 0,
  phase: "idle",
  phaseSec: 0,
  cooldownSec: 0,
  dirX: 0,
  dirY: 1,
  moveIndex: 0,
  hitDone: false,
  persistent: false,
  nightRound: null,
  steering: undefined,
  targetId: undefined,
  threatId: undefined,
  threatUntil: undefined,
  nextSense: undefined,
  retreating: undefined,
  taskLocked: undefined,
  playerInteracted: undefined,
  boss: undefined,
  category: undefined,
  aimX: undefined,
  aimY: undefined,
  wardenPhase: undefined,
  bossFsm: undefined,
  hurtTimer: undefined,
  knockbackTimer: undefined,
  knockbackVx: undefined,
  knockbackVy: undefined,
  blindUntil: undefined,
  thermal: undefined,
};

const owned = new WeakSet<EnemyState>();
function create(): EnemyState {
  const enemy = { ...defaults };
  owned.add(enemy);
  return enemy;
}

const slots = Array.from({ length: 96 }, create);
const capacity = 128;

/** Restored and special-case enemies retain their own lifecycle. */
export const enemyPool = {
  take(): EnemyState {
    const slot = slots.pop();
    return slot ? Object.assign(slot, defaults) : create();
  },
  release(enemy: EnemyState): void {
    if (slots.length < capacity && owned.has(enemy)) slots.push(enemy);
  },
};
