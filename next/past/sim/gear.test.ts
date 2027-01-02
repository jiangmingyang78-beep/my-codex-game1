import { describe, expect, it } from "vitest";
import { noFacts, STEP } from "./combat/bot.test-support";
import { openWorld, pastContent } from "./combat/content";
import type { Ctx } from "./combat/context";
import { damageEnemy, hurtHero } from "./combat/damage";
import { Grid } from "./combat/grid";
import { fireRadius, inLight } from "./combat/light";
import { createPastSim } from "./combat/sim";
import { spawnEnemy } from "./combat/spawn";
import { weaponParams } from "./combat/stats";
import type { Bonus, PastContent, PastState } from "./combat/types";
import {
  addBonus,
  GEAR_ITEMS,
  gearBonus,
  gearItem,
  setLoadoutMode,
  toggleGear,
} from "./gear";
import { learningBonus } from "./learning";

/** No timeline and no bosses, so a test controls what is on the field. */
const quiet: PastContent = {
  ...pastContent,
  timeline: {
    ...pastContent.timeline,
    events: [],
    bosses: { ...pastContent.timeline.bosses, first: 1e9 },
  },
};

function setup(bonus: Bonus = {}) {
  const world = openWorld();
  const sim = createPastSim({ content: quiet, world, bonus });
  const state = sim.create(1, noFacts);
  const ctx: Ctx = { content: quiet, world, grid: new Grid(world.width, world.height), state };
  return { sim, state, ctx };
}

/** A fresh run carrying only `id`, beside a control run with no gear. */
function withGear(id: string) {
  return { gear: setup(gearBonus([id])), plain: setup() };
}

describe("gear data", () => {
  it("has the 9 Eternal items, 2 weapons and 7 gear, with names and descriptions", () => {
    expect(GEAR_ITEMS.map((item) => item.id)).toEqual([
      "iron_spear", "iron_blade", "fur_cloak", "iron_armor", "iron_helm",
      "iron_boots", "iron_buckler", "lantern", "ember_lantern",
    ]);
    expect(GEAR_ITEMS.filter((item) => item.kind === "weapon")).toHaveLength(2);
    expect(GEAR_ITEMS.filter((item) => item.kind === "gear")).toHaveLength(7);
    for (const item of GEAR_ITEMS) {
      expect(item.name.length, item.id).toBeGreaterThan(0);
      expect(item.description.length, item.id).toBeGreaterThan(0);
      expect(Object.keys(item.bonus).length, item.id).toBeGreaterThan(0);
    }
  });

  it("gear adds to what has been learned", () => {
    const learned = learningBonus([
      {
        key: "past:learn:skill:attack:5",
        at: 1,
        v: 1,
        seq: 1,
        worldId: "0123456789abcdef0123456789abcdef",
        body: { type: "past.knowledge_found", knowledgeId: "skill:attack:5" },
      },
    ]);
    const { state } = setup(addBonus(learned, gearBonus(["iron_blade"])));
    // Base attack 1, +50% learned, +200% blade.
    expect(state.stats.attack).toBeCloseTo(3.5);
  });
});

