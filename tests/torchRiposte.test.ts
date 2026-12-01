import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { step } from "@/core/run";
import type { GameEvent } from "@/core/types";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { CameraZoomPulse } from "@/game/world/cameraRig";
import { updateEnemies } from "@/systems/EnemyManager";
import { chillSpeed } from "@/systems/buffs";
import { PLAYER, selectTarget } from "@/systems/combat/ecology";
import { heroAttack } from "@/systems/combat/heroAttack";
import { tryArmRiposteOnMitigate } from "@/systems/combat/riposte";
import { RIPOSTE_BURST } from "@/systems/combat/riposteElements";
import { createEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { damageHero, tickSurvival } from "@/systems/survival";
import { ElementGrid, tileNeighborhood } from "@/systems/world/elementGrid";
import { runTerrain } from "@/systems/world/runTerrain";
import { stepRunEnvironment } from "@/systems/world/runElements";
import { heldTorchRadius, syncRunLight } from "@/systems/world/runLight";
import {
  TORCH_FLARE,
  toggleTorchStance,
  torchStance,
} from "@/systems/world/torchStance";
import { TILE } from "@/systems/world/worldTypes";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

function field() {
  const base = getTestSystems();
  const world = {
    ...base.world,
    getTileMeta: undefined,
    campfire: { x: 0, y: 0 },
    tiles: new Uint8Array(base.world.tiles.length).fill(TILE.path),
  };
  const sys = { ...base, world };
  const tx = 50;
  const ty = 25;
  const size = world.tileSize;
  const state = createTestRun({
    systems: sys,
    enemiesById: {},
    hero: {
      x: (tx + 0.5) * size,
      y: (ty + 0.5) * size,
      facingX: 1,
      facingY: 0,
      light: 40,
    },
  });
  const setTile = (x: number, y: number, tile: number) => {
    world.tiles[y * world.widthTiles + x] = tile;
  };
  const events: GameEvent[] = [];
  return { state, sys, tx, ty, size, setTile, events };
}

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
}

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
  assert.equal(events.length, count);
  createEternalRuntime(state);
  toggleTorchStance(state, "dim", events);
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

test("a buckler parry breaks base ice and frost once and damages and slows only nearby enemies", () => {
  const { state, sys, events, tx, ty, size, setTile } = field();
  setTile(tx, ty, TILE.ice);
  setTile(tx + 2, ty, TILE.ice);
  state.elements.freeze(tx - 1, ty + 1, runTerrain(state, sys), events);
  state.inventory.iron_buckler = 1;
  const enemy = addTestEnemy(state, sys, "ash_wolf", {
    hp: 10,
    x: state.hero.x + 12,
  });
  const far = addTestEnemy(state, sys, "ash_wolf", {
    hp: 10,
    x: state.hero.x + 3 * size,
  });
  assert.equal(damageHero(state, sys, 1, events, enemy.enemyId, enemy), false);
  const arm = events.find((e) => e.type === EVT.COMBAT_RIPOSTE_ARMED);
  assert.deepEqual(arm?.payload.elements, ["ice"]);
  assert.equal(state.elements.surfaceAt(tx, ty, true), "water");
  assert.equal(state.elements.surfaceAt(tx - 1, ty + 1, false), "water");
  assert.equal(state.elements.surfaceAt(tx + 2, ty, true), "ice");
  assert.equal(enemy.hp, 10 - RIPOSTE_BURST.ice.damage);
  assert.equal(chillSpeed(enemy, state.elapsedSec), 0.5);
  assert.equal(enemy.blindUntil, undefined);
  assert.equal(far.hp, 10);
  assert.equal(
    tryArmRiposteOnMitigate(state, "dash_iframe", events, enemy, sys),
    false,
  );
  assert.equal(enemy.hp, 8);
});

test("mixed scorched ground and meltwater knock back, burn, and suspend a nearby windup", () => {
  const { state, sys, events, tx, ty, size } = field();
  state.elements = ElementGrid.restore(
    [
      [tx, ty, 4, 0, 0],
      [tx + 1, ty, 0, 1, 0],
    ],
    size,
    123,
  );
  const enemy = addTestEnemy(state, sys, "ash_wolf", {
    x: state.hero.x + 15,
    phase: "windup",
    phaseSec: 0,
    aimX: state.hero.x,
    aimY: state.hero.y,
    targetId: PLAYER,
  });
  tryArmRiposteOnMitigate(state, "dash_iframe", events, enemy, sys);
  assert.deepEqual(
    events.find((e) => e.type === EVT.COMBAT_RIPOSTE_ARMED)?.payload.elements,
    ["scorched", "water"],
  );
  assert.equal(enemy.knockbackVx, RIPOSTE_BURST.scorched.knockbackSpeed);
  assert.ok(enemy.thermal?.burnUntil);
  assert.equal(enemy.phase, "recovery");
  assert.equal(enemy.aimX, undefined);
  assert.equal(enemy.blindUntil, RIPOSTE_BURST.water.blindSec);
  const startX = enemy.x;
  updateEnemies(state, sys, 0.05, events);
  assert.ok(enemy.x > startX);
  assert.equal(enemy.phase, "recovery");
  assert.equal(state.projectiles.length, 0);
  state.elapsedSec += RIPOSTE_BURST.water.blindSec;
  updateEnemies(state, sys, 0.05, events);
  assert.equal(enemy.blindUntil, undefined);
  assert.notEqual(enemy.phase, "recovery");
});

test("perfect parry routes one clang and each element through the feedback bus", () => {
  const audio: string[] = [];
  const effects: { type: string }[] = [];
  const impacts: unknown[][] = [];
  const juice = new JuiceBus(
    {
      triggerImpact: (...args) => {
        impacts.push(args);
      },
    },
    (event) => effects.push(event),
    (name) => audio.push(name),
  );
  juice.playEventSound("riposte_arm", {
    type: EVT.COMBAT_RIPOSTE_ARMED,
    x: 1,
    y: 2,
    payload: { elements: ["ice", "scorched", "water"] },
  });
  assert.deepEqual(audio, ["riposteClang", "iceShatter", "torchFlare"]);
  assert.deepEqual(
    effects.map((event) => event.type),
    [EVT.collected, EVT.hit, "element.steam"],
  );
  assert.equal(impacts.length, 1);
  assert.equal(impacts[0][0], 60);
  assert.equal(impacts[0][2], 0.06);
  assert.equal(impacts[0][3], true);
});

test("camera rig applies the 1.06x zoom immediately and returns to the resized baseline", () => {
  const camera = {
    zoom: 3,
    setZoom(zoom: number) {
      this.zoom = zoom;
    },
  };
  const pulse = new CameraZoomPulse(
    camera as unknown as ConstructorParameters<typeof CameraZoomPulse>[0],
  );
  pulse.trigger(0.06, true);
  close(camera.zoom, 3.18);
  assert.equal(pulse.baseZoom, 3);
  pulse.update(32);
  assert.ok(camera.zoom < 3.18);
  camera.setZoom(4);
  pulse.update(160);
  assert.equal(camera.zoom, 4);
});
