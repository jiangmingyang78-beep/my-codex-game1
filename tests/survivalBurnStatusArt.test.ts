import assert from "node:assert/strict";
import { test } from "node:test";
import { drawBurnStatus } from "@/survival/burnStatusArt.js";

test("raider burn status precompiles exactly the old pixel commands and honors expiry and death", () => {
  const mask = ["...d.", "..dhd", ".dhhd", "dhmhd", "dhmhd", ".dhd.", "..d.."];
  const colors = new Map([["d", "#342331"], ["h", "#f68d50"], ["m", "#ffe0a0"]]);
  const enemy = { x: 136.7, y: 248.1, hp: 4, thermal: { burnUntil: 161.25 } };
  const captured: [string, number, number, number, number][] = [];
  const draw = (age: number) => {
    captured.length = 0;
    drawBurnStatus((...args: [string, number, number, number, number]) => captured.push(args), enemy, age);
    return captured.slice();
  };
  const expected = [];
  for (const [y, row] of mask.entries()) {
    for (const [x, symbol] of Array.from(row).entries()) {
      const color = colors.get(symbol);
      if (color) expected.push([color, 135 + x, 224 + y, 1, 1]);
    }
  }
  for (let i = 0; i < 24; i++) assert.deepEqual(draw(160 + i / 40), expected);
  assert.deepEqual(draw(161.25), []);
  enemy.hp = 0;
  assert.deepEqual(draw(160), []);
});
