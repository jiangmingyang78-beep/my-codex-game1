import assert from "node:assert/strict";
import test from "node:test";
import { isAudioMuted, setAudioMuted } from "@/audio/audioRuntime";
import { EVT, makeEvent } from "@/core/events";
import { step } from "@/core/run";
import { CombatTempo } from "@/game/feedback/CombatTempo";
import { presentCombatFeedback } from "@/game/feedback/combatFeedback";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { presentEvents } from "@/game/session/eventFeedback";
import { addTestEnemy, createTestRun, getTestSystems, makeStepInput } from "./fixtures/testFactories";

test("only scene time drains freeze and cooldown; shorter forced stops reset cooldown", () => {
  const clock = new CombatTempo();
  clock.triggerHitstop(125, true);
  clock.advance(-10);
  clock.triggerHitstop(60, true);
  clock.advance(124);
  assert.equal(clock.consumeStepDt(100), 0);
  assert.equal(clock.consumeStepDt(100), 0);
  clock.advance(1);
  clock.triggerHitstop(55);
  assert.equal(clock.consumeStepDt(16), 16);
  clock.advance(55);
  clock.triggerHitstop(32);
  assert.equal(clock.consumeStepDt(16), 0);
  clock.advance(33);
  assert.equal(clock.consumeStepDt(16), 16);
});

test("strike and buckler lookahead suppress duplicate impact and Block, not damage text", () => {
  const log: unknown[] = [];
  presentCombatFeedback([
    makeEvent(EVT.hit, 5, 6, { damage: 8 }),
    makeEvent(EVT.blocked),
    makeEvent(EVT.COMBAT_RIPOSTE_STRIKE),
    makeEvent(EVT.COMBAT_RIPOSTE_ARMED, null, null, { trigger: "buckler_block" }),
  ], {
    triggerHitstop: (ms, force) => log.push([ms, force]),
    shake: spec => log.push(spec),
    flash: ms => log.push(ms),
    spawnFloatingNumber: (...args) => log.push(args),
  }, 10, 20);
  assert.deepEqual(log, [[5, -2, "8", "crit"], [45, true], 110, [10, 6, "Block", "crit"]]);
});

test("identical seeded attacks, damage, clocks and random streams across output settings", t => {
  const muted = isAudioMuted();
  t.after(() => setAudioMuted(muted));
  function replay(mode: "record" | "mute" | "no-device" | "no-particles") {
    setAudioMuted(mode === "mute");
    const state = createTestRun({ hero: { facingX: 1, facingY: 0 } });
    const sys = getTestSystems();
    const enemy = addTestEnemy(state, sys, "ash_wolf", {
      x: state.hero.x + 20, y: state.hero.y, hp: 100,
    });
    const clock = new CombatTempo();
    const log: number[] = [];
    const particles: string[] = [];
    const audio: string[] = [];
    const bus = new JuiceBus(
      { triggerImpact: ms => clock.triggerHitstop(ms, true) },
      mode === "no-particles" ? undefined : e => particles.push(e.type),
      mode === "record" ? name => audio.push(name) : undefined,
    );
    const out = {
      triggerHitstop: clock.triggerHitstop.bind(clock),
      flash() {}, shake() {}, spawnFloatingNumber() {},
    };
    for (let frame = 0; frame < 60; frame++) {
      clock.advance(16);
      const ms = clock.consumeStepDt(16);
      log.push(ms);
      if (!ms) continue;
      const events = step(state, { sec: ms / 1000, input: makeStepInput({ attackPressed: true }) }, sys);
      if (!frame) events.push(makeEvent(EVT.bossStaggered, 1, 2));
      presentEvents(events, sys, bus);
      presentCombatFeedback(events, out, state.hero.x, state.hero.y);
    }
    if (mode === "record") assert.ok(audio.includes("guard_break"));
    assert.equal(particles.length, mode === "no-particles" ? 0 : 1);
    assert.ok(enemy.hp < 100);
    assert.deepEqual(log.slice(0, 9), [16, 0, 0, 0, 0, 0, 0, 0, 16]);
    return { log, hp: enemy.hp, hero: state.hero, time: state.elapsedSec, rng: state.rngStreams };
  }
  const baseline = replay("record");
  for (const mode of ["mute", "no-device", "no-particles"] as const)
    assert.deepEqual(replay(mode), baseline);
});
