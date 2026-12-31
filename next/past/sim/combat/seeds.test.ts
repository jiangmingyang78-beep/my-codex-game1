import { expect, it } from "vitest";
import { noFacts, play } from "./bot.test-support";
import { openWorld, pastContent } from "./content";
import { createPastSim } from "./sim";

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
