import assert from "node:assert/strict";
import test from "node:test";
import { updateFishingButton } from "@/survival/fishingActionButton.js";

test("Fishing button gates on crafting but preserves waiting, bite and touch labels", () => {
  let writes = 0;
  let text;
  const shortcuts = [];
  const button = {
    dataset: {},
    disabled: false,
    setAttribute(name, value) { shortcuts.push([name, value]); },
    removeAttribute(name) { shortcuts.push([name, null]); },
    set textContent(next) { writes++; text = next; },
  };
  let key = updateFishingButton(button, "idle", false, true);
  assert.deepEqual([key, text, button.disabled], [true, "E · Cast line", false]);
  key = updateFishingButton(button, "idle", true, true, key);
  assert.deepEqual([key, text, button.disabled], [false, "Finish crafting before fishing", true]);
  const unchanged = writes;
  for (let i = 0; i < 24; i++) updateFishingButton(button, "idle", true, true, key);
  assert.equal(writes, unchanged);
  key = updateFishingButton(button, "waiting", false, true, key);
  assert.deepEqual([key, text, button.disabled], [false, "Waiting for a bite…", false]);
  key = updateFishingButton(button, "bite", false, true, key);
  assert.deepEqual([key, text], [true, "E · Reel in!"]);
  key = updateFishingButton(button, "bite", false, false, key);
  assert.deepEqual([key, text], [false, "Reel in!"]);
  assert.deepEqual(shortcuts, [
    ["aria-keyshortcuts", "E"], ["aria-keyshortcuts", null],
    ["aria-keyshortcuts", "E"], ["aria-keyshortcuts", null],
  ]);
});
