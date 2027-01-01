import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeAtlas } from "../../shared/atlas";
import { ATLAS, type Atlas, LANDMARKS, Surface } from "../../shared/contracts";
import { noFacts, STEP } from "./combat/bot.test-support";
import { pastContent } from "./combat/content";
import type { Ctx } from "./combat/context";
import { Grid } from "./combat/grid";
import { separate } from "./combat/enemies";
import { createPastSim } from "./combat/sim";
import { spawnEnemy } from "./combat/spawn";
import { landmarkPx, PAST_SIZE_TILES, PAST_TILE_PX, pastWorld } from "./world";

function makeAtlas(
  cells: { x: number; y: number; surface?: number; tree?: number }[] = [],
): Atlas {
  const count = ATLAS.width * ATLAS.height;
  const surface = new Uint8Array(count);
  const tree = new Uint8Array(count);
  for (const cell of cells) {
    const index = cell.y * ATLAS.width + cell.x;
    if (cell.surface !== undefined) surface[index] = cell.surface;
    if (cell.tree !== undefined) tree[index] = cell.tree;
  }
  return { heightCm: new Int16Array(count), biome: new Uint8Array(count), surface, tree };
}

function realAtlas(): Atlas {
  const bytes = readFileSync(new URL("../../shared/data/atlas-6047.bin", import.meta.url));
  return decodeAtlas(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

describe("past world", () => {
  it("starts the hero at the camp, with fires at camp and relay", () => {
    const world = pastWorld(makeAtlas());
    expect(world.start).toEqual(landmarkPx("camp"));
    expect(world.fires.map((fire) => fire.id)).toEqual(["camp", "relay_fire"]);
    expect(world.width).toBe(PAST_SIZE_TILES * PAST_TILE_PX);
  });

  it("sea blocks and frozen fresh water can be walked on", () => {
    const east = { x: LANDMARKS.camp.x + 1, y: LANDMARKS.camp.y };
    const sea = pastWorld(makeAtlas([{ ...east, surface: Surface.Sea }]));
    const fresh = pastWorld(makeAtlas([{ ...east, surface: Surface.Fresh }]));
    const camp = landmarkPx("camp");
    const inEastCell = { x: camp.x + 2 * PAST_TILE_PX, y: camp.y };
    expect(sea.blocked(inEastCell.x, inEastCell.y)).toBe(true);
    expect(fresh.blocked(inEastCell.x, inEastCell.y)).toBe(false);
  });

  it("a dense land cell has one blocking trunk on its north-west tile", () => {
    const cell = { x: LANDMARKS.camp.x + 2, y: LANDMARKS.camp.y };
    const world = pastWorld(makeAtlas([{ ...cell, tree: 171 }]));
    const camp = landmarkPx("camp");
    // Camp centre tile is 67; the cell two east spans tiles 72-74,
    // and camp.y is its centre tile row, so north-west is one tile up.
    const trunk = { x: 72 * PAST_TILE_PX + 8, y: camp.y - PAST_TILE_PX };
    expect(world.blocked(trunk.x, trunk.y)).toBe(true);
    expect(world.blocked(trunk.x + PAST_TILE_PX, trunk.y)).toBe(false);
    expect(world.blocked(trunk.x, trunk.y + PAST_TILE_PX)).toBe(false);
    const sparse = pastWorld(makeAtlas([{ ...cell, tree: 170 }]));
    expect(sparse.blocked(trunk.x, trunk.y)).toBe(false);
  });

  it("blocks outside the region", () => {
    const world = pastWorld(makeAtlas());
    expect(world.blocked(-1, 100)).toBe(true);
    expect(world.blocked(100, -1)).toBe(true);
    expect(world.blocked(world.width, 100)).toBe(true);
    expect(world.blocked(100, world.height)).toBe(true);
  });

  it("walks the sim from the camp to the lighthouse on the real atlas", () => {
    const world = pastWorld(realAtlas());
    const tileBlocked = (tx: number, ty: number) =>
      world.blocked(tx * PAST_TILE_PX + PAST_TILE_PX / 2, ty * PAST_TILE_PX + PAST_TILE_PX / 2);
    let open = 0;
    for (let y = 0; y < PAST_SIZE_TILES; y++)
      for (let x = 0; x < PAST_SIZE_TILES; x++) if (!tileBlocked(x, y)) open++;
    expect(open).toBe(32_233);

    const start = { x: 67, y: 109 };
    const goal = { x: 175, y: 85 };
    const dist = new Int32Array(PAST_SIZE_TILES * PAST_SIZE_TILES).fill(-1);
    const queue = [start.y * PAST_SIZE_TILES + start.x];
    dist[queue[0]] = 0;
    for (let head = 0; head < queue.length; head++) {
      const at = queue[head];
      const x = at % PAST_SIZE_TILES;
      const y = Math.floor(at / PAST_SIZE_TILES);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= PAST_SIZE_TILES || ny >= PAST_SIZE_TILES) continue;
        if (dist[ny * PAST_SIZE_TILES + nx] >= 0 || tileBlocked(nx, ny)) continue;
        dist[ny * PAST_SIZE_TILES + nx] = dist[at] + 1;
        queue.push(ny * PAST_SIZE_TILES + nx);
      }
    }
    // Every open tile is reachable, and the lighthouse is 132 tiles away.
    expect(queue).toHaveLength(open);
    expect(dist[goal.y * PAST_SIZE_TILES + goal.x]).toBe(132);

    // The sim itself: the hero starts at the camp on an open tile.
    const sim = createPastSim({ content: pastContent, world });
    const state = sim.create(1, noFacts);
    expect(state.hero.x).toBe(world.start.x);
    expect(world.blocked(state.hero.x, state.hero.y)).toBe(false);
  });

  it("nothing walks through a sea wall, and a stuck enemy respawns", () => {
    const wall = Array.from({ length: 20 }, (_, i) => ({
      x: LANDMARKS.camp.x + 1,
      y: LANDMARKS.camp.y - 10 + i,
      surface: Surface.Sea,
    }));
    const world = pastWorld(makeAtlas(wall));
    const quiet = {
      ...pastContent,
      timeline: { ...pastContent.timeline, events: [], bosses: { ...pastContent.timeline.bosses, first: 1e9 } },
    };
    const sim = createPastSim({ content: quiet, world });
    const state = sim.create(1, noFacts);
    state.hero.hp = state.hero.maxHp = 1e9;
    const camp = landmarkPx("camp");
    // Hero pushes east into the wall for 5 seconds and stays west of it.
    for (let i = 0; i < 150; i++) sim.step(state, [{ type: "move", x: 1, y: 0 }], STEP);
    expect(state.hero.x).toBeLessThan(camp.x + 2 * PAST_TILE_PX);
    expect(state.hero.x).toBeGreaterThan(camp.x);

    // An enemy east of the wall chases west, sticks, and after 2 s
    // moves to a new spawn point instead of parking forever.
    const ctx: Ctx = { content: quiet, world, grid: new Grid(world.width, world.height), state };
    state.weapons = [];
    const enemy = spawnEnemy(ctx, "cinder_husk", { x: camp.x + 8 * PAST_TILE_PX, y: camp.y })!;
    const stuckX = enemy.x;
    let respawned = false;
    for (let i = 0; i < 600 && !respawned; i++) {
      const before = { x: enemy.x, y: enemy.y };
      sim.step(state, [{ type: "move", x: 0, y: 0 }], STEP);
      if (Math.hypot(enemy.x - before.x, enemy.y - before.y) > 100) respawned = true;
      expect(world.blocked(enemy.x, enemy.y)).toBe(false);
    }
    expect(enemy.x).toBeLessThan(stuckX);
    expect(respawned).toBe(true);
  });

  it("frost_crow flies over sea", () => {
    const sea = Array.from({ length: 20 }, (_, i) => ({
      x: LANDMARKS.camp.x + 1,
      y: LANDMARKS.camp.y - 10 + i,
      surface: Surface.Sea,
    }));
    const world = pastWorld(makeAtlas(sea));
    const quiet = {
      ...pastContent,
      timeline: { ...pastContent.timeline, events: [], bosses: { ...pastContent.timeline.bosses, first: 1e9 } },
    };
    const sim = createPastSim({ content: quiet, world });
    const state = sim.create(1, noFacts);
    state.hero.hp = state.hero.maxHp = 1e9;
    state.weapons = [];
    const ctx: Ctx = { content: quiet, world, grid: new Grid(world.width, world.height), state };
    const camp = landmarkPx("camp");
    // Hero east of the sea strip, crow west of it: keeping its range
    // still takes the crow across the water.
    state.hero.x = camp.x + 20 * PAST_TILE_PX;
    const crow = spawnEnemy(ctx, "frost_crow", { x: camp.x - 10 * PAST_TILE_PX, y: camp.y })!;
    let overSea = false;
    for (let i = 0; i < 900; i++) {
      sim.step(state, [], STEP);
      if (world.blocked(crow.x, crow.y)) overSea = true;
    }
    expect(overSea).toBe(true);
  });

  it("separation pushes a crow over sea but keeps a ground enemy out", () => {
    const sea = Array.from({ length: 20 }, (_, i) => ({
      x: LANDMARKS.camp.x + 1,
      y: LANDMARKS.camp.y - 10 + i,
      surface: Surface.Sea,
    }));
    const world = pastWorld(makeAtlas(sea));
    const camp = landmarkPx("camp");
    const sim = createPastSim({ content: pastContent, world });
    // A flockmate west of the subject pushes it east, into the sea
    // strip whose west edge is 1.5 tiles east of the camp centre.
    const setup = (type: string) => {
      const state = sim.create(1, noFacts);
      const ctx: Ctx = { content: pastContent, world, grid: new Grid(world.width, world.height), state };
      const subject = spawnEnemy(ctx, type, { x: camp.x + PAST_TILE_PX, y: camp.y })!;
      spawnEnemy(ctx, "cinder_husk", { x: subject.x - 4, y: camp.y });
      for (let i = 0; i < 20; i++) {
        ctx.grid.build(state.enemies);
        separate(ctx);
      }
      return subject;
    };
    const crow = setup("frost_crow");
    expect(world.blocked(crow.x, crow.y)).toBe(true);
    const husk = setup("cinder_husk");
    expect(world.blocked(husk.x, husk.y)).toBe(false);
    expect(husk.x).toBeLessThan(camp.x + 1.5 * PAST_TILE_PX);
  });

  it("a stuck enemy relocates even when the edge landing is blocked", () => {
    // A wall east of the hero parks the enemy, and a blocked ring at
    // spawn distance makes every edge landing unwalkable; only the
    // walkable-point fallback can move it.
    const world = {
      width: 1000,
      height: 1000,
      start: { x: 500, y: 500 },
      fires: [],
      blocked: (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= 1000 || y >= 1000) return true;
        if (x >= 510 && x < 520) return true;
        const d = Math.hypot(x - 500, y - 500);
        return d >= 370 && d <= 410;
      },
    };
    const quiet = {
      ...pastContent,
      timeline: { ...pastContent.timeline, events: [], bosses: { ...pastContent.timeline.bosses, first: 1e9 } },
    };
    const sim = createPastSim({ content: quiet, world });
    const state = sim.create(1, noFacts);
    state.hero.hp = state.hero.maxHp = 1e9;
    state.weapons = [];
    const ctx: Ctx = { content: quiet, world, grid: new Grid(world.width, world.height), state };
    const enemy = spawnEnemy(ctx, "cinder_husk", { x: 530, y: 500 })!;
    let relocated = false;
    for (let i = 0; i < 600 && !relocated; i++) {
      const before = { x: enemy.x, y: enemy.y };
      sim.step(state, [{ type: "move", x: 0, y: 0 }], STEP);
      if (Math.hypot(enemy.x - before.x, enemy.y - before.y) > 100) relocated = true;
    }
    expect(relocated).toBe(true);
    expect(world.blocked(enemy.x, enemy.y)).toBe(false);
  });
});
