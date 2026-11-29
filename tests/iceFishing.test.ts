import assert from "node:assert/strict";
import test from "node:test";
import { validateGameData } from "@/core/dataValidator";
import { dataFiles } from "@/core/gameData";
import { createRng } from "@/core/rng";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { zzfxPreset } from "@/game/audio/zzfxPresets";
import {
  BITE_WINDOW_SEC,
  cancelIceFishing,
  createIceFishing,
  fishingPondOffsets,
  placeIceFishing,
  pressIceFishing,
  rollFishingLoot,
  tickIceFishing,
} from "@/systems/survival/iceFishing";
import { solidSurvivalTerrain } from "@/systems/survival/survivalBiomes";

const { catches } = dataFiles.iceFishingLoot;

test("ice fishing waits a seeded 2–5 seconds and reels in exactly once during the bite", () => {
  const state = createIceFishing(184);
  assert.equal(state.phase, "idle");
  assert.equal(tickIceFishing(state, 5), false);
  assert.equal(pressIceFishing(state), "cast");
  const wait = state.remaining;
  assert.ok(wait >= 2 && wait < 5);
  const repeat = createIceFishing(184);
  pressIceFishing(repeat);
  assert.deepEqual(repeat, state);
  assert.equal(pressIceFishing(state), undefined);
  assert.equal(tickIceFishing(state, wait - 0.125), false);
  assert.equal(state.phase, "waiting");
  assert.equal(tickIceFishing(state, 0.125), true);
  assert.equal(state.phase, "bite");
  assert.equal(state.remaining, BITE_WINDOW_SEC);
  assert.equal(tickIceFishing(state, 1.19), false);
  assert.equal(pressIceFishing(state), "catch");
  assert.equal(state.phase, "idle");
  assert.equal(pressIceFishing(state), "cast");
  cancelIceFishing(state);
  assert.equal(state.phase, "idle");
});

test("missing the entire window rolls a new wait without yielding a catch or sinking the line", () => {
  const state = createIceFishing(0);
  pressIceFishing(state);
  tickIceFishing(state, state.remaining);
  assert.equal(tickIceFishing(state, BITE_WINDOW_SEC), false);
  assert.equal(state.phase, "waiting");
  assert.ok(state.remaining >= 2 && state.remaining < 5);
  assert.equal(pressIceFishing(state), undefined);
  assert.equal(tickIceFishing(state, state.remaining + 0.1), true);
  assert.ok(Math.abs(state.remaining - 1.1) < 0.00001);
  assert.equal(pressIceFishing(state), "catch");
});

test("the weighted catch table is deterministic and respects all four configured intervals", () => {
  for (const [roll, item] of [
    [0, "glowIcefish"],
    [0.769, "glowIcefish"],
    [0.77, "oldCopperBell"],
    [0.89, "oldPocketWatch"],
    [0.97, "driftBottle"],
    [0.999, "driftBottle"],
  ] as const) {
    assert.equal(rollFishingLoot(catches, () => roll).item, item);
  }
  const sequence = (seed: number) => {
    const random = createRng(seed);
    return Array.from(
      { length: 2500 },
      () => rollFishingLoot(catches, random).item,
    );
  };
  const a = sequence(988);
  assert.deepEqual(a, sequence(988));
  assert.notDeepEqual(a, sequence(989));
  assert.ok(
    a.filter((item) => item === "driftBottle").length <
      a.filter((item) => item === "oldPocketWatch").length,
  );
});

const grid = (
  width: number,
  height: number,
  tileAt: (x: number, y: number) => number,
) => ({
  width,
  height,
  tileAt,
  walkable: (x: number, y: number) => !solidSurvivalTerrain(tileAt(x, y)),
  available: () => true,
  pondWaterAllowed: () => true,
});

test("fishing holes prefer walkable connected ice beside water and are deterministic", () => {
  const surface = grid(22, 20, (x, y) =>
    x === 10 || (x === 6 && y > 4 && y < 16)
      ? 5
      : x > 10 || x === 5 || x === 7
        ? 4
        : 1,
  );
  const start = { x: 2, y: 10 };
  const map = placeIceFishing(22, start, surface);
  assert.deepEqual(map, placeIceFishing(22, start, surface));
  assert.equal(map.pond, undefined);
  assert.ok(map.spots.length >= 1 && map.spots.length <= 2);
  for (const { x, y, dx, dy } of map.spots) {
    assert.ok(x < 10);
    assert.equal(surface.tileAt(x, y), 4);
    assert.equal(surface.tileAt(x + dx, y + dy), 5);
  }
});

test("the dry map fallback uses unreserved ground and keeps a walkable ring", () => {
  const gridWidth = 24;
  const gridHeight = 20;
  const course = grid(gridWidth, gridHeight, () => 1);
  const protectedLocation = (x: number, y: number) =>
    x < 8 || (x === 9 && y === 7);
  const map = placeIceFishing(
    9,
    { x: 4, y: 7 },
    {
      ...course,
      pondWaterAllowed: (x, y) => !protectedLocation(x, y),
    },
  );
  assert.ok(map.pond);
  const { x, y } = map.pond;
  const water = new Set(
    fishingPondOffsets.map(([dx, dy]) => `${x + dx},${y + dy}`),
  );
  assert.ok(
    fishingPondOffsets.every(([dx, dy]) => !protectedLocation(x + dx, y + dy)),
  );
  assert.ok(map.spots.length >= 1 && map.spots.length <= 2);
  for (const spot of map.spots) {
    assert.ok(!water.has(`${spot.x},${spot.y}`));
    assert.ok(water.has(`${spot.x + spot.dx},${spot.y + spot.dy}`));
  }
  for (let i = -1; i <= 2; i++) {
    assert.ok(course.walkable(x + i, y - 1) && course.walkable(x + i, y + 2));
    assert.ok(course.walkable(x - 1, y + i) && course.walkable(x + 2, y + i));
  }
});

test("fishing data validates real stock keys and bottle notes", () => {
  validateGameData(dataFiles);
  assert.ok(dataFiles.lore.bottleNotes.length > 1);
  const bad = structuredClone(dataFiles);
  bad.iceFishingLoot.catches[0].item = "missingFish";
  assert.throws(
    () => validateGameData(bad),
    /iceFishingLoot\.json\.catches\[0\]\.item/,
  );
  bad.iceFishingLoot.catches[0].item = "glowIcefish";
  bad.iceFishingLoot.catches[0].weight = 0;
  assert.throws(
    () => validateGameData(bad),
    /iceFishingLoot\.json\.catches\[0\]\.weight/,
  );
});

test("JuiceBus plays a water cue on bite and an ascending three-note catch cue", () => {
  const cues: string[] = [];
  const juice = new JuiceBus(undefined, undefined, (name) => {
    cues.push(name);
  });
  juice.emitFishingBite({ x: 1, y: 2 });
  juice.emitFishingCatch({ x: 1, y: 2 });
  assert.deepEqual(cues, ["fishingSplash", "fishingCatch"]);
  const notes = zzfxPreset("fishingCatch", 0);
  assert.equal(notes.length, 3);
  assert.ok(
    notes[0].frequency < notes[1].frequency &&
      notes[1].frequency < notes[2].frequency,
  );
});
