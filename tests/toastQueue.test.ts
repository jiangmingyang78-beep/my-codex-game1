import assert from "node:assert/strict";
import test from "node:test";
import { ToastQueue } from "@/game/ui/toastQueue";
import { resolveToastConfig, type ToastPushInput } from "@/game/ui/toastTheme";

function setup(sync = false) {
  const exits: [number, boolean][] = [];
  const queue: ToastQueue = new ToastQueue(
    resolveToastConfig({ lootMaxVisible: 2 }),
    (item, fast) => {
      exits.push([item.id, fast]);
      if (sync) queue.remove(item);
    },
  );
  function push(input: ToastPushInput) {
    const change = queue.prepare(input);
    if (change.action === "create") queue.insert(change.item);
    return change;
  }
  return { queue, push, exits };
}

test("a keyed pickup merges zero deltas, resets its timer and never revives an outgoing item", () => {
  const { queue, push, exits } = setup();
  const loot = { label: "Ore", key: "ore", delta: 3 };
  const { item } = push(loot);
  const merged = push({ ...loot, delta: 0, duration: 101 });
  assert.equal(merged.action, "pop");
  assert.equal(merged.item, item);
  assert.equal(item.count, 3);
  assert.equal(queue.advance("loot", 500), false);
  assert.equal(item.remaining, 1);
  assert.equal(queue.advance("loot", 1), true);
  assert.equal(item.state, "out");
  const next = push(loot);
  assert.notEqual(next.item, item);
  assert.equal(next.action, "create");
  assert.deepEqual(exits, [[1, false]]);
  queue.remove(item);
  queue.remove(item);
  assert.deepEqual(queue.channels.loot, [next.item]);
});

test("feedback repeats shake, replacements dismiss synchronously and leave loot alone", () => {
  const { queue, push, exits } = setup(true);
  const warning = { channel: "feedback", label: "Cold", key: "cold" } as const;
  const { item } = push(warning);
  const loot = push({ label: "Wood" }).item;
  assert.equal(push({ ...warning, duration: 0 }).action, "shake");
  assert.equal(item.remaining, 0);
  const newer = push({ ...warning, key: "snow" }).item;
  assert.deepEqual(exits, [[item.id, true]]);
  assert.deepEqual(queue.channels.feedback, [newer]);
  assert.deepEqual(queue.channels.loot, [loot]);
});

test("loot evicts oldest first and skips pending exits on consecutive overflows", () => {
  const { queue, push, exits } = setup();
  for (const label of ["A", "B", "C", "D"]) push({ label, duration: 100 });
  assert.deepEqual(exits, [
    [1, true],
    [2, true],
  ]);
  assert.equal(queue.advance("loot", 100), true);
  assert.deepEqual(exits, [
    [1, true],
    [2, true],
    [3, false],
    [4, false],
  ]);
  assert.equal(queue.advance("loot", 100), false);
});
