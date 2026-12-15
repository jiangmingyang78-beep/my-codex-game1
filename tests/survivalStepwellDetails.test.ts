import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalStepwellStatus } from "@/survival/survivalStepwellStatus.js";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("stepwell details show the passive radius and summer conditions", () => {
  const cell = { x: 6, y: 17 };
  const details = survivalWorldDetails(
    {
      survival: {
        plots: {},
        builds: { [survivalCellKey(cell.x, cell.y)]: "baoli_stepwell" },
        facilityStates: {},
      },
      dailyClock: { day: 1 },
      cultivatedAt: () => null,
      plans: { baoli_stepwell: { name: "Baoli Stepwell" } },
    },
    {},
  );
  assert.deepEqual(details.read({ cell }), {
    title: "Baoli Stepwell",
    rows: [
      ["Condition", "Intact"],
      ["Automatic refill", "Within 5 tiles · No tool needed"],
      ["Summer", "Cools nearby air and recharges a carried Frost Crystal."],
      ["Crystal recharge", "Available in summer"],
    ],
  });
});

test("existing enemy details preserve health, drops, and missing-target behavior", () => {
	const enemy = {
		hp: 2,
		max: 3,
		enemyId: "frost_crow",
		_def: { name: "Frost Crow Thrower" },
	};
	const details = survivalWorldDetails(
		{ enemies: [enemy], stockLabels: { feather: "Feather" } },
		{ enemyDrops: () => [{ id: "feather", count: 1, chance: 0.5 }] },
	);
	assert.deepEqual(details.read({ enemy }), {
		title: "Frost Crow Thrower",
		rows: [
			["Health", "2 / 3"],
			["Feather", "×1 · 50% drop chance"],
		],
	});
	assert.equal(details.read({ enemy: { ...enemy } }), null);
	enemy.hp = 0;
	assert.equal(details.read({ enemy }), null);
});

test("stepwell recharge describes possession, this well's exact range and full charge", () => {
  const id = survivalCellKey(6, 17);
  const run = {
    dailyClock: { day: 7 },
    player: { x: 24, y: 280 },
    survival: {
      stock: { frost_crystal: 0 },
      survivalCondition: { coldCharge: 0 },
    },
  };
  assert.equal(survivalStepwellStatus(run, id), "Carry a Frost Crystal");
  run.survival.stock.frost_crystal = 1;
  assert.equal(
    survivalStepwellStatus(run, id),
    "Recharging a carried Frost Crystal · 0%",
  );
  run.survival.survivalCondition.coldCharge = 36.8;
  assert.equal(survivalStepwellStatus(run, id), "Recharging a carried Frost Crystal · 36%");
  run.survival.survivalCondition.coldCharge = 99.9999;
  assert.equal(survivalStepwellStatus(run, id), "Recharging a carried Frost Crystal · 99%");
  run.player.x -= 0.125;
  assert.equal(survivalStepwellStatus(run, id), "Move within 5 tiles");
  run.player.x += 0.125;
  run.survival.survivalCondition.coldCharge = 100;
  assert.equal(survivalStepwellStatus(run, id), "Frost Crystal fully charged");
  run.dailyClock.day = 1;
  assert.equal(survivalStepwellStatus(run, id), "Available in summer");
});
