import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { loadRun, saveRun } from "@/core/save";
import type { GameEvent } from "@/core/types";
import { JuiceBus } from "@/game/feedback/juiceBus";
import {
  BOSS_TIMING,
  advanceBossFsm,
  bossWindupCue,
  createBossFsm,
  updateBossTier,
} from "@/systems/combat/bossFsm";
import { bossPattern } from "@/systems/combat/bossMoves";
import { stepCombat } from "@/systems/combat/combat";
import { bossEnemyWindup } from "@/systems/combat/enemyAi";
import {
  RIPOSTE_CONFIG,
  getRiposteState,
  tickRiposte,
  tryArmRiposteOnDash,
  tryArmRiposteOnMitigate,
} from "@/systems/combat/riposte";
import {
  consumeDashStart,
  getDashCooldownState,
  moveHero,
  resetDashCooldown,
} from "@/systems/movement";
import { damageHero } from "@/systems/survival";
import {
  addTestEnemy,
  createMemoryStorage,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

const { activeDefenseSec, postureBrokenSec } = RIPOSTE_CONFIG;
const epsilon = 1e-8;
const stepSec = 0.016;

function defense(remaining: number) {
  const sys = getTestSystems();
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    hero: { hp: 6, hunger: 80 },
  });
  const e = addTestEnemy(state, sys, "snow_weasel", {
    x: state.hero.x + 24,
    y: state.hero.y,
    phase: "windup",
    phaseSec: remaining,
    targetId: "player",
    dirX: -1,
    dirY: 0,
  });
  const events: GameEvent[] = [];
  const dash = () =>
    moveHero(state, sys, { moveX: -1, moveY: 0, dashPressed: true }, stepSec);
  const begin = () => {
    dash();
    stepCombat(state, sys, { attackPressed: false }, stepSec, events);
  };
  return { state, sys, e, events, dash, begin };
}

test("an early active attempt expires into exactly 0.45s of locked posture and 1.3x damage", () => {
  const { state, sys, events, dash, begin, e } = defense(0.7);
  begin();
  assert.equal(getRiposteState(state).attemptSec, activeDefenseSec);
  assert.equal(getRiposteState(state).armed, false);
  tickRiposte(state, activeDefenseSec - 0.01, sys, events);
  assert.equal(getRiposteState(state).postureBroken, false);
  tickRiposte(state, 0.01, sys, events);
  assert.equal(getRiposteState(state).postureBroken, true);
  assert.ok(Math.abs(getRiposteState(state).postureBrokenSec - 0.45) < epsilon);
  assert.equal(
    events.filter((event) => event.type === EVT.postureBroken).length,
    1,
  );

  resetDashCooldown(state);
  const hunger = state.hero.hunger;
  dash();
  assert.equal(consumeDashStart(state), false);
  assert.equal(state.hero.hunger, hunger);
  assert.equal(
    tryArmRiposteOnMitigate(state, "buckler_block", events, e, sys),
    false,
  );
  assert.equal(damageHero(state, sys, 2, events, "snow_weasel", e), true);
  assert.ok(Math.abs(state.hero.hp - 3.4) < epsilon);
  assert.equal(
    events.findLast((event) => event.type === EVT.hit)?.payload.amount,
    2.6,
  );

  const storage = createMemoryStorage();
  assert.ok(saveRun(storage, state, sys).ok);
  const loaded = loadRun(storage, sys);
  assert.ok(loaded.snapshot, loaded.notice ?? undefined);
  assert.equal(loaded.snapshot.hero.hp, state.hero.hp);
  assert.equal(getRiposteState(loaded.snapshot).postureBroken, false);

  tickRiposte(state, postureBrokenSec - 0.005, sys, events);
  assert.equal(getRiposteState(state).postureBroken, true);
  tickRiposte(state, 0.005, sys, events);
  assert.equal(getRiposteState(state).postureBroken, false);
  dash();
  assert.equal(consumeDashStart(state), true);
});

test("a committed telegraph refunds active cooldowns and a claimed tell cannot reward a second attempt", () => {
  const { sys, state, e, events, begin } = defense(0.16);
  assert.ok(tryArmRiposteOnMitigate(state, "buckler_block", events));
  state.hero.attackCooldownSec = 0.4;
  const origin = { x: state.hero.x, y: state.hero.y };
  begin();
  assert.equal(getRiposteState(state).triggerKind, "telegraph_dash");
  assert.equal(getRiposteState(state).attemptSec, 0);
  assert.equal(getRiposteState(state).icdSec, 0);
  assert.equal(getDashCooldownState(state, sys).remainingSec, 0);
  assert.equal(state.hero.attackCooldownSec, 0);
  assert.equal(tryArmRiposteOnDash(state, sys, events, origin), false);
  e.phase = "attack";
  assert.equal(
    tryArmRiposteOnMitigate(
      state,
      "dash_iframe",
      events,
      { ...e, enemyId: e.id },
      sys,
    ),
    false,
  );
  tickRiposte(state, activeDefenseSec, sys, events);
  assert.equal(getRiposteState(state).postureBroken, true);
  assert.equal(
    events.filter((event) => event.type === EVT.COMBAT_RIPOSTE_ARMED).length,
    2,
  );
});

