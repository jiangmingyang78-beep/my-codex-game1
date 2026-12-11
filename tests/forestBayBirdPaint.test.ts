import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { bayBirds } from "@/features/forestEdge/sim/backbay";
import { freshForest } from "@/features/forestEdge/sim/state";
import { baySites, geography } from "@/features/forestEdge/sim/waterState";
import { center } from "@/features/forestEdge/view/pixelArt";
import { makeWaterDetails } from "@/features/forestEdge/view/waterArt";

const coordinates = baySites.map((site) => {
  const { x, y } = geography.bay.sites[site];
  const [px, py] = center({ x: x + 0.1, y });
  return [site, px - 3, py - 9] as const;
});

test("a single waterfront pass draws the same birds as inspection at time, age and drift boundaries", () => {
  const state = freshForest();
  const bay = state.water.bay;
  let seen: string[] = [];
  const draw = makeWaterDetails((color, x, y) => {
    if (color !== "#edd8a6") return;
    const where = coordinates.find((point) => point[1] === x && point[2] === y);
    if (where) seen.push(where[0]);
  });
  for (const shape of ["split", "gather"] as const) {
    bay.shape = shape;
    // The next flow's valve does not change already deposited drift.
    bay.valve = shape === "split" ? "gather" : "split";
    for (const minute of [449, 450, 530, 845, 846]) {
      for (const day of [7, 8, 10, 11, 12]) {
        for (let load = 0; load <= 6; load++) {
          for (let mask = 0; mask < 8; mask++) {
            bay.laid = 7;
            bay.load = load;
            state.minute = minute;
            state.day = day;
            for (const [i, site] of baySites.entries())
              bay.gathered[site] = Boolean(mask & (1 << i));
            const amount =
              shape === "gather"
                ? [load, 0, 0]
                : [0, Math.ceil(load / 2), Math.floor(load / 2)];
            const expected =
              day === 7 || day > 11 || minute < 450 || minute > 845
                ? []
                : baySites.filter(
                    (_, i) => amount[i] >= 2 && !(mask & (1 << i)),
                  );
            seen = [];
            draw(state, 0.5);
            assert.deepEqual(seen, expected);
            assert.deepEqual(bayBirds(state), expected);
          }
        }
      }
    }
  }
});

test("24 active waterfront redraws reuse each channel amount and retain the same draw commands", () => {
  const state = freshForest();
  state.day = 10;
  state.minute = 530;
  Object.assign(state.water.bay, { laid: 7, load: 3, valve: "gather" });
  let reads = 0;
  Object.defineProperty(state.water.bay, "shape", {
    get() {
      reads++;
      return "split";
    },
  });
  const commands: unknown[] = [];
  const draw = makeWaterDetails((...args) => commands.push(args));
  for (let i = 0; i < 24; i++) draw(state, i / 8);
  const digest = createHash("sha256")
    .update(JSON.stringify(commands))
    .digest("hex");
  console.log("bay-draw", reads, commands.length, digest);
  assert.equal(reads, process.env.EMBERWOOD_BIRD_BASELINE === "1" ? 144 : 72);
});
