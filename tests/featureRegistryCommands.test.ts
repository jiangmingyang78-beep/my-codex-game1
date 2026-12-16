import assert from "node:assert/strict";
import test from "node:test";
import { applyCommand } from "@/core/commands";
import {
  FeatureRegistry,
  type SimFeatureManifest,
  simFeatures,
} from "@/core/features/featureRegistry";
import type { Command, GameEvent } from "@/core/types";
import { inkFeature } from "@/features/ink/manifest";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const gesture: Command = {
  type: "INK_GESTURE_CAST",
  gestureType: "circle",
  center: { x: 0, y: 0 },
};

function manifest(
  id: string,
  commands: SimFeatureManifest["commands"],
): SimFeatureManifest {
  return {
    id,
    commands,
    initState: () => {},
    tick: () => {},
    serializeSlice: () => undefined,
    deserializeSlice: () => {},
  };
}

test("feature commands dispatch through the registry", () => {
  const registry = new FeatureRegistry();
  const seen: Command[] = [];
  registry.register(
    manifest("probe", {
      INK_GESTURE_CAST: (_state, _sys, command) => {
        seen.push(command);
        return true;
      },
    }),
  );
  const run = createTestRun();
  const result = registry.applyCommand(run, getTestSystems(), gesture, []);
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(seen, [gesture]);
});

test("legacy gesture calls and new dispatch share one handler even on rejection", () => {
  const registry = new FeatureRegistry();
  const calls: string[] = [];
  const run = createTestRun();
  const sys = getTestSystems();
  registry.register({
    ...manifest("legacy", undefined),
    castGesture: () => {
      calls.push("legacy");
      return true;
    },
  });
  assert.deepEqual(registry.applyCommand(run, sys, gesture, []), { ok: true });
  registry.register(manifest("owner", {
    INK_GESTURE_CAST: () => {
      calls.push("owner");
      return false;
    },
  }));
  assert.equal(registry.castGesture(run, sys, gesture, []), false);
  assert.deepEqual(calls, ["legacy", "owner"]);
});

test("a duplicate feature command type is rejected at registration", () => {
  const registry = new FeatureRegistry();
  registry.register(manifest("a", { INK_GESTURE_CAST: () => true }));
  assert.throws(
    () => registry.register(manifest("b", { INK_GESTURE_CAST: () => false })),
    /Duplicate feature command INK_GESTURE_CAST/,
  );
  assert.equal(registry.has("b"), false);
});

test("command types no feature owns are left to core", () => {
  const registry = new FeatureRegistry();
  registry.register(manifest("empty", undefined));
  const run = createTestRun();
  const sys = getTestSystems();
  assert.equal(registry.applyCommand(run, sys, gesture, []), undefined);
  const read: Command = { type: "read", id: "missing-recipe" };
  assert.equal(registry.applyCommand(run, sys, read, []), undefined);
});

test("ink owns INK_GESTURE_CAST and core applyCommand routes it there", () => {
  const run = createTestRun();
  const sys = getTestSystems();
  assert.equal(typeof inkFeature.commands?.INK_GESTURE_CAST, "function");
  const events: GameEvent[] = [];
  const direct = simFeatures.applyCommand(run, sys, gesture, events);
  assert.ok(direct, "the default registry owns the ink gesture command");
  const invalid = { type: "INK_GESTURE_CAST", gestureType: "circle" };
  assert.deepEqual(
    applyCommand(run, sys, invalid as unknown as Command, events),
    { ok: false },
  );
});
