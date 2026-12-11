import assert from "node:assert/strict";
import { test } from "node:test";
import { createRaidMarker } from "@/survival/raidMarkerView.js";
import {
  RAID_DIRECTIONS,
  type RaidState,
  raidForecast,
  scheduleRaid,
} from "@/systems/survival/nightForecast";
import { winterDay } from "@/systems/survival/rhythm.js";

test("stable raid marks skip forecast hashes and keep the original angle, ink and stage rules", () => {
  const survival = {
    seed: 52,
    peacefulNight: false,
    raid: { ...scheduleRaid(52, 0, 1), day: 1 },
  };
  const state = {
    survival,
    dayTime: 154,
    dailyClock: winterDay(1, 180, 85, 0),
  };
  const entries: unknown[][] = [];
  const ctx = new Proxy(
    {},
    {
      set(_, key, value) {
        entries.push([key, value]);
        return true;
      },
      get(_, key) {
        return (...args: unknown[]) => entries.push([key, ...args]);
      },
    },
  );
  const marker = { x: 5, y: 16 };
  let visible = true;
  let checks = 0;
  const drawRaidMarker = createRaidMarker({
    ctx,
    getState: () => state,
    approaches: () => {
      checks++;
      return { marker };
    },
    inView: () => visible,
  });
  const expected = () => {
    const { tonight, direction, weakness } = raidForecast(
      survival.seed,
      state.dailyClock,
      state.dayTime,
      survival.raid,
    );
    if (!(tonight && visible && !survival.peacefulNight)) return [];
    const { x, y } = RAID_DIRECTIONS[direction];
    return [
      ["save"],
      ["translate", 88, 264],
      ["rotate", Math.atan2(-y, -x)],
      ["lineWidth", 2],
      ["lineCap", "round"],
      ["lineJoin", "round"],
      ["strokeStyle", weakness === "ice" ? "#9de7fb" : "#ffc07d"],
      ["beginPath"],
      ["moveTo", -6, 0],
      ["lineTo", 5, 0],
      ["moveTo", 1, -4],
      ["lineTo", 5, 0],
      ["lineTo", 1, 4],
      ["stroke"],
      ["restore"],
    ];
  };
  const check = () => {
    entries.length = 0;
    drawRaidMarker();
    assert.deepEqual(entries, expected());
  };
  check();
  const original = Math.imul;
  let calls = 0;
  Math.imul = (a, b) => {
    calls++;
    return original(a, b);
  };
  try {
    for (let i = 0; i < 24; i++) {
      state.dayTime += 0.15;
      raidForecast(
        survival.seed,
        state.dailyClock,
        state.dayTime,
        survival.raid,
      );
    }
    assert.equal(calls, 480);
    calls = 0;
    for (let i = 0; i < 24; i++) {
      state.dayTime += 0.15;
      drawRaidMarker();
    }
    assert.equal(calls, 0);
  } finally {
    Math.imul = original;
  }
  for (const stage of [
    "active",
    "repelled",
    "expired",
    "waiting",
  ] satisfies RaidState["stage"][]) {
    survival.raid.stage = stage;
    check();
  }
  survival.peacefulNight = true;
  const before = checks;
  check();
  assert.equal(checks, before);
  survival.peacefulNight = false;
  visible = false;
  check();
  visible = true;
  state.dailyClock = winterDay(2, 180, 85, 0);
  check();
  survival.raid.day = 2;
  check();
  survival.seed = 42;
  check();
});
