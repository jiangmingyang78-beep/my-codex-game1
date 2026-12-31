import { expect, it } from "vitest";
import { noFacts, play } from "./bot.test-support";
import { openWorld, pastContent } from "./content";
import { createPastSim } from "./sim";
import { refreshStats } from "./stats";
import { newWeapon } from "./weapons";

const SEEDS = 100;
const LIMIT = 30 * 60;

it(`ends ${SEEDS} fleeing runs in defeat before 30 minutes`, () => {
  const sim = createPastSim({ content: pastContent, world: openWorld() });
  const lengths: number[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { state } = play(sim, sim.create(seed, noFacts), LIMIT);
    expect(state.status, `seed ${seed}`).toBe("dead");
    lengths.push(state.time);
  }
  lengths.sort((a, b) => a - b);
  console.info(
    `fleeing bot run seconds: shortest ${lengths[0].toFixed(0)}, median ${lengths[SEEDS / 2].toFixed(0)}, longest ${lengths[SEEDS - 1].toFixed(0)}`,
  );
}, 600_000);

it("ends a run where the hero stands still", () => {
  const sim = createPastSim({ content: pastContent, world: openWorld() });
  for (let seed = 1; seed <= 10; seed++) {
    expect(play(sim, sim.create(seed, noFacts), LIMIT, () => null).state.status).toBe("dead");
  }
}, 120_000);

it("ends a run with every weapon and passive maxed before 30 minutes", () => {
  const sim = createPastSim({ content: pastContent, world: openWorld() });
  const { weapons, passives } = pastContent;
  for (const seed of [1, 2]) {
    const state = sim.create(seed, noFacts);
    state.weapons = Object.keys(weapons).map((id) => newWeapon(id, weapons[id].levels.length));
    state.passives = Object.keys(passives).map((id) => ({ id, level: passives[id].levels.length }));
    refreshStats(pastContent, state);
    play(sim, state, LIMIT);
    expect(state.status, `seed ${seed}`).toBe("dead");
    // A run that ends before the late phase never exercises the post-900 s escalation.
    expect(state.time, `seed ${seed}`).toBeGreaterThan(900);
    expect(state.time, `seed ${seed}`).toBeLessThan(LIMIT);
    console.info(`maxed loadout, seed ${seed}: fell at ${state.time.toFixed(0)} s`);
  }
}, 600_000);
