import { describe, expect, it } from "vitest";
import { isDraft } from "../../../shared/chronicle/validate";
import { noFacts, play, STEP } from "./bot.test-support";
import { openWorld, pastContent } from "./content";
import type { Ctx } from "./context";
import { damageEnemy, hurtHero } from "./damage";
import { Grid } from "./grid";
import { addShot } from "./shots";
import { createPastSim } from "./sim";
import { pace, spawnEnemy } from "./spawn";
import { computeStats } from "./stats";
import type { PastContent, PastState, World } from "./types";
import { newWeapon } from "./weapons";

/** No timeline and no bosses, so a test controls what is on the field. */
const quiet: PastContent = {
  ...pastContent,
  timeline: {
    ...pastContent.timeline,
    events: [],
    bosses: { ...pastContent.timeline.bosses, first: 1e9 },
  },
};

const ENEMIES = Object.keys(pastContent.enemies);
const BOSSES = Object.keys(pastContent.bosses);
const WEAPONS = Object.keys(pastContent.weapons);

function setup(world: World = openWorld(), content: PastContent = quiet) {
  const sim = createPastSim({ content, world });
  const state = sim.create(1, noFacts);
  const ctx: Ctx = { content, world, grid: new Grid(world.width, world.height), state };
  return { sim, state, ctx };
}

function place(ctx: Ctx, type: string, dx: number) {
  const { hero } = ctx.state;
  return spawnEnemy(ctx, type, { x: hero.x + dx, y: hero.y }, type in ctx.content.bosses)!;
}

function makeImmortal(state: PastState): void {
  state.hero.hp = state.hero.maxHp = 1e12;
}

