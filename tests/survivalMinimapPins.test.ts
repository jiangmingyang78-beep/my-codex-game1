import assert from "node:assert/strict";
import { test } from "node:test";
import { drawSurvivalMapMark } from "@/game/ui/survivalLandmarkMap";
import { createMinimapLandmarks } from "@/survival/minimapLandmarks.js";
import { CAMP_LANDMARK } from "@/systems/survival/landmarks";
import { createSurvivalWorld } from "@/systems/survival/survivalWorldGen";

function canvasTrace(log: unknown[][]) {
  return new Proxy(
    { canvas: { width: 150, height: 96 } },
    {
      set(target, key, value) {
        log.push(["set", key, value]);
        return Reflect.set(target, key, value);
      },
      get(target, key) {
        return key === "canvas"
          ? target.canvas
          : (...args: unknown[]) => log.push([key, ...args]);
      },
    },
  ) as unknown as CanvasRenderingContext2D;
}

test("steady minimaps stop scanning the world but preserve draw order and update on discovery or load", () => {
  const world = createSurvivalWorld(42);
  const nearby = world.encounters.find(
    (site) => site.id === "buried_waystation@0,-2",
  );
  assert.ok(nearby);
  const other = world.encounters.find((site) => site !== nearby);
  assert.ok(other);
  let candidateReads = 0;
  let baselineReads = 0;
  const plan = new Proxy(world.encounters, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^\d+$/.test(key)) candidateReads++;
      return Reflect.get(target, key, receiver);
    },
  });
  const seededWorld = { ...world, encounters: plan };
  const camp = { kind: "camp", x: 6, y: 16 } as const;
  const player = { x: nearby.x * 16, y: nearby.y * 16 };
  const left = nearby.x - 25;
  const top = nearby.y - 16;
  let state = {
    player,
    seededWorld,
    survival: {
      encounterProgress: { discovered: [nearby.id], spent: [] as string[] },
      landmarks: [],
      landmarkTarget: nearby.id,
    },
  };
  const drawn: unknown[][] = [];
  const expected: unknown[][] = [];
  const mini = canvasTrace(drawn);
  const reference = canvasTrace(expected);
  const bearing = { textContent: "" };
  const map = createMinimapLandmarks(
    {
      mini,
      $: () => bearing,
      getState: () => state,
      writeSave: () => true,
    },
    camp,
    () => {},
  );
  const compare = () => {
    drawn.length = 0;
    expected.length = 0;
    const origin = { x: left, y: top };
    const dot = { x: 75, y: 48 };
    const known = world.encounters.filter((site) => {
      baselineReads++;
      return state.survival.encounterProgress.discovered.includes(site.id);
    });
    let target: Parameters<typeof drawSurvivalMapMark>[1] = camp;
    for (const site of known) {
      const mark = {
        kind: "encounter",
        templateId: site.templateId,
        x: site.x,
        y: site.y,
      } as const;
      if (site.id === state.survival.landmarkTarget) target = mark;
      else drawSurvivalMapMark(reference, mark, origin, dot, false);
    }
    if (target !== camp)
      drawSurvivalMapMark(reference, camp, origin, dot, false);
    drawSurvivalMapMark(reference, target, origin, dot, true);
    map.drawLandmarks(left, top, nearby);
    assert.deepEqual(drawn, expected);
  };
  compare();
  assert.equal(candidateReads, world.encounters.length);
  assert.equal(bearing.textContent, "At Buried Waystation");
  baselineReads = 0;
  candidateReads = 0;
  for (let i = 0; i < 24; i++) compare();
  assert.equal(candidateReads, 0);
  assert.equal(baselineReads, 24 * world.encounters.length);

  state.survival.encounterProgress.discovered.push(other.id);
  compare();
  assert.equal(candidateReads, world.encounters.length);
  state = {
    ...state,
    survival: {
      ...state.survival,
      encounterProgress: { discovered: [other.id], spent: [] },
      landmarkTarget: CAMP_LANDMARK,
    },
  };
  compare();
  assert.equal(candidateReads, 2 * world.encounters.length);
  const picked = map.encounterMarks();
  assert.deepEqual(
    picked.map((site: { id: string }) => site.id),
    [other.id],
  );
  assert.notStrictEqual(picked, map.encounterMarks());
});
