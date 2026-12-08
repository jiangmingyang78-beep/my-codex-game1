import assert from "node:assert/strict";
import test from "node:test";
import { EVT } from "@/core/events";
import type { EnemyState, GameEvent } from "@/core/types";
import { currentWeapon, heroAttack } from "@/systems/combat/heroAttack";
import {
  addTestEnemy,
  createTestRun,
  getTestSystems,
} from "./fixtures/testFactories";

test("Carrying the Charcoal-Tempered Blade increases damage by two without bypassing a shield", () => {
  const sys = getTestSystems();
  const blade = sys.data.items.get("iron_blade");
  assert.match(
    blade?.description ?? "",
    /While carried, adds 2 attack damage\./,
  );
  const hero = { x: 264, y: 408, facingX: 1, facingY: 0 };
  const base = currentWeapon(createTestRun({ hero, inventory: {} }), sys);
  for (const { phase, dirX, change } of [
    { phase: "chase", dirX: -1, change: 0 },
    { phase: "chase", dirX: 1, change: 3 },
    { phase: "recovery", dirX: -1, change: 3 },
  ] satisfies { phase: EnemyState["phase"]; dirX: number; change: number }[]) {
    const run = createTestRun({
      systems: sys,
      hero,
      inventory: { iron_blade: 1 },
      enemiesById: {},
    });
    assert.equal(currentWeapon(run, sys).damage, base.damage + 2);
    assert.equal(currentWeapon(run, sys).rangeTiles, base.rangeTiles);
    const enemy = addTestEnemy(run, sys, "frost_shield_bearer", {
      x: hero.x + 12,
      y: hero.y,
      dirX,
      dirY: 0,
      phase,
    });
    const hp = enemy.hp;
    const events: GameEvent[] = [];
    assert.equal(heroAttack(run, sys, events), true);
    assert.equal(hp - enemy.hp, change);
    assert.equal(
      events.some(
        (event) =>
          event.type === EVT.blocked && event.payload.reason === "front_shield",
      ),
      change === 0,
    );
    assert.equal(run.inventory.iron_blade, 1);
  }
});
