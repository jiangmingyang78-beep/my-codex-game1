import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { decodeAtlas } from "../../../shared/atlas";
import { pastWorld } from "../world";
import { noFacts, play } from "./bot.test-support";
import { openWorld, pastContent } from "./content";
import { createPastSim } from "./sim";
import { refreshStats } from "./stats";
import { newWeapon } from "./weapons";

const SEEDS = 100;
const LIMIT = 30 * 60;

/** Card 1.2 acceptance 3 runs on the real atlas world, not the open rectangle. */
function realWorld() {
  const bytes = readFileSync(new URL("../../../shared/data/atlas-6047.bin", import.meta.url));
  return pastWorld(
    decodeAtlas(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  );
}

it(`ends ${SEEDS} fleeing runs in defeat before 30 minutes on the real world`, () => {
  const sim = createPastSim({ content: pastContent, world: realWorld() });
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

it(`ends ${SEEDS} runs where the hero never leaves the camp fire`, () => {
  const sim = createPastSim({ content: pastContent, world: realWorld() });
  const lengths: number[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    // Standing at the camp: the fire burns down, and the late rise
    // ignores the light, so the camp is not safe forever.
    const { state } = play(sim, sim.create(seed, noFacts), LIMIT, () => null);
    expect(state.status, `seed ${seed}`).toBe("dead");
    lengths.push(state.time);
  }
  lengths.sort((a, b) => a - b);
  console.info(
    `camp bot run seconds: shortest ${lengths[0].toFixed(0)}, median ${lengths[SEEDS / 2].toFixed(0)}, longest ${lengths[SEEDS - 1].toFixed(0)}`,
  );
}, 600_000);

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
