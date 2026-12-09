import assert from "node:assert/strict";
import test from "node:test";
import { activateMythTool } from "@/survival/mythGearRuntime.js";
import { saveRetryHelp } from "@/survival/saveWarning.js";
import { readMythState } from "@/systems/myth/mythState";

for (const count of [0, 1, 2]) {
  test(`Vajra reaches ${count} actual targets without changing the charge or range`, () => {
    const messages: string[] = [];
    const effects: number[][] = [];
    const actions: unknown[][] = [];
    const rod = { charges: 2 };
    const survival = { stock: { vajra_rod: 1 }, myth: readMythState() };
    survival.myth.equipment = { vajra_rod: rod };
    const alive = (x: number, hp = 10) => ({
      x,
      y: 80,
      hp,
      stun: 0,
      exposed: 0,
    });
    const allowed = [alive(95), alive(16)].slice(0, count);
    const excluded = [alive(145), alive(80), alive(89, 0)];
    let saves = 0;
    const run = {
      survival,
      player: { x: 80, y: 80, dx: 1, dy: 0, cooldown: 0 },
      enemies: [...allowed, ...excluded],
      heldQuickItem: () => ({ key: "vajra_rod" }),
      startAction: (...args: unknown[]) => actions.push(args),
      strikeEnemy: (
        e: ReturnType<typeof alive>,
        dmg: number,
        dx: number,
        dy: number,
      ) => {
        effects.push([e.x, dmg, dx, dy]);
      },
      sparks: () => {},
      writeSave: () => {
        saves++;
        return count !== 0;
      },
      say: (message: string) => messages.push(message),
    };
    assert.equal(activateMythTool(run, "vajra_rod", { x: 5, y: 5 }), true);
    assert.equal(rod.charges, 1);
    assert.equal(saves, 1);
    assert.equal(run.player.cooldown, 0.55);
    assert.deepEqual(actions, [["attack", 0.22, 1, 0]]);
    assert.deepEqual(
      effects,
      [
        [95, 6, 1, 0],
        [16, 6, -1, 0],
      ].slice(0, count),
    );
    assert.ok(allowed.every((e) => e.exposed === 1.25 && e.stun === 0.5));
    assert.ok(excluded.every((e) => e.exposed === 0 && e.stun === 0));
    const outcome = [
      `No enemies in range. ${saveRetryHelp}`,
      "Arc reached 1 enemy.",
      "Arc reached 2 enemies.",
    ][count];
    assert.deepEqual(messages, [`Vajra Rod spent 1 charge. ${outcome}`]);
  });
}
