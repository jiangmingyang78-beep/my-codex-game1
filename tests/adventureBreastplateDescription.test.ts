import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import { heroMaxHp } from "@/systems/itemEffects";
import { damageHero } from "@/systems/survival";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Breastplate reduces enemy hits but not hunger, darkness, or burning", () => {
  const sys = getTestSystems();
  const armor = sys.data.items.get("iron_armor");
  assert.match(armor?.description ?? "", /reduces enemy damage by 1/);
  assert.match(
    armor?.description ?? "",
    /No protection from hunger, darkness, or burning/,
  );
  for (const inventory of [{}, { iron_armor: 1 }]) {
    const equipped = Boolean(inventory.iron_armor);
    for (const [cause, incoming, expected] of [
      ["ash_wolf", 2, equipped ? 1 : 2],
      ["ash_wolf", 1, 1],
      ["hunger", 2, 2],
      ["darkness", 2, 2],
      ["burn", 2, 2],
    ] as const) {
      const run = createTestRun({ systems: sys, inventory, hero: { hp: 6 } });
      assert.equal(
        heroMaxHp(sys.data, run.inventory, run.heroId),
        equipped ? 8 : 6,
      );
      const events: GameEvent[] = [];
      assert.equal(damageHero(run, sys, incoming, events, cause), true, cause);
      assert.equal(run.hero.hp, 6 - expected, cause);
      assert.equal(
        events.find((e) => e.type === EVT.hit)?.payload.amount,
        expected,
      );
    }
  }
});
