import assert from "node:assert/strict";
import { createHeldKeys } from "@/survival/heldKeys.js";
import { it } from "./fixtures/it";

it("a shared hold buffers once and releases only after the last source", () => {
  const keys = new Set<string>();
  const held = createHeldKeys(keys);
  const keyboard = Symbol("keyboard");
  assert.equal(held.press("e", keyboard), true);
  assert.equal(held.press("e", keyboard), false);
  assert.equal(held.press("e", 0), false);
  assert.equal(held.press("e", 2), false);
  held.release("e", 0);
  held.release("e", 0);
  held.release("e", keyboard);
  assert.ok(keys.has("e"));
  held.release("e", 2);
  assert.ok(!keys.has("e"));
});

it("reset and blur discard old inputs without losing a new press", () => {
  const keys = new Set<string>();
  const held = createHeldKeys(keys);
  held.press(" ", 1);
  keys.clear();
  assert.equal(held.press(" ", 2), true);
  held.release(" ", 1);
  assert.ok(keys.has(" "));
  held.release(" ", 2);
  assert.ok(!keys.has(" "));
  held.press("w", 3);
  held.clear();
  assert.equal(keys.size, 0);
  assert.equal(held.press("w", 4), true);
  held.release("w", 4);
  assert.equal(keys.size, 0);
});
