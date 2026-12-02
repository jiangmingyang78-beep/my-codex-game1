import assert from "node:assert/strict";
import test from "node:test";
import { bindMiningHaptics } from "../src/frontend/src/survival/miningHaptics.js";

function setup({ stored = null, storageBlocked = false, supported = true } = {}) {
  const pulses = [];
  let listener;
  const checkbox = {
    checked: false,
    disabled: false,
    addEventListener: (_, callback) => {
      listener = callback;
    },
  };
  const browser = {
    navigator: {
      vibrate: supported ? (duration) => pulses.push(duration) : undefined,
      userActivation: { hasBeenActive: true },
    },
    localStorage: {
      getItem: () => {
        if (storageBlocked) throw new Error("Storage denied");
        return stored;
      },
      setItem: (_, value) => {
        stored = value;
      },
    },
  };
  const pulse = bindMiningHaptics(checkbox, browser);
  return {
    checkbox,
    browser,
    pulses,
    pulse,
    change: (value) => {
      checkbox.checked = value;
      listener();
    },
    stored: () => stored,
  };
}

test("mining vibration defaults off and persists explicit opt-in and opt-out", () => {
  const haptics = setup();
  haptics.pulse();
  assert.deepEqual(haptics.pulses, []);
  haptics.change(true);
  haptics.pulse();
  assert.equal(haptics.stored(), "on");
  assert.deepEqual(haptics.pulses, [24]);
  haptics.change(false);
  haptics.pulse();
  assert.equal(haptics.stored(), "off");
  assert.deepEqual(haptics.pulses, [24]);
});

test("mining vibration restores its preference and requires user activation", () => {
  const haptics = setup({ stored: "on" });
  haptics.browser.navigator.userActivation.hasBeenActive = false;
  haptics.pulse();
  assert.deepEqual(haptics.pulses, []);
  haptics.browser.navigator.userActivation.hasBeenActive = true;
  haptics.pulse();
  assert.deepEqual(haptics.pulses, [24]);
});

test("mining vibration stays disabled without a browser vibration API", () => {
  const haptics = setup({ supported: false, stored: "on" });
  assert.equal(haptics.checkbox.disabled, true);
  haptics.pulse();
  assert.deepEqual(haptics.pulses, []);
});

test("blocked storage retains mining vibration choices for the session", () => {
  const haptics = setup({ storageBlocked: true });
  haptics.pulse();
  haptics.change(true);
  haptics.pulse();
  haptics.change(false);
  haptics.pulse();
  assert.equal(haptics.stored(), null);
  assert.deepEqual(haptics.pulses, [24]);
});

test("a later persistence failure switches mining vibration to session-only", () => {
  const haptics = setup();
  let writes = 0;
  haptics.browser.localStorage.setItem = () => {
    writes++;
    throw new Error("Storage denied after startup");
  };
  haptics.change(true);
  haptics.pulse();
  haptics.change(false);
  haptics.pulse();
  assert.equal(writes, 1);
  assert.deepEqual(haptics.pulses, [24]);
});