describe("each item in the sim", () => {
  it("iron_spear: attack +100%, area +25%", () => {
    const { gear, plain } = withGear("iron_spear");
    expect(gear.state.stats.attack).toBeCloseTo(plain.state.stats.attack * 2);
    expect(gear.state.stats.area).toBeCloseTo(plain.state.stats.area * 1.25);
    // The starting weapon hits twice as hard and reaches wider.
    const hit = (run: typeof gear) => {
      const enemy = spawnEnemy(run.ctx, "ice_ram", {
        x: run.state.hero.x + 100,
        y: run.state.hero.y,
      })!;
      const params = weaponParams(quiet, run.state, run.state.weapons[0]);
      damageEnemy(run.ctx, enemy, params.damage, 0, run.state.hero.x, run.state.hero.y);
      return { lost: enemy.maxHp - enemy.hp, area: params.area };
    };
    const geared = hit(gear);
    const bare = hit(plain);
    expect(geared.lost).toBeCloseTo(bare.lost * 2);
    expect(geared.area).toBeCloseTo((bare.area ?? 0) * 1.25);
  });

  it("iron_blade: attack +200%", () => {
    const { gear, plain } = withGear("iron_blade");
    expect(gear.state.stats.attack).toBeCloseTo(plain.state.stats.attack * 3);
    const params = weaponParams(quiet, gear.state, gear.state.weapons[0]);
    const bare = weaponParams(quiet, plain.state, plain.state.weapons[0]);
    expect(params.damage).toBeCloseTo(bare.damage * 3);
  });

  it("fur_cloak: health +50%", () => {
    const { gear, plain } = withGear("fur_cloak");
    expect(gear.state.hero.maxHp).toBeCloseTo(plain.state.hero.maxHp * 1.5);
    expect(gear.state.hero.hp).toBe(gear.state.hero.maxHp);
  });

  it("iron_armor: health +33%, resistance +25%", () => {
    const { gear, plain } = withGear("iron_armor");
    expect(gear.state.hero.maxHp).toBeCloseTo(plain.state.hero.maxHp * (4 / 3));
    expect(gear.state.stats.resistance).toBeCloseTo(plain.state.stats.resistance + 0.25);
    hurtHero(gear.ctx, 100);
    hurtHero(plain.ctx, 100);
    // Base resistance 0.1: the plain hero loses 90, the armoured one 65.
    expect(plain.state.hero.maxHp - plain.state.hero.hp).toBeCloseTo(90);
    expect(gear.state.hero.maxHp - gear.state.hero.hp).toBeCloseTo(65);
  });

  it("iron_helm: health +33%, 0.25 s more invulnerability after a hit", () => {
    const { gear, plain } = withGear("iron_helm");
    expect(gear.state.hero.maxHp).toBeCloseTo(plain.state.hero.maxHp * (4 / 3));
    hurtHero(gear.ctx, 10);
    hurtHero(plain.ctx, 10);
    expect(plain.state.hero.iframes).toBeCloseTo(quiet.rules.hero.iframes);
    expect(gear.state.hero.iframes).toBeCloseTo(quiet.rules.hero.iframes + 0.25);
    // Half a second later the plain hero can be hurt again; the
    // helmed hero still cannot.
    for (let i = 0; i < 16; i++) {
      gear.sim.step(gear.state, [], STEP);
      plain.sim.step(plain.state, [], STEP);
    }
    const gearHp = gear.state.hero.hp;
    const plainHp = plain.state.hero.hp;
    hurtHero(gear.ctx, 10);
    hurtHero(plain.ctx, 10);
    expect(gear.state.hero.hp).toBe(gearHp);
    expect(plain.state.hero.hp).toBeLessThan(plainHp);
  });

  it("iron_boots: speed +10%", () => {
    const { gear, plain } = withGear("iron_boots");
    expect(gear.state.stats.speed).toBeCloseTo(plain.state.stats.speed * 1.1);
    const start = gear.state.hero.x;
    const plainStart = plain.state.hero.x;
    for (let i = 0; i < 30; i++) {
      gear.sim.step(gear.state, [{ type: "move", x: 1, y: 0 }], STEP);
      plain.sim.step(plain.state, [{ type: "move", x: 1, y: 0 }], STEP);
    }
    expect(gear.state.hero.x - start).toBeCloseTo((plain.state.hero.x - plainStart) * 1.1, 0);
  });

  it("iron_buckler: blocks one hit every 14 s", () => {
    const { gear, plain } = withGear("iron_buckler");
    hurtHero(gear.ctx, 50);
    expect(gear.state.hero.hp).toBe(gear.state.hero.maxHp);
    expect(gear.state.events).toContainEqual({ type: "blocked" });
    expect(gear.state.hero.blockIn).toBeCloseTo(14);
    hurtHero(plain.ctx, 50);
    expect(plain.state.hero.hp).toBeLessThan(plain.state.hero.maxHp);
    // The next hit inside the interval lands; after 14 s one is
    // blocked again.
    gear.state.hero.iframes = 0;
    hurtHero(gear.ctx, 50);
    expect(gear.state.hero.hp).toBeLessThan(gear.state.hero.maxHp);
    gear.state.hero.hp = gear.state.hero.maxHp;
    gear.state.hero.iframes = 0;
    for (let i = 0; i < 14 * 30 + 1; i++) gear.sim.step(gear.state, [], STEP);
    gear.state.hero.iframes = 0;
    hurtHero(gear.ctx, 50);
    expect(gear.state.hero.hp).toBe(gear.state.hero.maxHp);
  });

  it("lantern: fires burn fuel 25% slower", () => {
    const { gear, plain } = withGear("lantern");
    const seconds = 30;
    for (let i = 0; i < seconds * 30; i++) {
      gear.sim.step(gear.state, [], STEP);
      plain.sim.step(plain.state, [], STEP);
    }
    const burned = (state: PastState) => quiet.light.startFuel - state.fires[0].fuel;
    expect(burned(plain.state)).toBeCloseTo(quiet.light.burnPerSecond * seconds, 1);
    expect(burned(gear.state)).toBeCloseTo(burned(plain.state) * 0.75, 1);
  });

  it("ember_lantern: fire light 35% wider, fuel burns 25% slower", () => {
    const { gear, plain } = withGear("ember_lantern");
    const light = quiet.light;
    const camp = gear.state.fires[0];
    expect(fireRadius(light, camp, gear.state.bonus)).toBeCloseTo(
      fireRadius(light, plain.state.fires[0]) * 1.35,
    );
    // A point beyond the plain light but inside the wider one.
    const x = camp.x + light.maxRadius * 1.2;
    expect(inLight(gear.state, light, x, camp.y)).toBe(true);
    expect(inLight(plain.state, light, x, camp.y)).toBe(false);
    for (let i = 0; i < 30 * 30; i++) {
      gear.sim.step(gear.state, [], STEP);
      plain.sim.step(plain.state, [], STEP);
    }
    const burned = (state: PastState) => light.startFuel - state.fires[0].fuel;
    expect(burned(gear.state)).toBeCloseTo(burned(plain.state) * 0.75, 1);
  });
});

