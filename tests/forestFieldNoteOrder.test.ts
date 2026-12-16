import assert from "node:assert/strict";
import test from "node:test";
import type { FieldNote } from "@/features/forestEdge/sim/waterState";
import { makeFieldNoteOrder } from "@/features/forestEdge/view/fieldNoteOrder";

const note = (day: number, minute: number, label = "Reed Weir"): FieldNote => ({
  day,
  minute,
  label,
  at: { x: 27, y: 16 },
});

test("detached walking snapshots reuse note key order without re-sorting", () => {
  const order = makeFieldNoteOrder();
  const notes = {
    weir: note(2, 480),
    gate: note(2, 485),
    brook: note(1, 600),
    garden: note(2, 485),
  };
  const before = order(notes);
  assert.deepEqual(before, ["gate", "garden", "weir", "brook"]);
  for (let step = 0; step < 24; step++) {
    const moved = structuredClone(notes);
    moved.weir.at.x += step;
    moved.weir.label = "Another note at the same time";
    assert.equal(order(moved), before);
  }
  assert.deepEqual(order({ ...notes, weir: note(2, 490) }), [
    "weir",
    "gate",
    "garden",
    "brook",
  ]);
});

test("stable ties retain the saved key order after notes are added or removed", () => {
  const order = makeFieldNoteOrder();
  const a = note(2, 485);
  const b = note(2, 485);
  assert.deepEqual(order({ a, b }), ["a", "b"]);
  assert.deepEqual(order({ b, a }), ["b", "a"]);
  assert.deepEqual(order({ a }), ["a"]);
  assert.deepEqual(order({ b }), ["b"]);
  assert.deepEqual(order({}), []);
});
