import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeAtlas } from "../../../shared/atlas";
import { noFacts, STEP } from "./bot.test-support";
import { pastContent } from "./content";
import { fireRadius, inLight } from "./light";
import { createPastSim } from "./sim";
import { pastWorld } from "../world";

function realWorld() {
  const bytes = readFileSync(new URL("../../../shared/data/atlas-6047.bin", import.meta.url));
  return pastWorld(
    decodeAtlas(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  );
}

describe("fire light", () => {
  it("radius shrinks as fuel burns and goes out at zero", () => {
    const sim = createPastSim({ content: pastContent, world: realWorld() });
    const state = sim.create(1, noFacts);
    const light = pastContent.light;
    const camp = state.fires[0];
    expect(fireRadius(light, camp)).toBe(light.maxRadius);
    expect(inLight(state, light, camp.x, camp.y)).toBe(true);
    camp.fuel = light.maxFuel / 2;
    expect(fireRadius(light, camp)).toBe((light.maxRadius + light.minRadius) / 2);
    camp.fuel = 0;
    state.fires[1].fuel = 0;
    expect(inLight(state, light, camp.x, camp.y)).toBe(false);
  });

  it("carried wood feeds a fire the hero reaches, overflow stays carried", () => {
    const sim = createPastSim({ content: pastContent, world: realWorld() });
    const state = sim.create(1, noFacts);
    const light = pastContent.light;
    state.fires[0].fuel = light.maxFuel - light.woodFuel;
    state.wood = 3;
    sim.step(state, [], STEP);
    expect(state.wood).toBe(2);
    expect(state.fires[0].fuel).toBeGreaterThan(light.maxFuel - 1);
    expect(state.events.some((event) => event.type === "feed")).toBe(true);
  });

  it("wood drops are picked up as carried wood", () => {
    const sim = createPastSim({ content: pastContent, world: realWorld() });
    const state = sim.create(1, noFacts);
    state.gems.push({ kind: "wood", x: state.hero.x, y: state.hero.y, value: 1, pulled: false });
    sim.step(state, [], STEP);
    expect(state.wood).toBe(1);
  });

  /**
   * Acceptance 2. Same seeds, same policy, only the standing place
   * differs: a fixed-position bot that never moves and always takes
   * the first upgrade card. Inside stands at the camp fire; outside
   * stands 320 px east of it, beyond the 240 px light, on the same
   * local ground. Experience is total gained (xpEarned), damage is
   * summed hurt events over the same 60 seconds. Totals over five
   * seeds (card 1.3): on one seed the inside hero can fall early and
   * stop taking damage, which inverts the single-seed comparison
   * even though the light rule holds in aggregate.
   */
  it("60 seconds outside the light pays more and hurts more than inside", () => {
    const world = realWorld();
    const run = (dx: number) => {
      let xp = 0;
      let damage = 0;
      let felled = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const sim = createPastSim({ content: pastContent, world });
        const state = sim.create(seed, noFacts);
        state.hero.x += dx;
        expect(world.blocked(state.hero.x, state.hero.y)).toBe(false);
        while (state.status !== "dead" && state.time < 60) {
          const command =
            state.status === "choosing" ? { type: "choose" as const, index: 0 } : null;
          sim.step(state, command ? [command] : [], STEP);
          for (const event of state.events) if (event.type === "hurt") damage += event.amount;
        }
        xp += state.xpEarned;
        felled += state.felled;
      }
      return { xp, damage, felled };
    };
    const inside = run(0);
    const outside = run(320);
    console.info(
      `light 60s: inside xp ${inside.xp.toFixed(1)} damage ${inside.damage.toFixed(1)} felled ${inside.felled}; ` +
        `outside xp ${outside.xp.toFixed(1)} damage ${outside.damage.toFixed(1)} felled ${outside.felled}`,
    );
    expect(outside.xp).toBeGreaterThan(inside.xp);
    expect(outside.damage).toBeGreaterThan(inside.damage);
  }, 120_000);
});
