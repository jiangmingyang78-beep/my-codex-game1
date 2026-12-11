import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/forestGhostclawCrayfish.json";
import { drawGhostclawCrayfish } from "@/features/forestEdge/view/ghostclawCrayfish";

test("Ghostclaw's claw poses remain within the high cavern pool pixels", () => {
  for (const frame of art.frames) {
    assert.equal(frame.length, 9);
    assert.ok(
      frame.every((row) => row.length === 13 && /^[.DPSH]+$/.test(row)),
    );
  }
  const capture = (tick: number) => {
    const dots: [string, number, number][] = [];
    drawGhostclawCrayfish((color, x, y) => dots.push([color, x, y]), tick);
    return dots;
  };
  const rest = capture(0);
  const raised = capture(2);
  assert.notDeepEqual(raised, rest);
  assert.deepEqual(capture(6), rest);
  assert.deepEqual(capture(4), rest);
  assert.ok(rest.some(([color]) => color === art.palette.H));
  assert.ok(
    raised.every(([, x, y]) => x >= 321 && x < 337 && y >= 177 && y < 186),
  );
});