describe("loadout modes", () => {
  it("Standard allows at most 1 weapon and 2 pieces of gear", () => {
    let selected: string[] = [];
    selected = toggleGear(selected, "standard", "iron_spear").selected;
    // Taking the other weapon puts the first one back.
    selected = toggleGear(selected, "standard", "iron_blade").selected;
    expect(selected).toEqual(["iron_blade"]);
    selected = toggleGear(selected, "standard", "fur_cloak").selected;
    selected = toggleGear(selected, "standard", "iron_boots").selected;
    const refused = toggleGear(selected, "standard", "lantern");
    expect(refused.selected).toEqual(selected);
    expect(refused.message).toContain("2 pieces of gear");
    // Putting one back frees the place.
    selected = toggleGear(selected, "standard", "fur_cloak").selected;
    selected = toggleGear(selected, "standard", "lantern").selected;
    expect(selected).toContain("lantern");
  });

  it("Free allows any number, including both weapons and all gear", () => {
    let selected: string[] = [];
    for (const item of GEAR_ITEMS) {
      const result = toggleGear(selected, "free", item.id);
      expect(result.message).toBeUndefined();
      selected = result.selected;
    }
    expect(selected).toHaveLength(9);
    const bonus = gearBonus(selected);
    // Both lanterns: fuel burns half as fast; shares add up.
    expect(bonus.fuelBurn).toBeCloseTo(-0.5);
    expect(bonus.attack).toBeCloseTo(3);
  });

  it("switching to Standard drops the extras, earlier items win", () => {
    const all = GEAR_ITEMS.map((item) => item.id);
    expect(setLoadoutMode(all, "standard")).toEqual(["iron_spear", "fur_cloak", "iron_armor"]);
    expect(setLoadoutMode(all, "free")).toEqual(all);
    // A later selection still trims by list order, not pick order.
    expect(setLoadoutMode(["lantern", "iron_boots", "fur_cloak", "iron_blade"], "standard"))
      .toEqual(["iron_blade", "fur_cloak", "iron_boots"]);
  });

  it("unknown gear is an error, not a silent no-op", () => {
    expect(() => toggleGear([], "free", "deer_antler")).toThrow(/unknown gear/);
    expect(() => gearItem("deer_antler")).toThrow(/unknown gear/);
  });
});
