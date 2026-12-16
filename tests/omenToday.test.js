import assert from "node:assert/strict";
import test from "node:test";
import { climateForDay } from "@/core/cyclePressureSystem";
import { survivalInkState } from "@/survival/inkCombat.js";
import { castSurvivalInkGesture } from "@/survival/inkGestureCast.js";
import { createOmenPanel } from "@/survival/omenPanel.js";
import { todaysOmen } from "@/survival/omenToday.js";
import { omenCopy } from "@/survival/omenTodayText.js";
import { createWeatherState } from "@/systems/survival/weatherSystem";

function camp() {
  return {
    phase: "play",
    mode: "survival",
    DAY_SECONDS: 192,
    player: { x: 104, y: 264, hp: 6 },
    survival: {
      age: 10,
      hunger: 84,
      stock: { bread: 2, stone: 4 },
      plots: { a: { crop: "wheat", growth: 2 } },
      omens: {
        day: 1,
        focus: 2,
        daily: { LeyLine: { active: true } },
        ledger: {},
      },
    },
    weatherState: createWeatherState(123, true),
    wildPlantAt: () => "berry",
    clearAt: () => true,
    containsTile: () => true,
  };
}

test("free signs use tomorrow's calendar, including season boundaries and unscheduled days", () => {
  const run = camp();
  for (let i = 1; i <= 90; i++) {
    run.survival.age = i * run.DAY_SECONDS - 0.01;
    const reading = todaysOmen(run);
    assert.equal(reading.day, i);
    assert.deepEqual(reading.hazard, climateForDay(i + 1).hazard);
    const lines = [];
    omenCopy("en").paint((_, s) => lines.push(s), reading);
    assert.ok(
      lines.some((s) =>
        s.includes(reading.hazard?.name ?? "Clear skies are not guaranteed"),
      ),
    );
  }
  assert.equal(omenCopy("zh-Hans").title, "今日占验");
});

test("a real stage four night rewrite immediately refreshes both sky and day", () => {
  const run = camp();
  run.survival.age = 2 * run.DAY_SECONDS + 160;
  run.weatherState.weatherId = "light_snow";
  Object.assign(run, {
    dailyClock: { duskStart: 80, nightStart: 120 },
    worldCell: () => ({ x: 6, y: 16 }),
    elementTerrain: { fireproof: () => true },
    syncSurvivalLight: () => ({}),
    renderHud() {},
    writeSave() {},
    presentElements() {},
  });
  survivalInkState(run, true).stage = 4;
  const before = todaysOmen(run);
  assert.equal(before.hazard.name, "Cold wave");
  assert.equal(before.weatherId, "light_snow");
  assert.equal(castSurvivalInkGesture(run, "reshape"), true);
  const after = todaysOmen(run);
  assert.equal(after.day, 4);
  assert.equal(after.weatherId, "clear");
  assert.equal(after.clearing, true);
  assert.equal(after.hazard, climateForDay(5).hazard);
});

test("the trail follows harvests, barriers and regrowth", () => {
  const run = camp();
  assert.deepEqual(todaysOmen(run).trail, { status: "ready", x: 5, y: 15 });
  run.wildPlantAt = (x) => (x === 8 ? "berry" : null);
  assert.deepEqual(todaysOmen(run).trail, { status: "ready", x: 8, y: 19 });
  run.clearAt = (x) => Math.floor(x / 16) !== 7;
  assert.equal(todaysOmen(run).trail.status, "blocked");
  run.wildPlantAt = () => null;
  assert.equal(todaysOmen(run).trail.status, "done");
  run.wildPlantAt = () => "berry";
  assert.equal(todaysOmen(run).trail.x, 5);
});

test("opening and closing the free panel bypasses survey context, commands, saves and RNG", (t) => {
  const run = camp();
  const elements = new Map();
  const $ = (id) => {
    if (!elements.has(id))
      elements.set(id, {
        addEventListener(key, fn) {
          this[`${key}Handler`] = fn;
        },
        before(el) {
          elements.set(el.id, el);
        },
        showModal() {
          this.open = true;
        },
        close() {
          this.open = false;
          this.closeHandler();
        },
        querySelector: () => null,
        replaceChildren() {
          this.children = [];
        },
        append(el) {
          this.children.push(el.textContent);
        },
      });
    return elements.get(id);
  };
  const old = { document: globalThis.document, window: globalThis.window };
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  globalThis.document = {
    documentElement: { lang: "en" },
    createElement: () => ({}),
  };
  globalThis.window = { addEventListener() {} };
  Object.assign(run, {
    $,
    getCraftJob: () => null,
    clearGameplayInput() {},
    resumeFromOverlay() {
      run.phase = "play";
    },
    writeSave: assert.fail,
  });
  createOmenPanel(run, { domain: "LeyLine" }, assert.fail, assert.fail);
  const before = JSON.stringify(run);
  for (let i = 0; i < 50; i++) {
    $("omenFree").onclick();
    assert.equal(run.phase, "paused");
    assert.ok($("omenBody").children.includes("Today's omen"));
    $("omenClose").onclick();
    assert.equal(JSON.stringify(run), before);
  }
});
