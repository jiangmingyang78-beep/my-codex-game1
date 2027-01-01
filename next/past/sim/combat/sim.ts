import type { ChronicleDraft, WorldFacts } from "../../../shared/contracts";
import { type Ctx, moveBody } from "./context";
import { hurtHero } from "./damage";
import { updateDirector } from "./director";
import { contact, separate, updateEnemies } from "./enemies";
import { Grid } from "./grid";
import { updateFires } from "./light";
import { checkLevel, choose, updateGems } from "./progress";
import { updateShots } from "./shots";
import { computeStats, xpForLevel } from "./stats";
import type { PastCommand, PastOptions, PastSim, PastState } from "./types";
import { newWeapon, updateWeapons } from "./weapons";

const MAX_DT = 0.1;

export function createPastSim(options: PastOptions): PastSim {
  const { content, world } = options;
  const heroId = options.heroId ?? "lin_tinder";
  const bonus = options.bonus ?? {};
  if (!content.heroes[heroId]) throw new Error(`unknown hero ${heroId}`);
  const grid = new Grid(world.width, world.height);

  function create(seed: number, facts: WorldFacts): PastState {
    const stats = computeStats(content, heroId, [], bonus);
    return {
      status: "running",
      seed,
      random: seed >>> 0,
      run: facts.runs + 1,
      time: 0,
      frame: 0,
      heroId,
      hero: { ...world.start, hp: stats.maxHp, maxHp: stats.maxHp, dirX: 1, dirY: 0, iframes: 0, blockIn: 0 },
      bonus: { ...bonus },
      stats,
      move: { x: 0, y: 0 },
      level: 1,
      xp: 0,
      xpNext: xpForLevel(content.rules.level, 1),
      pendingLevels: 0,
      picks: 0,
      cards: [],
      felled: 0,
      wood: 0,
      charcoal: 0,
      xpEarned: 0,
      fires: world.fires.map((fire) => ({ ...fire, fuel: content.light.startFuel })),
      weapons: [newWeapon(content.heroes[heroId].weapon)],
      passives: [],
      enemies: [],
      shots: [],
      telegraphs: [],
      gems: [],
      director: { nextEvent: 0, spawners: [], bosses: 0, warned: 0, lateOwed: 0, lateRing: 0, lateNext: 0 },
      nextId: 1,
      events: [],
    };
  }

  function apply(ctx: Ctx, command: PastCommand): void {
    if (command.type === "choose") {
      choose(ctx, command.index);
      return;
    }
    const length = Math.hypot(command.x, command.y);
    if (!Number.isFinite(length)) return;
    const scale = length > 1 ? 1 / length : 1;
    ctx.state.move = { x: command.x * scale, y: command.y * scale };
  }

  function moveHero(ctx: Ctx, dt: number): void {
    const { hero, move, stats } = ctx.state;
    const length = Math.hypot(move.x, move.y);
    if (length > 0.05) {
      moveBody(world, hero, move.x * stats.speed * dt, move.y * stats.speed * dt);
      hero.dirX = move.x / length;
      hero.dirY = move.y / length;
    }
    hero.iframes = Math.max(0, hero.iframes - dt);
    hero.blockIn = Math.max(0, hero.blockIn - dt);
    hero.hp = Math.min(hero.maxHp, hero.hp + stats.regen * dt);
  }

  function updateTelegraphs(ctx: Ctx, dt: number): void {
    const { hero } = ctx.state;
    ctx.state.telegraphs = ctx.state.telegraphs.filter((mark) => {
      mark.left -= dt;
      if (mark.left > 0) return true;
      if (Math.hypot(hero.x - mark.x, hero.y - mark.y) <= mark.radius) hurtHero(ctx, mark.damage);
      return false;
    });
  }

  function step(state: PastState, commands: readonly PastCommand[], dt: number): readonly ChronicleDraft[] {
    state.events = [];
    if (state.status === "dead") return [];
    const ctx: Ctx = { content, world, grid, state };
    for (const command of commands) apply(ctx, command);
    if (state.status !== "running" || !(dt > 0)) return [];
    const slice = Math.min(dt, MAX_DT);
    state.time += slice;
    state.frame++;
    moveHero(ctx, slice);
    updateFires(ctx, slice);
    updateDirector(ctx, slice);
    grid.build(state.enemies);
    updateEnemies(ctx, slice);
    grid.build(state.enemies);
    separate(ctx);
    updateWeapons(ctx, slice);
    updateShots(ctx, slice);
    updateTelegraphs(ctx, slice);
    contact(ctx);
    updateGems(ctx, slice);
    state.enemies = state.enemies.filter((enemy) => !enemy.dead);
    // The status can change while stepping, which TypeScript cannot see.
    if ((state.status as PastState["status"]) !== "dead") {
      checkLevel(ctx);
      return [];
    }
    return [
      {
        key: `past:run:${state.run}:${state.seed}`,
        at: state.run,
        body: { type: "past.run_ended", heroId: state.heroId, seconds: state.time, felled: state.felled },
      },
    ];
  }

  return { create, step };
}
