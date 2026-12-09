import assert from "node:assert/strict";
import test from "node:test";
import { tickMythGear } from "@/survival/mythGearRuntime.js";
import { toggleDiya } from "@/systems/myth/mythEquipment";
import { readMythState } from "@/systems/myth/mythState";

const warning = "Agni's Diya ran out of fuel. Use Homa Ghee to relight it.";

test("A ticking Diya announces only the lit to exhausted transition", () => {
  const messages: string[] = [];
  const survival = {
    stock: { agni_diya: 1, homa_ghee: 1 },
    age: 34,
    hunger: 100,
    myth: readMythState(),
  };
  const lamp = { lit: true, fuelSec: 0.5 };
  survival.myth.equipment = { agni_diya: lamp };
  const run = {
    survival,
    player: {},
    weatherMods: { weatherId: "clear" },
    worldCell: () => ({ x: 5, y: 16 }),
    say: (text: string) => messages.push(text),
  };
  tickMythGear(run, 34, 1, 0.25);
  assert.equal(lamp.fuelSec, 0.25);
  assert.deepEqual(messages, []);
  tickMythGear(run, 34, 1, 0.25);
  tickMythGear(run, 34, 1, 0.25);
  assert.deepEqual(lamp, { lit: false, fuelSec: 0 });
  assert.equal(survival.stock.homa_ghee, 1);
  assert.deepEqual(messages, [warning]);

  assert.equal(toggleDiya(survival), true);
  assert.equal(lamp.fuelSec, 90);
  assert.equal(survival.stock.homa_ghee, 0);
  assert.equal(toggleDiya(survival), false);
  tickMythGear(run, 34, 1, 100);
  assert.deepEqual(lamp, { lit: false, fuelSec: 90 });
  assert.deepEqual(messages, [warning]);
});