test("actually defending during a pending attempt cancels the penalty and immediately resets cooldown", () => {
  const { sys, state, e, events, begin } = defense(0.5);
  begin();
  assert.ok(getDashCooldownState(state, sys).remainingSec > 0);
  assert.equal(
    damageHero(state, sys, 1, events, "snow_weasel", { ...e, enemyId: e.id }),
    false,
  );
  assert.equal(getRiposteState(state).attemptSec, 0);
  assert.equal(getRiposteState(state).icdSec, 0);
  assert.equal(getDashCooldownState(state, sys).remainingSec, 0);
  tickRiposte(state, activeDefenseSec + postureBrokenSec, sys, events);
  assert.equal(getRiposteState(state).postureBroken, false);
  assert.equal(
    events.some((event) => event.type === EVT.postureBroken),
    false,
  );
});

test("normal traversal dashes never start an active attempt", () => {
  const { state, sys, events, begin, e } = defense(0.6);
  delete state.enemiesById[e.id];
  begin();
  tickRiposte(state, activeDefenseSec, sys, events);
  assert.equal(getRiposteState(state).postureBroken, false);
  assert.ok(getDashCooldownState(state, sys).remainingSec > 0);
});

function delayedBeat() {
  const sys = getTestSystems();
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    hero: { hunger: 80 },
  });
  const e = addTestEnemy(state, sys, "beacon_keeper", {
    x: state.hero.x + 16,
    y: state.hero.y,
    phase: "windup",
    phaseSec: 0,
    targetId: "player",
    dirX: -1,
    dirY: 0,
  });
  const def = sys.data.enemies.get(e.enemyId)!;
  const pattern = bossPattern(def, 0).moves;
  const fsm = createBossFsm();
  e.bossFsm = fsm;
  assert.equal(advanceBossFsm(fsm, fsm.remainingSec, true, pattern), "tell");
  assert.equal(bossWindupCue(fsm, pattern[0])?.delayed, false);
  assert.equal(advanceBossFsm(fsm, fsm.remainingSec, true, pattern), "strike");
  assert.equal(advanceBossFsm(fsm, fsm.remainingSec, true, pattern), "tell");
  const beat = pattern[1];
  const update = (dt: number) => advanceBossFsm(fsm, dt, true, pattern);
  const timing = () => bossEnemyWindup(e, def)?.cue;
  return { state, sys, e, fsm, pattern, beat, update, timing };
}

test("the delayed slash freezes at 70% for exactly 250ms and opens only at release", () => {
  const { state, sys, e, beat, fsm, update, timing } = delayedBeat();
  assert.equal(fsm.durationSec, beat.windupSec + BOSS_TIMING.delaySec);
  const holdAt = beat.windupSec * 0.7;
  update(holdAt - 0.001);
  assert.equal(timing()?.holding, false);
  assert.equal(timing()?.parry, null);
  update(0.001);
  assert.equal(timing()?.holding, true);
  assert.equal(timing()?.progress, 0.7);
  // Crossing half HP cannot shorten a previously announced hold.
  updateBossTier(fsm, 0.49);
  update(0.249);
  assert.equal(timing()?.holding, true);
  assert.equal(timing()?.parry, null);
  assert.equal(tryArmRiposteOnDash(state, sys, []), false);
  const saved = createMemoryStorage();
  assert.ok(saveRun(saved, state, sys).ok);
  const loaded = loadRun(saved, sys);
  assert.ok(loaded.snapshot, loaded.notice ?? undefined);
  assert.equal(
    bossWindupCue(loaded.snapshot.enemiesById[e.id].bossFsm!, beat)?.holding,
    true,
  );
  update(0.001);
  assert.equal(timing()?.holding, false);
  assert.equal(timing()?.parry, "open");
  assert.ok(tryArmRiposteOnDash(state, sys, []));
  update(fsm.remainingSec - 0.11);
  assert.equal(timing()?.parry, "perfect");
  assert.equal(update(0.11), "strike");

  const tierTwo = createBossFsm();
  updateBossTier(tierTwo, 0.49);
  const beats = bossPattern(sys.data.enemies.get(e.enemyId)!, 0).moves;
  for (let i = 0; i < 3; i++)
    advanceBossFsm(tierTwo, tierTwo.remainingSec, true, beats);
  advanceBossFsm(tierTwo, beat.windupSec * 0.72 * 0.7 + 0.249, true, beats);
  assert.ok(tierTwo.remainingSec < BOSS_TIMING.parrySec);
  assert.equal(bossWindupCue(tierTwo, beat)?.holding, true);
  assert.equal(bossWindupCue(tierTwo, beat)?.parry, null);
  advanceBossFsm(tierTwo, 0.001, true, beats);
  assert.equal(bossWindupCue(tierTwo, beat)?.parry, "open");
});

test("an ordinary tell already in a legacy save is not reinterpreted as a delayed slash", () => {
  const { fsm, beat } = delayedBeat();
  fsm.durationSec = beat.windupSec;
  fsm.remainingSec = 0.2;
  assert.equal(bossWindupCue(fsm, beat)?.delayed, false);
  assert.equal(bossWindupCue(fsm, beat)?.parry, "open");
});

test("posture feedback plays one low cue and a small hurt effect", () => {
  const audio: string[] = [];
  const visuals: string[] = [];
  const bus = new JuiceBus(
    undefined,
    (event) => {
      visuals.push(String(event.payload.kind));
    },
    (name) => {
      audio.push(name);
    },
  );
  bus.playEventSound("postureBreak", {
    type: EVT.postureBroken,
    x: 8,
    y: 12,
    payload: {},
  });
  assert.deepEqual(audio, ["postureBreak"]);
  assert.deepEqual(visuals, ["hurt"]);
});