describe("content", () => {
  it("has the M1 weapons, upgrades, creatures and bosses", () => {
    expect(WEAPONS).toHaveLength(6);
    expect(Object.keys(pastContent.passives)).toHaveLength(12);
    expect(ENEMIES.sort()).toEqual(
      ["ash_wolf", "cinder_husk", "frost_crow", "frost_rat", "ice_ram", "mill_spider", "shadow_lynx", "snow_weasel"],
    );
    expect(BOSSES).toEqual(["mill_overseer", "summit_pyre_warden"]);
    expect(pastContent.heroes.lin_tinder.weapon).toBe("blade_arc");
  });

  it("refers only to things that exist", () => {
    const { timeline, bosses, heroes, passives } = pastContent;
    const spawned = [
      ...timeline.events.map((e) => e.enemy),
      ...timeline.late.enemies,
      timeline.late.ringEnemy,
      ...Object.values(bosses).flatMap((b) => b.attacks.flatMap((a) => (a.type === "summon" ? [a.enemy] : []))),
    ];
    for (const id of spawned) expect(ENEMIES).toContain(id);
    for (const id of timeline.bosses.order) expect(BOSSES).toContain(id);
    for (const hero of Object.values(heroes)) {
      expect(WEAPONS).toContain(hero.weapon);
      for (const passive of Object.values(passives)) expect(hero.stats).toHaveProperty(passive.stat);
    }
    const times = timeline.events.map((e) => e.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe("weapons and enemies", () => {
  it.each(WEAPONS)("%s damages an enemy", (id) => {
    const { sim, state, ctx } = setup();
    makeImmortal(state);
    state.weapons = [newWeapon(id)];
    const enemy = place(ctx, "ice_ram", 100);
    for (let i = 0; i < 300 && enemy.hp === enemy.maxHp; i++) sim.step(state, [], STEP);
    expect(enemy.hp).toBeLessThan(enemy.maxHp);
  });

  it.each([...ENEMIES, ...BOSSES])("%s can hurt the hero and be killed", (type) => {
    const { sim, state, ctx } = setup();
    state.weapons = [];
    const enemy = place(ctx, type, 120);
    let hurt = 0;
    for (let i = 0; i < 900 && hurt === 0; i++) {
      sim.step(state, [], STEP);
      hurt = state.events.find((event) => event.type === "hurt")?.amount ?? 0;
    }
    // A creature whose damage were 0 would still land the minimum-damage floor.
    expect(hurt).toBeGreaterThan(pastContent.rules.combat.minDamage);
    makeImmortal(state);
    state.weapons = [newWeapon("throwing_daggers", 5)];
    for (let i = 0; i < 1800 && !enemy.dead; i++) sim.step(state, [], STEP);
    expect(enemy.dead).toBe(true);
    expect(state.felled).toBeGreaterThan(0);
  });

  it("shields stop a hostile shot before it reaches the hero", () => {
    const { sim, state } = setup();
    state.weapons = [newWeapon("guardian_shields", 5)];
    while (!state.shots.some((shot) => shot.kind === "shield")) sim.step(state, [], STEP);
    const shield = state.shots.find((shot) => shot.kind === "shield")!;
    const bullet = addShot(state, { kind: "enemy", weapon: "frost_crow", x: shield.x, y: shield.y, radius: 4, damage: 10 });
    sim.step(state, [], STEP);
    expect(state.shots).not.toContain(bullet);
    expect(state.hero.hp).toBe(state.hero.maxHp);
  });
});

describe("levels", () => {
  it("stops time until a card is chosen, and alternates weapons with passives", () => {
    const { sim, state } = setup();
    state.xp = state.xpNext;
    sim.step(state, [], STEP);
    expect(state.status).toBe("choosing");
    expect(state.cards).toHaveLength(4);
    expect(state.cards.every((c) => c.kind === "weapon")).toBe(true);
    const time = state.time;
    sim.step(state, [{ type: "move", x: 1, y: 0 }], STEP);
    expect(state.time).toBe(time);
    sim.step(state, [{ type: "choose", index: 0 }], STEP);
    expect(state.status).toBe("running");
    state.xp = state.xpNext;
    sim.step(state, [], STEP);
    expect(state.cards.every((c) => c.kind === "passive")).toBe(true);
  });
});

describe("bonus", () => {
  it("raises starting stats and blocks a hit on a timer", () => {
    const base = computeStats(pastContent, "lin_tinder", [], {});
    const sim = createPastSim({
      content: quiet,
      world: openWorld(),
      bonus: { maxHp: 0.5, attack: 1, area: 0.25, speed: 0.1, resistance: 0.25, iframes: 0.25, blockEverySec: 14 },
    });
    const state = sim.create(1, noFacts);
    expect(state.hero.hp).toBeCloseTo(base.maxHp * 1.5);
    expect(state.stats.attack).toBeCloseTo(base.attack * 2);
    expect(state.stats.area).toBeCloseTo(base.area * 1.25);
    expect(state.stats.speed).toBeCloseTo(base.speed * 1.1);
    expect(state.stats.resistance).toBeCloseTo(base.resistance + 0.25);
    const ctx: Ctx = { content: quiet, world: openWorld(), grid: new Grid(64, 64), state };
    hurtHero(ctx, 10);
    expect(state.hero.hp).toBe(state.hero.maxHp);
    expect(state.hero.iframes).toBeCloseTo(0.75);
    state.hero.iframes = 0;
    hurtHero(ctx, 10);
    expect(state.hero.hp).toBeLessThan(state.hero.maxHp);
  });
});

describe("no ending", () => {
  it("keeps running after both bosses fall", () => {
    const { sim, state, ctx } = setup();
    for (const type of BOSSES) {
      const boss = place(ctx, type, 100);
      damageEnemy(ctx, boss, 1e12, 0, boss.x, boss.y);
    }
    sim.step(state, [], STEP);
    expect(state.status === "running" || state.status === "choosing").toBe(true);
    expect(state.felled).toBe(2);
  });

  it("makes even the slowest enemy outrun the fastest possible hero in the end", () => {
    const { state, ctx } = setup();
    const { rules, heroes } = pastContent;
    const fastestHero = Math.max(...Object.values(heroes).map((h) => h.stats.speed)) * rules.speedCapOfBase;
    const slowest = Math.min(...[...Object.values(pastContent.enemies), ...Object.values(pastContent.bosses)].map((e) => e.speed));
    state.time = 40 * 60;
    expect(slowest * pace(ctx)).toBeGreaterThan(fastestHero);
  });
});

describe("bosses", () => {
  it("waits for room instead of being lost", () => {
    let open = false;
    const world: World = { ...openWorld(), blocked: (x, y) => !open && Math.hypot(x - 1536, y - 1536) > 100 };
    const timeline = { ...quiet.timeline, bosses: { ...quiet.timeline.bosses, first: 1 } };
    const { sim, state } = setup(world, { ...quiet, timeline });
    for (let i = 0; i < 90; i++) sim.step(state, [], STEP);
    expect(state.enemies).toHaveLength(0);
    open = true;
    sim.step(state, [], STEP);
    expect(state.enemies.map((enemy) => enemy.type)).toEqual(["mill_overseer"]);
  });
});

describe("map edge", () => {
  it("never spawns a ring on top of the hero", () => {
    const world: World = { ...openWorld(), start: { x: 8, y: 8 } };
    const events = [{ at: 0, type: "ring" as const, enemy: "frost_rat", count: 40 }];
    const { sim, state } = setup(world, { ...quiet, timeline: { ...quiet.timeline, events } });
    sim.step(state, [], STEP);
    expect(state.enemies.length).toBeGreaterThan(0);
    for (const enemy of state.enemies) {
      expect(Math.hypot(enemy.x - state.hero.x, enemy.y - state.hero.y)).toBeGreaterThan(200);
    }
  });
});

describe("chronicle draft", () => {
  it("reports the run once, in a form the chronicle accepts", () => {
    const sim = createPastSim({ content: pastContent, world: openWorld() });
    const { state, drafts } = play(sim, sim.create(9, { ...noFacts, runs: 4 }), 1800, () => null);
    expect(state.status).toBe("dead");
    expect(sim.step(state, [], STEP)).toEqual([]);
    expect(drafts).toEqual([
      {
        key: "past:run:5:9",
        at: 5,
        body: { type: "past.run_ended", heroId: "lin_tinder", seconds: state.time, felled: state.felled },
      },
    ]);
    expect(isDraft(drafts[0])).toBe(true);
  });
});

describe("determinism", () => {
  const sim = createPastSim({ content: pastContent, world: openWorld() });

  it("gives the same state for the same seed and commands", () => {
    const a = play(sim, sim.create(6, noFacts), 150);
    const b = play(sim, sim.create(6, noFacts), 150);
    expect(b.state).toEqual(a.state);
    expect(play(sim, sim.create(7, noFacts), 150).state).not.toEqual(a.state);
  });

  it("continues identically from a structured clone", () => {
    const { state } = play(sim, sim.create(6, noFacts), 60);
    const copy = structuredClone(state);
    play(sim, state, 60);
    play(createPastSim({ content: pastContent, world: openWorld() }), copy, 60);
    expect(copy).toEqual(state);
  });
});

describe("walls", () => {
  const walled: World = {
    ...openWorld(),
    blocked: (x, y) => x < 0 || y < 0 || x >= 3072 || y >= 3072 || (x % 160 < 24 && y % 240 < 180),
  };
  const world: World = { ...walled, start: { x: 1550, y: 1536 } };

  it("never has the hero or an enemy on a blocked point", () => {
    const sim = createPastSim({ content: pastContent, world });
    let checked = 0;
    for (const seed of [1, 2, 6]) {
      const state = sim.create(seed, noFacts);
      play(sim, state, 400, (s) => {
        expect(world.blocked(s.hero.x, s.hero.y)).toBe(false);
        for (const enemy of s.enemies) {
          // frost_crow flies over obstacles (card 1.2).
          if (enemy.type !== "frost_crow" && world.blocked(enemy.x, enemy.y))
            throw new Error(`${enemy.type} inside a wall at ${s.time}`);
          checked++;
        }
        return { type: "move", x: Math.cos(s.time / 3), y: Math.sin(s.time / 3) };
      });
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it("does not let a fast dash pass through a thin wall", () => {
    const fence: World = { ...openWorld(), blocked: (x) => x >= 1590 && x < 1596 };
    const { sim, state, ctx } = setup(fence);
    state.weapons = [];
    const lynx = place(ctx, "shadow_lynx", 120);
    // The dash itself must never cross the fence. Card 1.2 does let an
    // enemy stopped for 2 s move to a new spawn point, which is a jump,
    // not a dash through the wall, so only gradual crossings fail.
    let before = lynx.x;
    for (let i = 0; i < 600; i++) {
      sim.step(state, [], 0.1);
      if (before >= 1596 && lynx.x < 1596) {
        expect(Math.abs(lynx.x - before)).toBeGreaterThan(100);
      }
      expect(lynx.x < 1590 || lynx.x >= 1596).toBe(true);
      before = lynx.x;
    }
  });
});
