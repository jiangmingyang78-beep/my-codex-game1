import assert from "node:assert/strict";
import test from "node:test";
import { SEASON_DURATION_SEC } from "@/game/ui/seasons/seasonsData";
import {
  type DioramaState,
  rgbCss,
  sampleDioramaState,
} from "@/game/ui/seasons/seasonsSample";
import { drawSeasonalScene } from "@/game/ui/seasons/seasonsScene";

const ranges = [
  {
    threshold: 0.28,
    side: "farMountain",
    peaks: [
      [28, 26, 62],
      [104, 18, 84],
      [194, 24, 78],
      [278, 20, 74],
    ],
  },
  {
    threshold: 0.2,
    side: "midMountain",
    peaks: [
      [62, 40, 56],
      [154, 34, 66],
      [244, 38, 62],
    ],
  },
] as const;

function referenceMountains({ colors, snowCover }: DioramaState) {
  const rows = [];
  for (const { threshold, side, peaks } of ranges) {
    for (const [center, top, spread] of peaks) {
      for (let y = top; y < 66; y += 2) {
        const ratio = (y - top) / (66 - top);
        const width = Math.max(4, Math.round(spread * ratio * 2));
        const color =
          ratio < threshold + snowCover * 0.45 ? colors.snowCap : colors[side];
        rows.push([Math.round(center - width / 2), y, width, 2, rgbCss(color)]);
      }
    }
  }
  return rows;
}

test("Four-season mountains format three colors and preserve every stripe", () => {
  for (let i = 0; i < 96; i++) {
    const time = (i / 24) * SEASON_DURATION_SEC;
    const state = sampleDioramaState(time);
    const expected = referenceMountains(state);
    assert.equal(expected.length, 131);
    let reads = 0;
    for (const key of ["snowCap", "farMountain", "midMountain"] as const) {
      state.colors[key] = new Proxy(state.colors[key], {
        get(target, prop, receiver) {
          if (prop === "0") reads++;
          return Reflect.get(target, prop, receiver);
        },
      });
    }
    const rows: (number | string)[][] = [];
    const readsAtDraw: number[] = [];
    const ctx = {
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        rows.push([x, y, w, h, this.fillStyle]);
        readsAtDraw.push(reads);
      },
    };
    drawSeasonalScene(ctx as unknown as CanvasRenderingContext2D, state, time);
    const start = rows.findIndex(
      ([x, y, w, h]) => x === 26 && y === 26 && w === 4 && h === 2,
    );
    assert.notEqual(start, -1);
    assert.deepEqual(rows.slice(start, start + expected.length), expected);
    assert.equal(
      readsAtDraw[start + expected.length - 1] - readsAtDraw[start - 1],
      3,
    );
  }
});
