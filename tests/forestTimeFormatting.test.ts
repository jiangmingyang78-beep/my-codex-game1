import assert from "node:assert/strict";
import { test } from "node:test";
import { timeOfDay } from "@/features/forestEdge/timeOfDay";

const reference = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

test("Forest clock preserves formatting without rebuilding digit strings", (t) => {
  const minutes = Array.from({ length: 1441 }, (_, i) => i);
  const expected = minutes.map(reference);
  const pad = t.mock.method(String.prototype, "padStart");
  for (let i = 0; i < 24; i++) assert.equal(timeOfDay(540), "09:00");
  assert.equal(pad.mock.callCount(), 0);
  assert.deepEqual(minutes.map(timeOfDay), expected);
  for (const example of [-61, -1, -0, 0.5, 3599, 3600, Infinity, Number.NaN])
    assert.equal(timeOfDay(example), reference(example));
});
