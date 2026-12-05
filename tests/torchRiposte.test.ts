import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import { JuiceBus } from "@/game/feedback/juiceBus";
import { CameraZoomPulse } from "@/game/world/cameraRig";
import { updateEnemies } from "@/systems/EnemyManager";
import { chillSpeed } from "@/systems/buffs";
import { PLAYER } from "@/systems/combat/ecology";
import { tryArmRiposteOnMitigate } from "@/systems/combat/riposte";
import { RIPOSTE_BURST } from "@/systems/combat/riposteElements";
import { damageHero } from "@/systems/survival";
import { ElementGrid } from "@/systems/world/elementGrid";
import { runTerrain } from "@/systems/world/runTerrain";
import { TILE } from "@/systems/world/worldTypes";
import { addTestEnemy } from "./fixtures/testFactories";
import { close, field } from "./fixtures/torchField";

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
