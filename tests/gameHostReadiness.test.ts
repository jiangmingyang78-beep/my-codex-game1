import assert from "node:assert/strict";
import test from "node:test";
import { createGameBridge } from "@/game/bridge/gameBridge";

test("Title readiness belongs to the active game host, not retired hosts", () => {
  const bridge = createGameBridge();
  const old = bridge.mountGame(() => {});
  assert.equal(bridge.hasReachedTitle, false);
  bridge.markTitleReady();
  assert.equal(bridge.hasReachedTitle, true);
  const current = bridge.mountGame(() => {});
  assert.equal(bridge.hasReachedTitle, false);
  bridge.markTitleReady();
  old();
  assert.equal(bridge.hasReachedTitle, true);
  current();
  assert.equal(bridge.hasReachedTitle, false);
  bridge.markTitleReady();
  bridge.reset();
  assert.equal(bridge.hasReachedTitle, false);
});
