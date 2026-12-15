import assert from "node:assert/strict";
import test from "node:test";
import { drawOmenField } from "@/survival/omenPixels.js";

test("Starlight and restored exhibit rings keep the old integer pixels without per-frame trig", (t) => {
  const fills = [];
  const ctx = {
    fillStyle: "",
    save() {},
    restore() {},
    translate() {},
    fillRect(...args) {
      fills.push([ctx.fillStyle, ...args]);
    },
  };
  const journal = {
    day: 1,
    sites: [],
    facilities: { Starlight: { x: 13, y: 15, level: 1 } },
    restored: true,
    display: { x: 7, y: 16 },
    discoveries: ["first", "second"],
  };
  const run = {
    ctx,
    camera: { x: 0, y: 0 },
    player: { x: 180, y: 250 },
    survival: { omens: journal },
  };
  const sight = Array.from({ length: 20 }, (_, i) => [
    "#8ddac9",
    Math.round(216 + 5 * Math.cos((i * Math.PI) / 10)),
    Math.round(244 + 5 * Math.sin((i * Math.PI) / 10)),
    1,
    2,
  ]);
  function display(active) {
    return Array.from({ length: 8 }, (_, i) => [
      i < active ? "#f3dfaf" : "#7b684f",
      Math.round(120 + Math.cos((i * Math.PI) / 4) * 6),
      Math.round(262 + Math.sin((i * Math.PI) / 4) * 4),
      2,
      2,
    ]);
  }
  const expectedDisplays = [2, 3].map(display);
  const cos = t.mock.method(Math, "cos");
  const sin = t.mock.method(Math, "sin");
  const fieldTime = { season: "mild", night: false };
  for (let i = 0; i < 24; i++) {
    run.tick = i / 8;
    if (i === 12) journal.discoveries.push("third");
    drawOmenField(run, {}, fieldTime);
    assert.deepEqual(
      fills.filter(([color]) => color === "#8ddac9"),
      sight,
    );
    assert.deepEqual(fills.slice(-8), expectedDisplays[Number(i >= 12)]);
    fills.length = 0;
  }
  // Neither fixed ring needs per-frame trigonometry.
  assert.equal(cos.mock.callCount(), 0);
  assert.equal(sin.mock.callCount(), 0);
});
