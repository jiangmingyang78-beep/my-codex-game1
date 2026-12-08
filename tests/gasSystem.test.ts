import assert from "node:assert/strict";
import test from "node:test";
import { FeatureRegistry, simFeatures } from "@/core/features/featureRegistry";
import { GameplayCues, emitGameplayCue } from "@/core/gas/gameplayCues";
import { type EffectSpec, GameplayEffects } from "@/core/gas/gameplayEffects";
import { GameplayTags } from "@/core/gas/gameplayTags";
import { createRun, step } from "@/core/run";
import { getSystems } from "@/core/systems";
import type { GameEvent, RunState } from "@/core/types";
import { INK_CUE } from "@/features/ink/sim/inkCues";
import { getInkState } from "@/features/ink/sim/inkPolarity";

test("hierarchical tags share exact parent counts and match only whole segments", () => {
  const tags = new GameplayTags();
  tags.set("State.Ink", true);
  tags.set("State.Ink.Tier4", true);
  tags.set("State.Ink.PolarityInverted", true);
  tags.set("Env.Weather.Blizzard", true);
  tags.set("Resist.Cold", true);
  tags.set("Protection.CinnabarSeal", true);
  assert.ok(tags.has("State.Ink") && tags.has("Env.Weather") && tags.has("Resist"));
  assert.ok(tags.has("Protection.CinnabarSeal"));
  assert.equal(tags.has("State.In"), false);
  tags.set("State.Ink", false);
  tags.set("State.Ink.Tier4", false);
  assert.ok(tags.has("State.Ink"));
  tags.set("State.Ink.PolarityInverted", false);
  assert.equal(tags.has("State.Ink"), false);
  assert.ok(tags.has("Env"));
});

test("effect modifiers stack in order, refresh at cap and expire at the boundary", () => {
  const tags = new GameplayTags();
  const stack = new GameplayEffects();
  const add: EffectSpec = { id: "add", durationSec: 2, maxStacks: 2, modifiers: { hp: { op: "add", value: 2 } } };
  assert.ok(stack.apply(add, tags));
  stack.tick(1);
  assert.ok(stack.apply(add, tags));
  assert.ok(stack.apply(add, tags));
  assert.ok(stack.apply({ id: "scale", modifiers: { hp: { op: "multiply", value: 2 } } }, tags));
  assert.equal(stack.value("hp", 10, tags), 28);
  assert.ok(stack.apply({ id: "override", durationSec: 1, modifiers: { hp: { op: "override", value: 7 } } }, tags));
  assert.equal(stack.value("hp", 10, tags), 7);
  stack.tick(1);
  assert.equal(stack.value("hp", 10, tags), 28);
  stack.tick(1);
  assert.equal(stack.value("hp", 10, tags), 20);
  stack.remove("scale");
  assert.equal(stack.value("hp", 10, tags), 10);
});

test("required and immune tags gate both effect application and already-active modifiers", () => {
  const tags = new GameplayTags();
  const stack = new GameplayEffects();
  const seal = "Protection.CinnabarSeal";
  const hazards: EffectSpec[] = ["PaperSoulDrain", "FrostSpike"].map((id) => ({
    id: `Effect.Ink.${id}`,
    durationSec: 2,
    requires: ["State.Ink"],
    blockedBy: [seal],
    modifiers: { damage: { op: "add", value: 2 } },
  }));
  assert.equal(stack.apply(hazards[0], tags), false);
  tags.set("State.Ink.Tier4", true);
  assert.ok(stack.apply(hazards[0], tags));
  assert.equal(stack.value("damage", 0, tags), 2);
  tags.set(seal, true);
  assert.equal(stack.apply(hazards[1], tags), false);
  assert.equal(stack.value("damage", 0, tags), 0);
  tags.set(seal, false);
  assert.ok(stack.apply(hazards[1], tags));
  assert.equal(stack.value("damage", 0, tags), 4);
});

test("cues carry the legacy event envelope and subscriptions can be disposed", () => {
  const events: GameEvent[] = [];
  const bus = new GameplayCues();
  const seen: string[] = [];
  const leave = bus.on(INK_CUE.tier, (event) => seen.push(event.type));
  bus.on(INK_CUE.flip, (event) => seen.push(String(event.payload.inverted)));
  emitGameplayCue(events, [INK_CUE.tier, INK_CUE.flip], "ink.test", 0, 0, { inverted: true });
  bus.dispatch(events[0]);
  leave();
  bus.dispatch(events[0]);
  bus.clear();
  bus.dispatch(events[0]);
  assert.deepEqual(seen, ["ink.test", "true", "true"]);
});

test("an independent manifest registers data, dispatches, ticks and restores its slice", () => {
  const registry = new FeatureRegistry();
  const states = new WeakMap<RunState, number>();
  const sys = getSystems();
  const state = createRun({ systems: sys, seed: 4 });
  let published: unknown;
  const manifest = {
    id: "sample",
    actions: ["raise"],
    registerData: () => ({ "sample.json": { check: () => {}, publish: (v: unknown) => { published = v; } } }),
    initState: (run: RunState) => states.set(run, 2),
    handleCommand: (run: RunState) => states.set(run, states.get(run)! + 3),
    tick: (run: RunState) => states.set(run, states.get(run)! + 1),
    serializeSlice: (run: RunState) => states.get(run),
    deserializeSlice: (run: RunState, _sys: typeof sys, raw: unknown) => states.set(run, Number(raw)),
  };
  registry.register(manifest);
  assert.throws(() => registry.register(manifest), /Duplicate feature sample/);
  registry.init(state, sys);
  registry.publishData("sample.json", 42);
  assert.equal(published, 42);
  assert.equal(typeof registry.dataChecks()["sample.json"], "function");
  registry.command(state, sys, { id: "sample", action: "invalid" }, [], () => false);
  registry.command(state, sys, { id: "sample", action: "raise" }, [], () => false);
  registry.tick(state, sys, 1, [], () => false);
  assert.deepEqual(registry.serialize(state), { sample: 6 });
  registry.deserialize(state, sys, { sample: 9 });
  assert.deepEqual(registry.serialize(state), { sample: 9 });
});

test("the configured ink plugin projects tier and polarity cues through the ordinary step", () => {
  const sys = getSystems();
  const state = createRun({ systems: sys, seed: 17 });
  const output = step(state, { sec: 1 / 60, input: { featureAction: { id: "ink", action: "step_stage" } } }, sys);
  assert.ok(output.some((event) => event.cues?.includes(INK_CUE.tier)));
  assert.equal(getInkState(state).stage, 1);
  assert.equal(simFeatures.serialize(state).ink !== undefined, true);
  const ink = getInkState(state);
  ink.stage = 4;
  const rewrite = step(state, { sec: 1 / 60, input: { inkAction: "reshape_invert" } }, sys);
  const event = rewrite.find((value) => value.cues?.includes(INK_CUE.flip));
  assert.ok(event?.cues?.includes(INK_CUE.rewrite));
  assert.equal(ink.inverted, true);
});
