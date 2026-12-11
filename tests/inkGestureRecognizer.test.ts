import assert from "node:assert/strict";
import test from "node:test";
import { INK_GESTURE as rules } from "@/features/ink/sim/inkAbilityConfig";
import { recognizeInkGesture } from "@/features/ink/view/input/inkGestureRecognizer";

function recognize(coords: readonly (readonly [number, number])[]) {
  return recognizeInkGesture(
    coords.map(([x, y]) => ({
      x, y, world: { x: 91 + x / 3, y: 57 + y / 3 },
    })),
    rules.minScore,
    rules.minStrokePx,
  );
}

test("recognizes straight strokes in both directions with original world endpoints", () => {
  for (const end of [[120, 0], [-75, -81], [0, 65], [83, -70]] as const) {
    const result = recognize([[0, 0], [end[0] / 3, end[1] / 3 + 1], end]);
    assert.equal(result.gesture, "slash");
    assert.ok(result.score >= rules.minScore);
    assert.deepEqual(result.startWorld, { x: 91, y: 57 });
    assert.equal(result.endWorld.x, 91 + end[0] / 3);
  }
});

test("recognizes both circle orientations and a small closure gap", () => {
  for (const direction of [1, -1]) {
    const result = recognize(Array.from({ length: 35 }, (_, i) => {
      const angle = direction * i / 34 * 5.93 + 0.57;
      return [80 + Math.cos(angle) * 42, 53 + Math.sin(angle) * 36];
    }));
    assert.equal(result.gesture, "circle");
    assert.ok(Math.abs(result.centroidWorld.x - (91 + 80 / 3)) < 2);
    assert.ok(Math.abs(result.centroidWorld.y - (57 + 53 / 3)) < 2);
  }
});

test("recognizes a V, triangle and folded hook as seals", () => {
  for (const points of [
    [[20, 20], [55, 60], [93, 21]],
    [[12, 77], [51, 12], [91, 78], [12, 77]],
    [[5, 5], [60, 5], [60, 35], [34, 25]],
  ] as const) {
    assert.equal(recognize(points).gesture, "seal");
    assert.equal(recognize([...points].reverse()).gesture, "seal");
  }
});

test("returns a fallback for empty, short and erratic paths", () => {
  for (const points of [
    [], [[0, 0]], [[1, 3], [4, 8]],
    [[0, 0], [50, 60], [10, 40], [90, 15], [15, 70], [80, 65], [25, 20]],
  ] as const) assert.equal(recognize(points).gesture, "fallback");
});
