import assert from "node:assert/strict";
import test from "node:test";
import { PT } from "@/survival/particles.js";
import { createSurvivalEntryElements } from "@/survival/survivalEntryFeedback.js";

const cue = (type, x = 10, payload = {}) => ({ type, x, y: 20, payload });

function fixture() {
  const log = [];
  const run = {
    clock: 25,
    elementMarks: { apply: (event) => log.push(["mark", event]) },
    set inkGestureMark(mark) {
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
      ["gesture", { gesture: { x: 10, y: 20, ...event.payload }, begin: 42 }],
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
