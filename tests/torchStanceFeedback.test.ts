import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { step } from "@/core/run";
import { PLAYER, selectTarget } from "@/systems/combat/ecology";
import { heroAttack } from "@/systems/combat/heroAttack";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { tickSurvival } from "@/systems/survival";
import { tileNeighborhood } from "@/systems/world/elementGrid";
import { stepRunEnvironment } from "@/systems/world/runElements";
import { heldTorchRadius, syncRunLight } from "@/systems/world/runLight";
import {
  TORCH_FLARE,
  toggleTorchStance,
  torchStance,
} from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import { addTestEnemy } from "./fixtures/testFactories";
import { close, field } from "./fixtures/torchField";

test("flare toggles with one press, runs for three simulation seconds, and costs fuel in daylight", () => {
  const { state, sys } = field();
  const dt = sys.data.balance.clock.maxStepSec;
  const start = step(
    state,
    { sec: dt, input: { torchStancePressed: "flare" } },
    sys,
  );
  assert.equal(
    start.find((e) => e.type === EVT.torchStance)?.payload.stance,
    "flare",
  );
  close(torchStance(state).remainingSec, 3 - dt);
  const total = Math.round(TORCH_FLARE.durationSec / dt);
  for (let i = 1; i < total - 1; i++) step(state, { sec: dt }, sys);
  assert.equal(torchStance(state).stance, "flare");
  const finish = step(state, { sec: dt }, sys);
  assert.equal(
    finish.find((e) => e.type === EVT.torchStance)?.payload.stance,
    "normal",
  );
  close(state.hero.light, 40 - 3 * TORCH_FLARE.fuelPerSec);
  step(state, { sec: dt, input: { torchStancePressed: "flare" } }, sys);
  step(state, { sec: dt, input: { torchStancePressed: "flare" } }, sys);
  assert.equal(torchStance(state).stance, "normal");
});

test("dim halves the ordinary night drain, and flare stops when the torch empties", () => {
  const { state, events, sys } = field();
  state.phase = "night";
  toggleTorchStance(state, "dim", events);
  tickSurvival(state, sys, 1, events);
  const dimCost = 40 - state.hero.light;
  toggleTorchStance(state, "dim", events);
  const before = state.hero.light;
  tickSurvival(state, sys, 1, events);
  close(before - state.hero.light, 2 * dimCost);
  state.phase = "day";
  state.hero.light = 0.1;
  toggleTorchStance(state, "flare", events);
  tickSurvival(state, sys, 0.05, events);
  assert.equal(state.hero.light, 0);
  assert.equal(torchStance(state).stance, "normal");
  const count = events.length;
  toggleTorchStance(state, "flare", events);
  assert.deepEqual(events.slice(count), [
    {
      type: EVT.useRefused,
      x: state.hero.x,
      y: state.hero.y,
      payload: {
        reason: "empty_torch",
        message: "Refill the torch before flaring.",
      },
    },
  ]);
  assert.equal(torchStance(state).stance, "normal");
  state.hero.light = 10;
  toggleTorchStance(state, "flare", events);
  assert.equal(events.at(-1)?.type, EVT.torchStance);
  assert.equal(torchStance(state).stance, "flare");
  toggleTorchStance(state, "flare", events);
  createEternalRuntime(state);
  const after = events.length;
  toggleTorchStance(state, "dim", events);
  assert.equal(events.length, after);
  assert.equal(torchStance(state).stance, "normal");
});

test("stance moves the gameplay light and acquisition radius while the visual grid stays independent", () => {
  const { state, sys, size, events } = field();
  const def = sys.data.enemies.get("snow_weasel")!;
  const enemy = addTestEnemy(state, sys, def.id, {
    hp: 5,
    x: state.hero.x + 10 * size,
  });
  const baseline = heldTorchRadius(state, sys);
  assert.equal(selectTarget(state, sys, enemy, def), undefined);
  toggleTorchStance(state, "flare", events);
  close(heldTorchRadius(state, sys), baseline * 1.5);
  const actual = syncRunLight(state, sys);
  const visual = syncRunLight(state, sys, Math.round(baseline));
  assert.notEqual(visual, actual);
  assert.ok(
    actual.getLightLevel(state.hero.x + 3 * size, state.hero.y).block >
      visual.getLightLevel(state.hero.x + 3 * size, state.hero.y).block,
  );
  enemy.nextSense = 0;
  assert.equal(selectTarget(state, sys, enemy, def), state.hero);
  assert.equal(enemy.targetId, PLAYER);
  enemy.targetId = undefined;
  enemy.nextSense = 0;
  enemy.x = state.hero.x + 6 * size;
  toggleTorchStance(state, "dim", events);
  close(heldTorchRadius(state, sys), baseline * 0.6);
  assert.equal(selectTarget(state, sys, enemy, def), undefined);
  toggleTorchStance(state, "dim", events);
  enemy.nextSense = 0;
  assert.equal(selectTarget(state, sys, enemy, def), state.hero);
});

test("flare melts exactly the snowy tiles in the 3x3 footprint, without shattering thin ice", () => {
  const { state, sys, events, tx, ty, setTile } = field();
  for (const [dx, dy] of tileNeighborhood) setTile(tx + dx, ty + dy, TILE.snow);
  setTile(tx + 1, ty, TILE.ice);
  setTile(tx + 2, ty, TILE.snow);
  toggleTorchStance(state, "flare", events);
  stepRunEnvironment(state, sys, 0.05, events);
  assert.equal(state.elements.size, 8);
  assert.equal(state.elements.surfaceAt(tx - 1, ty - 1, false), "water");
  assert.equal(state.elements.surfaceAt(tx + 1, ty, true), "ice");
  assert.equal(state.elements.at(tx + 2, ty), undefined);
  const count = events.length;
  stepRunEnvironment(state, sys, 0.05, events);
  assert.equal(events.length, count);
});

test("flare hits burn susceptible enemies even with an empty terrain grid", () => {
  const { state, sys, events } = field();
  const wolf = addTestEnemy(state, sys, "ash_wolf", {
    hp: 10,
    x: state.hero.x + 15,
  });
  const wisp = addTestEnemy(state, sys, "ember_wisp", {
    hp: 10,
    x: state.hero.x + 16,
  });
  toggleTorchStance(state, "flare", events);
  assert.ok(heroAttack(state, sys, events));
  const wolfAfterHit = wolf.hp;
  const wispAfterHit = wisp.hp;
  assert.equal(state.elements.size, 0);
  assert.ok(wolf.thermal?.burnUntil);
  assert.equal(wisp.thermal, undefined);
  for (let i = 0; i < 8; i++) {
    stepRunEnvironment(state, sys, 0.25, events);
    state.elapsedSec += 0.25;
  }
  assert.equal(wolf.hp, wolfAfterHit - 2);
  assert.equal(wisp.hp, wispAfterHit);
});
