import assert from "node:assert/strict";
import { createGameBridge } from "@/game/bridge/gameBridge";
import { it } from "./fixtures/it";

function pageCommands(onStart = () => {}) {
  return {
    selectHero: () => {},
    newGame: onStart,
    newEternal: () => {},
    continueGame: () => {},
    toTitle: async () => true,
  };
}

it("Page commands work before a host mounts and retain one command object", async () => {
  const bridge = createGameBridge();
  const commands = bridge.commands;
  let starts = 0;
  assert.equal(await commands.save(), false);
  bridge.setPageCommands(pageCommands(() => starts++));
  commands.newGame();
  const dispose = bridge.mountGame(() => {});
  dispose();
  commands.newGame();
  assert.equal(starts, 2);
  assert.equal(bridge.commands, commands);
  assert.equal(await commands.toTitle(), true);
});

it("Overlapping scene bindings restore active owners in either release order", () => {
  const bridge = createGameBridge();
  const calls: string[] = [];
  const older = bridge.bindCommands({ attack: () => calls.push("older") });
  const newer = bridge.bindCommands({ attack: () => calls.push("newer") });
  bridge.commands.attack();
  newer();
  bridge.commands.attack();
  const newest = bridge.bindCommands({ attack: () => calls.push("newest") });
  older();
  bridge.commands.attack();
  newest();
  newest();
  bridge.commands.attack();
  assert.deepEqual(calls, ["newer", "older", "newest"]);
});

it("Replacing a host retires its commands and stale disposal cannot affect its successor", () => {
  const bridge = createGameBridge();
  const calls: string[] = [];
  const oldDispose = bridge.mountGame(() => calls.push("old cleanup"));
  const oldUnbind = bridge.bindCommands({ attack: () => calls.push("old attack") });
  const newDispose = bridge.mountGame(() => calls.push("new cleanup"));
  bridge.bindCommands({ attack: () => calls.push("new attack") });
  oldDispose();
  oldUnbind();
  bridge.commands.attack();
  newDispose();
  newDispose();
  bridge.commands.attack();
  assert.deepEqual(calls, ["old cleanup", "new attack", "new cleanup"]);
});

it("Run handoff is single-use and replacement cancels the old timeout", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const bridge = createGameBridge();
  const runs = bridge.createRunHandoff<string>();
  const timeouts: string[] = [];
  runs.stage("old", () => timeouts.push("old"), 10);
  runs.stage("new", () => timeouts.push("new"), 20);
  context.mock.timers.tick(10);
  assert.equal(runs.current, "new");
  assert.equal(runs.take(), "new");
  assert.equal(runs.take(), null);
  context.mock.timers.tick(30);
  assert.deepEqual(timeouts, []);
});

it("A timeout can stage a new run without the old timeout discarding it", (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const runs = createGameBridge().createRunHandoff<string>();
  const timeouts: string[] = [];
  runs.stage("old", () => {
    timeouts.push("old");
    runs.stage("replacement", () => timeouts.push("replacement"), 20);
  }, 10);
  context.mock.timers.tick(10);
  assert.equal(runs.current, "replacement");
  context.mock.timers.tick(20);
  assert.equal(runs.current, null);
  assert.deepEqual(timeouts, ["old", "replacement"]);
});

it("Host disposal cancels pending attachment and restores page defaults", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const bridge = createGameBridge();
  bridge.setPageCommands(pageCommands());
  const runs = bridge.createRunHandoff<string>();
  const dispose = bridge.mountGame(() => {});
  bridge.bindCommands({ toTitle: async () => false });
  runs.stage("pending", () => assert.fail("Disposed run timed out"), 10);
  dispose();
  context.mock.timers.tick(10);
  assert.equal(runs.current, null);
  assert.equal(await bridge.commands.toTitle(), true);
});

it("Host replacement preserves page subscriptions; reset removes them", () => {
  const bridge = createGameBridge();
  let snapshot = 1;
  const seen: number[] = [];
  const unsubscribe = bridge.subscribeUi(() => snapshot, (value) => seen.push(value));
  const dispose = bridge.mountGame(() => {});
  bridge.notifyUiChanged();
  dispose();
  snapshot = 2;
  bridge.notifyUiChanged();
  bridge.reset();
  bridge.notifyUiChanged();
  unsubscribe();
  assert.deepEqual(seen, [1, 2]);
});

it("Separate bridges isolate commands, subscriptions and pending runs", () => {
  const left = createGameBridge();
  const right = createGameBridge();
  const runs = left.createRunHandoff<number>();
  let calls = 0;
  left.bindCommands({ attack: () => calls++ });
  left.subscribeUi(() => 1, () => calls++);
  runs.stage(42, () => assert.fail("Reset failed to cancel pending run"));
  right.commands.attack();
  right.notifyUiChanged();
  right.reset();
  assert.equal(runs.current, 42);
  left.commands.attack();
  left.notifyUiChanged();
  left.reset();
  assert.equal(runs.current, null);
  assert.equal(calls, 2);
});
