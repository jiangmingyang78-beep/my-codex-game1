import { describe, expect, it } from "vitest";
import { noFacts, STEP } from "./bot.test-support";
import { openWorld, pastContent } from "./content";
import type { Ctx } from "./context";
import { damageEnemy } from "./damage";
import { Grid } from "./grid";
import { createPastSim } from "./sim";
import { spawnEnemy } from "./spawn";
import type { DropId, Enemy, PastContent, PastState } from "./types";

/**
 * Card 1.3 acceptance 1 and 2: one test per table row, driving the
 * real sim. Each shows the behaviour against a control where the
 * visible reason is absent, then the drop spawning and its pickup
 * effect. No timeline, so the test controls the field; the hero has
 * no weapons and cannot fall, so only the creature rule moves things.
 */
const quiet: PastContent = {
  ...pastContent,
  timeline: {
    ...pastContent.timeline,
    events: [],
    bosses: { ...pastContent.timeline.bosses, first: 1e9 },
  },
};

function setup(content: PastContent = quiet) {
  const world = openWorld();
  const sim = createPastSim({ content, world });
  const state = sim.create(1, noFacts);
  state.weapons = [];
  state.hero.hp = state.hero.maxHp = 1e9;
  const ctx: Ctx = { content, world, grid: new Grid(world.width, world.height), state };
  return { sim, state, ctx };
}

function place(ctx: Ctx, type: string, dx: number, dy = 0): Enemy {
  const { hero } = ctx.state;
  return spawnEnemy(ctx, type, { x: hero.x + dx, y: hero.y + dy })!;
}

function run(
  sim: ReturnType<typeof createPastSim>,
  state: PastState,
  seconds: number,
  each?: () => void,
): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    sim.step(state, [], STEP);
    each?.();
  }
}

function distToHero(state: PastState, enemy: Enemy): number {
  return Math.hypot(enemy.x - state.hero.x, enemy.y - state.hero.y);
}

/**
 * Kills the creature, checks its table drop is on the ground, then
 * walks the pickup through the real magnet/effect code by putting the
 * drop at the hero (in the camp light, so experience is unmultiplied)
 * and stepping. Returns the measured effect.
 */
function killAndPickUp(
  sim: ReturnType<typeof createPastSim>,
  state: PastState,
  ctx: Ctx,
  enemy: Enemy,
  drop: DropId,
): { healed: number; xp: number; charcoal: number } {
  damageEnemy(ctx, enemy, 1e12, 0, enemy.x, enemy.y);
  expect(enemy.dead).toBe(true);
  const gem = state.gems.find((g) => g.kind === drop);
  expect(gem, `${enemy.type} should drop ${drop}`).toBeDefined();
  state.gems = [gem!];
  gem!.x = state.hero.x;
  gem!.y = state.hero.y;
  state.hero.maxHp = 120;
  state.hero.hp = 70;
  const before = { hp: state.hero.hp, xp: state.xpEarned, charcoal: state.charcoal };
  run(sim, state, 0.5);
  expect(state.gems).toHaveLength(0);
  return {
    healed: state.hero.hp - before.hp,
    xp: state.xpEarned - before.xp,
    charcoal: state.charcoal - before.charcoal,
  };
}

