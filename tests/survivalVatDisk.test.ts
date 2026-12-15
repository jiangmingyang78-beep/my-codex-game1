import assert from "node:assert/strict";
import test from "node:test";
import type { ElementGrid } from "@/core/elementGrid";
import type { GameEvent } from "@/core/types";
import { ritualRadius, suppressTaipingFire } from "@/systems/myth/ritualFacilities";

test("A Taiping Vat checks only its disk in the old order and spends one charge", () => {
  const radius = ritualRadius("taiping_vat");
  const center = { x: -17, y: 42 };
  const events: GameEvent[] = [];
  const calls: [kind: "visit" | "quench", x: number, y: number][] = [];
  const burning = new Set<string>();
  const reset = () => {
    burning.clear();
    burning.add([center.x, center.y - radius].join(","));
    burning.add([center.x, center.y].join(","));
    burning.add([center.x + radius, center.y].join(","));
    burning.add([center.x + radius, center.y + 1].join(","));
  };
  const oldOrder: typeof calls = [];
  reset();
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue;
      const x = center.x + dx;
      const y = center.y + dy;
      oldOrder.push(["visit", x, y]);
      if (burning.has([x, y].join(","))) oldOrder.push(["quench", x, y]);
    }
  }
  assert.equal(oldOrder.filter(([kind]) => kind === "visit").length, 29);
  assert.equal(oldOrder.filter(([kind]) => kind === "quench").length, 3);
  const grid = {
    get size() { return burning.size; },
    at(x: number, y: number) {
      calls.push(["visit", x, y]);
      return { burning: Number(burning.has([x, y].join(","))) };
    },
    blastGround(x: number, y: number, ice: boolean, out: GameEvent[]) {
      assert.equal(ice, true);
      assert.equal(out, events);
      calls.push(["quench", x, y]);
      burning.delete([x, y].join(","));
    },
  } as unknown as ElementGrid;
  for (let i = 0; i < 24; i++) {
    reset();
    const vat = { id: "taiping_vat" as const, water: 2 };
    assert.ok(suppressTaipingFire(vat, center.x, center.y, grid, events));
    assert.equal(vat.water, 1);
    assert.deepEqual(calls.splice(0), oldOrder);
    assert.deepEqual([...burning], [[center.x + radius, center.y + 1].join(",")]);
    assert.equal(suppressTaipingFire({ ...vat, water: 0 }, center.x, center.y, grid, events), false);
    assert.equal(calls.length, 0);
  }
});
