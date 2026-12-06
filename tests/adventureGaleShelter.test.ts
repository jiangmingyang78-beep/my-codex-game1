import assert from "node:assert/strict";
import { test } from "node:test";
import { createRun, step } from "@/core/run";
import { createSystems } from "@/core/systems";
import { heldTorchRadius } from "@/systems/world/runLight";

test("the Ice Gorge gust pushes west outside relay light without shrinking the held torch", () => {
  const sys = createSystems();
  const relay = sys.world.objects.get("ice_gorge_relay");
  assert.ok(relay);
  for (const lit of [false, true]) {
    const state = createRun({ seed: 52, systems: sys });
    state.regionId = "ice_gorge";
    state.elapsedSec = 20;
    const y = relay.y + sys.world.tileSize;
    Object.assign(state.hero, {
      x: relay.x,
      y,
      light: 100,
      invulnerableSec: 10,
    });
    if (lit) state.changesByObjectId[relay.id] = { lit: true };

    const calm = step(state, { sec: 0.05 }, sys);
    assert.equal(state.hero.inFire, lit);
    assert.equal(state.hero.x, relay.x);
    assert.ok(!calm.some((event) => event.type === "env.gale_tick"));
    const calmRadius = heldTorchRadius(state, sys);

    state.elapsedSec = 21.5;
    const gust = step(state, { sec: 0.05 }, sys);
    assert.equal(state.hero.y, y);
    assert.equal(
      gust.some((event) => event.type === "env.gale_tick"),
      !lit,
    );
    if (lit) assert.equal(state.hero.x, relay.x);
    else assert.ok(state.hero.x < relay.x);
    assert.equal(heldTorchRadius(state, sys), calmRadius);
  }
});