describe("creatures and loot (card 1.3)", () => {
  it("snow_weasel flees when badly hurt and drops raw_meat that heals", () => {
    const control = setup();
    const bold = place(control.ctx, "snow_weasel", 200);
    run(control.sim, control.state, 1);
    expect(distToHero(control.state, bold)).toBeLessThan(170);

    const { sim, state, ctx } = setup();
    const weasel = place(ctx, "snow_weasel", 160);
    weasel.hp = weasel.maxHp * 0.2;
    run(sim, state, 1);
    expect(distToHero(state, weasel)).toBeGreaterThan(200);
    const effect = killAndPickUp(sim, state, ctx, weasel, "raw_meat");
    expect(effect.healed).toBeGreaterThan(pastContent.drops.raw_meat.value - 0.5);
    expect(effect.healed).toBeLessThan(pastContent.drops.raw_meat.value + 1);
  });

  it("frost_rat goes for food on the ground, eats it, and drops a berry that heals", () => {
    const control = setup();
    const hungry = place(control.ctx, "frost_rat", 150);
    run(control.sim, control.state, 1);
    expect(distToHero(control.state, hungry)).toBeLessThan(120);

    const { sim, state, ctx } = setup();
    const rat = place(ctx, "frost_rat", 150);
    rat.hp = 4;
    const startX = rat.x;
    state.gems.push({
      kind: "berry",
      x: state.hero.x + 260,
      y: state.hero.y,
      value: pastContent.drops.berry.value,
      pulled: false,
    });
    let furthest = rat.x;
    run(sim, state, 3, () => {
      furthest = Math.max(furthest, rat.x);
    });
    expect(state.gems).toHaveLength(0);
    expect(furthest).toBeGreaterThan(startX + 50);
    expect(rat.hp).toBeGreaterThan(4);
    const effect = killAndPickUp(sim, state, ctx, rat, "berry");
    expect(effect.healed).toBeGreaterThan(pastContent.drops.berry.value - 0.5);
    expect(effect.healed).toBeLessThan(pastContent.drops.berry.value + 1);
  });

  it("ash_wolf pack closes from two sides and drops a pelt worth experience", () => {
    const { sim, state, ctx } = setup();
    const a = place(ctx, "ash_wolf", 260, -6);
    const b = place(ctx, "ash_wolf", 260, 6);
    const startX = a.x;
    run(sim, state, 2);
    for (const wolf of [a, b]) {
      expect(wolf.x).toBeLessThan(startX - 40);
      expect(Math.abs(wolf.y - state.hero.y)).toBeGreaterThan(25);
    }
    expect(Math.sign(a.y - state.hero.y)).not.toBe(Math.sign(b.y - state.hero.y));
    const effect = killAndPickUp(sim, state, ctx, a, "pelt");
    expect(effect.xp).toBeCloseTo(pastContent.drops.pelt.value);
  });

  it("shadow_lynx waits at the edge of the light, then pounces, and drops a pelt", () => {
    const { sim, state, ctx } = setup();
    const camp = state.fires[0];
    const lynx = place(ctx, "shadow_lynx", 390);
    let waited = false;
    run(sim, state, 4, () => {
      if (lynx.phase === "wait") waited = true;
    });
    expect(waited).toBe(true);
    const fromFire = Math.hypot(lynx.x - camp.x, lynx.y - camp.y);
    expect(fromFire).toBeGreaterThan(220);
    expect(fromFire).toBeLessThan(270);
    expect(distToHero(state, lynx)).toBeGreaterThan(200);

    // The hero steps out of the light, south of the camp: the lynx
    // leaves the edge and closes in well before its wait would expire.
    state.hero.y += 260;
    run(sim, state, 4);
    expect(distToHero(state, lynx)).toBeLessThan(160);

    state.hero.x = camp.x;
    state.hero.y = camp.y;
    const effect = killAndPickUp(sim, state, ctx, lynx, "pelt");
    expect(effect.xp).toBeCloseTo(pastContent.drops.pelt.value);
  });

  it("frost_crow keeps its distance, throws from the air, and drops a feather", () => {
    const { sim, state, ctx } = setup();
    const crow = place(ctx, "frost_crow", 80);
    let shot = false;
    let closest = Infinity;
    run(sim, state, 4, () => {
      if (state.shots.some((s) => s.kind === "enemy" && s.weapon === "frost_crow")) shot = true;
      if (state.time > 1) closest = Math.min(closest, distToHero(state, crow));
    });
    expect(shot).toBe(true);
    expect(closest).toBeGreaterThan(90);
    expect(distToHero(state, crow)).toBeGreaterThan(90);
    const effect = killAndPickUp(sim, state, ctx, crow, "feather");
    expect(effect.xp).toBeCloseTo(pastContent.drops.feather.value);
  });

  it("mill_spider stays near where it appeared, spits when approached, drops fiber", () => {
    const { sim, state, ctx } = setup();
    const spider = place(ctx, "mill_spider", 300);
    const home = { x: spider.x, y: spider.y };
    let shot = false;
    run(sim, state, 3, () => {
      if (state.shots.some((s) => s.kind === "enemy")) shot = true;
    });
    expect(shot).toBe(false);
    expect(Math.hypot(spider.x - home.x, spider.y - home.y)).toBeLessThan(10);

    state.hero.x += 160;
    run(sim, state, 4, () => {
      if (state.shots.some((s) => s.kind === "enemy" && s.weapon === "mill_spider")) shot = true;
    });
    expect(shot).toBe(true);
    expect(Math.hypot(spider.x - home.x, spider.y - home.y)).toBeLessThan(
      pastContent.enemies.mill_spider.leash!,
    );
    state.hero.x -= 160;
    const effect = killAndPickUp(sim, state, ctx, spider, "fiber");
    expect(effect.xp).toBeCloseTo(pastContent.drops.fiber.value);
  });

  it("ice_ram ignores the hero until close, then charges, and drops a stone", () => {
    const { sim, state, ctx } = setup();
    const ram = place(ctx, "ice_ram", 300);
    let charged = false;
    run(sim, state, 3, () => {
      if (ram.phase === "windup" || ram.phase === "dash") charged = true;
    });
    expect(charged).toBe(false);
    expect(distToHero(state, ram)).toBeGreaterThan(240);

    ram.timer = 0;
    state.hero.x += 190;
    run(sim, state, 3, () => {
      if (ram.phase === "windup" || ram.phase === "dash") charged = true;
    });
    expect(charged).toBe(true);
    expect(distToHero(state, ram)).toBeLessThan(80);
    state.hero.x -= 190;
    const effect = killAndPickUp(sim, state, ctx, ram, "stone");
    expect(effect.xp).toBeCloseTo(pastContent.drops.stone.value);
  });

  it("cinder_husk walks to the nearest fire or hero and drops charcoal fuel", () => {
    const control = setup();
    control.state.hero.x += 450;
    const toHero = place(control.ctx, "cinder_husk", -70);
    const controlX = toHero.x;
    run(control.sim, control.state, 1);
    expect(toHero.x).toBeGreaterThan(controlX + 20);

    const { sim, state, ctx } = setup();
    const camp = state.fires[0];
    state.hero.x += 450;
    const husk = spawnEnemy(ctx, "cinder_husk", { x: camp.x + 150, y: camp.y })!;
    const startX = husk.x;
    const startHeroDist = distToHero(state, husk);
    run(sim, state, 2);
    expect(husk.x).toBeLessThan(startX - 40);
    expect(distToHero(state, husk)).toBeGreaterThan(startHeroDist);

    state.hero.x = camp.x;
    state.hero.y = camp.y;
    const effect = killAndPickUp(sim, state, ctx, husk, "charcoal");
    expect(effect.charcoal).toBe(1);
    // Carried charcoal feeds the fire the hero stands at.
    camp.fuel = pastContent.light.maxFuel - 30;
    const fuelBefore = camp.fuel;
    run(sim, state, 0.5);
    expect(state.charcoal).toBe(0);
    expect(camp.fuel).toBeGreaterThan(fuelBefore + pastContent.light.charcoalFuel - 1);
  });

  it("no enemy ID names a deer, elk or reindeer", () => {
    const ids = [
      ...Object.keys(pastContent.enemies),
      ...Object.keys(pastContent.bosses),
      ...pastContent.timeline.events.map((event) => event.enemy),
      ...pastContent.timeline.late.enemies,
      pastContent.timeline.late.ringEnemy,
    ];
    for (const id of ids) expect(id).not.toMatch(/deer|elk|reindeer/i);
  });

  it("bosses alternate every 300 s with a warning 10 s before", () => {
    const content: PastContent = {
      ...pastContent,
      timeline: { ...pastContent.timeline, events: [] },
    };
    const { sim, state } = setup(content);
    const seen: string[] = [];
    const at = (time: number) => {
      state.time = time;
      sim.step(state, [], STEP);
      for (const event of state.events) {
        if (event.type === "bossWarning") seen.push(`warn:${event.boss}:${event.seconds}`);
        if (event.type === "bossSpawn") seen.push(`spawn:${event.boss}`);
      }
      state.enemies = [];
    };
    at(289);
    expect(seen).toEqual([]);
    at(290);
    at(300);
    at(589);
    at(590);
    at(600);
    at(890);
    at(900);
    expect(seen).toEqual([
      "warn:mill_overseer:10",
      "spawn:mill_overseer",
      "warn:summit_pyre_warden:10",
      "spawn:summit_pyre_warden",
      "warn:mill_overseer:10",
      "spawn:mill_overseer",
    ]);
  });
});
