import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { installWorld, liveWorld } from "@/adapters/liveWorld";
import { INK_GESTURE_FX_SEC } from "@/features/ink/view/fx/inkBrushSweep";
import { PT } from "@/survival/particles.js";
import { createRendererFrame } from "@/survival/rendererFrame.js";
import { createSurvivalEntryFrame } from "@/survival/survivalEntryFrame.js";
import { createSurvivalEntryElements } from "@/survival/survivalEntryFeedback.js";

const cue = (type, x = 10, payload = {}) => ({ type, x, y: 20, payload });

function fixture() {
  const log = [];
  let current;
  const run = {
    clock: 25,
    elementMarks: { apply: (event) => log.push(["mark", event]) },
    get inkGestureMark() {
      return current;
    },
    set inkGestureMark(mark) {
      current = mark;
      log.push(["gesture", mark]);
    },
    sound: (name) => log.push(["sound", name]),
    sparks: (...args) => log.push(["sparks", ...args]),
    spawn: (...args) => log.push(["spawn", ...args]),
  };
  const { presentElements } = createSurvivalEntryElements(run);
  return { run, log, presentElements };
}

test("survival records each valid gesture before sounding it, including repeats", () => {
  const { log, run, presentElements } = fixture();
  const invalid = cue("Cue.Ink.Gesture", 10, { gesture: "slash" });
  const unknown = cue("unknown");
  assert.equal(presentElements([invalid, unknown]), undefined);
  assert.deepEqual(log.splice(0), [
    ["mark", invalid],
    ["mark", unknown],
  ]);
  const actions = [
    ["slash", "swing"],
    ["seal", "seal"],
    ["circle", "frost"],
    ["circle", "frost"],
  ];
  const events = actions.map(([gesture]) =>
    cue("Cue.Ink.Gesture", 10, { gesture, endX: 30, endY: 25, radius: 8 }),
  );
  run.clock = 42;
  presentElements(events);
  assert.deepEqual(
    log,
    events.flatMap((event, i) => [
      ["mark", event],
      ["gesture", { gesture: { x: 10, y: 20, ...event.payload }, age: 0 }],
      ["sound", actions[i][1]],
    ]),
  );
});

test("chemical sounds deduplicate by voice per call while every reaction emits its own sparks", () => {
  const { log, presentElements } = fixture();
  const freeze = cue("element.cue.flash_freeze");
  const form = cue("element.cue.crystal_form");
  const shatter = cue("element.cue.shatter");
  const polarity = cue("element.cue.polarity_shatter");
  const crack = cue("element.cue.crystal_break", 10, {
    towardX: 13,
    towardY: 16,
  });
  const sparks = (color, dx = 0, dy = 0) => [
    "sparks",
    10,
    20,
    color,
    5,
    "magic",
    dx,
    dy,
  ];
  presentElements([freeze, form, shatter, crack, polarity]);
  presentElements([shatter]);
  assert.deepEqual(log, [
    ["mark", freeze],
    ["sound", "materialIce"],
    sparks("#b6edff"),
    ["mark", form],
    ["sound", "materialCrystal"],
    sparks("#62cbd3"),
    ["mark", shatter],
    sparks("#91cbf0"),
    ["mark", crack],
    sparks("#aee6e8", 0.6, -0.8),
    ["mark", polarity],
    sparks("#f5f4e6"),
    ["mark", shatter],
    ["sound", "materialIce"],
    sparks("#91cbf0"),
  ]);
});

test("raw and chemical steam share four valid puffs per call, independent of marks and sound", () => {
  const { log, presentElements } = fixture();
  const invalid = cue("element.steam", null);
  const raw = cue("element.steam", 1);
  const custom = cue("element.steam", 2, { color: "#112233" });
  const dark = cue("element.cue.steam_burst", 3, { stage: 4 });
  const ordinary = cue("element.cue.steam_burst", 4);
  const excess = cue("element.steam", 5);
  const puff = (x, color) => [
    "spawn",
    PT.puff,
    x,
    20,
    1,
    0,
    0,
    9,
    0.55,
    color,
    "#9caeaf",
    1,
    3,
    0,
    1,
  ];
  presentElements([invalid, raw, custom, dark, ordinary, excess]);
  presentElements([ordinary]);
  assert.deepEqual(log, [
    ["mark", invalid],
    ["mark", raw],
    puff(1, "#cadbd9"),
    ["mark", custom],
    puff(2, "#112233"),
    ["mark", dark],
    ["sound", "chemistrySteam"],
    puff(3, "#f5f1df"),
    ["mark", ordinary],
    puff(4, "#dfebe4"),
    ["mark", excess],
    ["mark", ordinary],
    ["sound", "chemistrySteam"],
    puff(4, "#dfebe4"),
  ]);
});

