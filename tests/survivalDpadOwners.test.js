import assert from "node:assert/strict";
import test from "node:test";
import { bindInputKeyboard } from "@/survival/inputKeyboard.js";

test("Survival touch input accepts only button zero and releases each source independently", (t) => {
  const captures = [];
  const buttons = ["arrowup", " ", "e"].map((key) =>
    Object.assign(new EventTarget(), {
      dataset: { key },
      setPointerCapture: (id) => captures.push(id),
    }),
  );
  const target = new EventTarget();
  for (const [name, value] of Object.entries({
    window: target,
    document: { querySelectorAll: () => buttons },
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const keys = new Set();
  const buffered = [];
  const { press } = bindInputKeyboard({
    keys,
    getState: () => ({ phase: "play" }),
    setAttackBuffer: () => buffered.push(" "),
    setInteractionBuffered: () => buffered.push("e"),
  });
  const pointer = (element, type, pointerId, button = 0) =>
    element.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
      pointerId, button,
    }));
  const [up, attack, interact] = buttons;
  for (const element of buttons) {
    for (const button of [1, 2, 5])
      assert.ok(pointer(element, "pointerdown", 1, button));
  }
  assert.equal(keys.size, 0);
  assert.deepEqual(captures, []);
  pointer(up, "pointerdown", 2);
  pointer(up, "pointerdown", 3);
  assert.deepEqual(captures, [2, 3]);
  pointer(up, "pointercancel", 2);
  assert.ok(keys.has("arrowup"));
  pointer(up, "lostpointercapture", 3);
  assert.equal(keys.size, 0);

  for (const element of [attack, interact]) {
    const { key } = element.dataset;
    press(key);
    pointer(element, "pointerdown", 4);
    pointer(element, "pointerdown", 5);
    target.dispatchEvent(Object.assign(new Event("keyup"), { key }));
    pointer(element, "pointerup", 4);
    assert.ok(keys.has(key));
    pointer(element, "pointerup", 5);
    assert.ok(!keys.has(key));
  }
  assert.deepEqual(buffered, [" ", "e"]);
});
