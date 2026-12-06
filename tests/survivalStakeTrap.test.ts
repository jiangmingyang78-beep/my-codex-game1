import assert from "node:assert/strict";
import { test } from "node:test";
import { createCombatEnemyAi } from "@/survival/combatEnemyAi.js";
import { SIZE, point } from "@/survival/config.js";
import { hearth } from "@/systems/survival/campProjects";

function facingCamp(tiles: number, built: boolean) {
  const camp = { x: 6, y: 16 };
  const center = point(camp.x, camp.y);
  const enemy = {
    _def: { faction: "wild", moveSpeedPxPerSec: 40 },
    phase: "chase",
    x: center.x + tiles * SIZE,
    y: center.y,
    hp: 5,
  };
  const survival = { age: 20 };
  const steps: number[] = [];
  const ai = createCombatEnemyAi({
    camp,
    chaseStep: {},
    clearCombatPath: () => false,
    survivalEnemyHooks: {
      moveBy: (_enemy: unknown, dx: number) => steps.push(Math.abs(dx)),
    },
    getState: () => ({
      player: { x: enemy.x - 24, y: enemy.y },
      survival,
      navigation: { senses: () => true },
    }),
    campProjectDone: (project: string) => built && project === "stakes",
    sacredWardAt: () => false,
    toriiAtEnemy: () => null,
    sparks: () => {},
    move: () => {},
    sound: () => {},
    hurtFromEnemy: () => {},
    strikeEnemy: () => {},
  });
  return { step: () => ai.enemyUpdate(enemy, 0.2), enemy, survival, steps };
}

test("Stake Trap slows and damages enemies inside both edges of the ring", () => {
  for (const tiles of [hearth.stakeInnerTiles, hearth.stakeOuterTiles]) {
    const probe = facingCamp(tiles, true);
    probe.step();
    assert.equal(probe.enemy.hp, 5 - hearth.stakeDamage);
    assert.ok(
      Math.abs(probe.steps[0] - 40 * 0.2 * hearth.stakeSpeedMult) < 1e-9,
    );
    probe.survival.age += hearth.stakeCooldownSec / 2;
    probe.step();
    assert.equal(probe.enemy.hp, 5 - hearth.stakeDamage);
    probe.survival.age += hearth.stakeCooldownSec / 2;
    probe.step();
    assert.equal(probe.enemy.hp, 5 - 2 * hearth.stakeDamage);
  }
});

test("Stake Trap has no effect off the ring or before construction", () => {
  for (const [tiles, built] of [
    [hearth.stakeInnerTiles - 0.1, true],
    [hearth.stakeOuterTiles + 0.1, true],
    [hearth.stakeInnerTiles, false],
  ] as const) {
    const probe = facingCamp(tiles, built);
    probe.step();
    assert.equal(probe.enemy.hp, 5);
    assert.equal(probe.steps[0], 8);
  }
});