test("steam at capacity still marks the tile and plays the first chemical sound", () => {
  const { log, presentElements } = fixture();
  const burst = cue("element.cue.steam_burst");
  presentElements(
    [1, 2, 3, 4].map((x) => cue("element.steam", x)).concat(burst),
  );
  assert.deepEqual(log.slice(8), [
    ["mark", burst],
    ["sound", "chemistrySteam"],
  ]);
});

const noop = () => {};

function markedFrame(t) {
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = noop;
  t.after(() => {
    if (raf) globalThis.requestAnimationFrame = raf;
    else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
  });
  const { run, presentElements } = fixture();
  const cast = () => presentElements([
    cue("Cue.Ink.Gesture", 10, { gesture: "slash", endX: 30, endY: 25, radius: 8 }),
  ]);
  Object.assign(run, {
    last: 1000, tick: 0, mode: "survival", phase: "play", hitStop: 0,
    effects: noop, update: noop, draw: noop, getCraftJob: noop,
    survivalViews: { step: noop }, survivalWind: { sync: noop },
    getContext: noop, getMix: noop, inkGestureFrame: () => 0.25,
  });
  cast();
  return { run, cast, ...createSurvivalEntryFrame(run) };
}

test("ink ages once through hit stop and expires in the pack at 660 ms or later", (t) => {
  const { run, frame, cast } = markedFrame(t);
  assert.equal(INK_GESTURE_FX_SEC, 0.66);
  run.hitStop = 0.05;
  run.update = () => assert.fail("hit stop should consume the update");
  frame(1020);
  assert.equal(run.inkGestureMark.age, 0.02);
  run.phase = "pack";
  for (let now = 1040; now <= 1640; now += 20) frame(now);
  frame(1659);
  assert.ok(Math.abs(run.inkGestureMark.age - 0.659) < 1e-12);
  // Isolate exact equality from accumulated floating-point rounding.
  run.inkGestureMark.age = 0.659;
  frame(1660);
  assert.equal(run.inkGestureMark, undefined);
  cast();
  run.inkGestureMark.age = 0.65;
  frame(1680);
  assert.equal(run.inkGestureMark, undefined);
});

test("suspension and world freeze discard elapsed time, and a recast starts at zero", (t) => {
  const { run, frame, cast } = markedFrame(t);
  const previous = liveWorld;
  const win = globalThis.window;
  globalThis.window = { addEventListener: noop };
  t.after(() => {
    installWorld(previous);
    if (win) globalThis.window = win;
    else Reflect.deleteProperty(globalThis, "window");
  });
  const world = { frozen: false };
  installWorld(world);
  frame(1020);
  run.runtimeSuspended = true;
  frame(2000);
  run.runtimeSuspended = false;
  frame(3000);
  assert.equal(run.inkGestureMark.age, 0.02);
  world.frozen = true;
  frame(4000);
  world.frozen = false;
  frame(5000);
  assert.equal(run.inkGestureMark.age, 0.02);
  const old = run.inkGestureMark;
  run.inkGestureFrame = () => {
    cast();
    return 1;
  };
  frame(5020);
  assert.equal(old.age, 0.04);
  assert.equal(run.inkGestureMark.age, 0);
});

test("redraws respect ink age and stop at expiry even with reduced motion", (t) => {
  const { run } = markedFrame(t);
  const strokes = [];
  const ctx = {
    save: noop, restore: noop, translate: noop, beginPath: noop,
    moveTo: noop, lineTo: noop, stroke() { strokes.push(this.globalAlpha); },
  };
  run.player = { x: 200, y: 120 };
  run.camera = {};
  const { draw } = createRendererFrame(
    {
      ctx, getState: () => run, getTerrainHelpers: () => ({}),
      unloadDistantChunks: noop, applyLighting: noop, drawParticles: noop, postProcess: noop,
    },
    { camSX: null },
    {
      rect: noop, tiles: noop, drawWorldScenery: noop, drawFrameActors: noop,
      drawImpactRings: noop, drawScreenEffects: noop,
    },
  );
  for (const reduced of [false, true]) {
    run.reducedMotion = reduced;
    for (const age of [0, 0.33, 0.659, 0.66, 0.7]) {
      run.inkGestureMark.age = age;
      for (const clock of [900, 0]) {
        run.clock = clock;
        strokes.length = 0;
        draw();
        assert.equal(run.inkGestureMark.age, age);
        if (age >= 0.66) assert.equal(strokes.length, 0);
        else assert.equal(strokes[0], reduced ? 0.73 : 1 - age / 0.66);
      }
    }
  }
  run.inkGestureMark = undefined;
  strokes.length = 0;
  draw();
  assert.equal(strokes.length, 0);
});

test("world activation clears the previous gesture before play resumes", () => {
  const source = readFileSync("src/frontend/src/survival/survivalEntryModeChange.js", "utf8");
  assert.match(source, /run\.activateWorld\([\s\S]*run\.inkGestureMark = undefined;/);
});
