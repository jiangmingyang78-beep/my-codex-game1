import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NIGHT_VISITOR_NAMES,
  offerNightVisitor,
  peacefulVisitors,
  readPeacefulVisit,
} from "@/systems/survival/raidSpawn";
import { seededValue } from "@/systems/survival/survivalNoise";

test("the night visitor roster covers three kinds without changing guest count", () => {
  const hearth = { x: 104, y: 264, radius: 52 };
  const kinds = new Set<string>();
  for (let seed = 0; seed < 100; seed++) {
    const guests = peacefulVisitors(seed, 3, hearth, 16, () => true);
    assert.equal(guests.length, 1 + Math.floor(seededValue(seed, 3, 9, 17) * 2));
    assert.equal(new Set(guests.map(({ kind }) => kind)).size, guests.length);
    for (const { kind } of guests) kinds.add(kind);
  }
  assert.deepEqual([...kinds].sort(), Object.keys(NIGHT_VISITOR_NAMES).sort());
});

test("existing and new visitor kinds both reload, and slot zero still gives the same gift", () => {
  const bird = { id: 0, x: 104, y: 184, kind: "dusk_ptarmigan" } as const;
  const owl = { id: 1, x: 40, y: 280, kind: "night_owl" } as const;
  const visit = readPeacefulVisit({ day: 3, visitors: [bird, owl] });
  assert.deepEqual(visit.visitors, [bird, owl]);
  const old = readPeacefulVisit({
    day: 3,
    visitors: [{ ...bird, kind: "snow_guest" }],
  });
  const stock: Record<string, number> = { berry: 2 };
  const oldStock: Record<string, number> = { berry: 2 };
  assert.equal(
    offerNightVisitor(visit, 0, 52, bird, 16, stock, "berry"),
    offerNightVisitor(old, 0, 52, bird, 16, oldStock, "berry"),
  );
  assert.deepEqual(stock, oldStock);
  assert.equal(stock.berry, 1);
  assert.deepEqual(visit.visitors, [owl]);
  assert.equal(offerNightVisitor(visit, 0, 52, bird, 16, stock, "berry"), undefined);
});
