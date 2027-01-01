import { type Ctx, random } from "./context";
import { spawnFactor } from "./light";
import { edgePoint, spawnEnemy } from "./spawn";
import type { TimelineEvent } from "./types";

const MIN_CHECK_SECONDS = 0.5;
const MAX_GROUPS_PER_CHECK = 6;

function group(ctx: Ctx, type: string, count: number, jitter = 36): void {
  const centre = edgePoint(ctx);
  for (let i = 0; i < count; i++) {
    const x = centre.x + (random(ctx.state) - 0.5) * jitter;
    const y = centre.y + (random(ctx.state) - 0.5) * jitter;
    spawnEnemy(ctx, type, { x, y });
  }
}

function ring(ctx: Ctx, type: string, count: number): void {
  const { hero } = ctx.state;
  const radius = ctx.content.rules.spawn.distance - 60;
  const offset = random(ctx.state) * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * Math.PI * 2;
    const x = hero.x + Math.cos(a) * radius;
    const y = hero.y + Math.sin(a) * radius;
    // Clamping an outside point onto the map edge could drop it on top of the hero.
    if (x >= 0 && y >= 0 && x < ctx.world.width && y < ctx.world.height) spawnEnemy(ctx, type, { x, y });
  }
}

function spawner(ctx: Ctx, event: Extract<TimelineEvent, { type: "spawn" }>, item: { owed: number; check: number }, dt: number): void {
  const k = (ctx.state.time - event.at) / (event.until - event.at);
  // In fire light fewer enemies spawn (card 1.2); the late rise below
  // deliberately does not apply this factor.
  const factor = spawnFactor(ctx);
  item.owed += (event.rate + (event.rateEnd - event.rate) * k) * factor * dt;
  item.check -= dt;
  if (event.min !== undefined && item.check <= 0) {
    item.check = MIN_CHECK_SECONDS;
    const wanted = (event.min + ((event.minEnd ?? event.min) - event.min) * k) * factor;
    const alive = ctx.state.enemies.filter((e) => e.type === event.enemy).length;
    const missing = Math.ceil((wanted - alive) / event.group);
    if (missing > 0) item.owed += Math.min(missing, MAX_GROUPS_PER_CHECK);
  }
  for (; item.owed >= 1; item.owed--) group(ctx, event.enemy, event.group);
}

/** Bosses come on a fixed beat for as long as the run lasts, in turn. */
function bosses(ctx: Ctx): void {
  const { state } = ctx;
  const plan = ctx.content.timeline.bosses;
  const { director } = state;
  const due = plan.first + director.bosses * plan.every;
  const boss = plan.order[director.bosses % plan.order.length];
  if (director.warned <= director.bosses && state.time >= due - plan.warning) {
    director.warned = director.bosses + 1;
    state.events.push({ type: "bossWarning", boss, seconds: plan.warning });
  }
  // With no room at the chosen point, the boss is tried again elsewhere on the next step.
  if (state.time < due || !spawnEnemy(ctx, boss, edgePoint(ctx), true)) return;
  director.bosses++;
  state.events.push({ type: "bossSpawn", boss });
}

/** After the timeline: groups, rings and speed that only ever grow. */
function late(ctx: Ctx, dt: number): void {
  const plan = ctx.content.timeline.late;
  const { director, time } = ctx.state;
  const seconds = time - plan.from;
  if (seconds < 0) return;
  director.lateOwed += (plan.rate + plan.rateRamp * seconds) * dt;
  for (; director.lateOwed >= 1; director.lateOwed--) {
    group(ctx, plan.enemies[director.lateNext++ % plan.enemies.length], plan.group);
  }
  director.lateRing += dt;
  if (director.lateRing >= plan.ringEvery) {
    director.lateRing = 0;
    ring(ctx, plan.ringEnemy, plan.ringCount);
  }
}

export function updateDirector(ctx: Ctx, dt: number): void {
  const { state } = ctx;
  const { events } = ctx.content.timeline;
  const { director } = state;
  while (director.nextEvent < events.length && events[director.nextEvent].at <= state.time) {
    const index = director.nextEvent++;
    const event = events[index];
    if (event.type === "spawn") director.spawners.push({ event: index, owed: 0, check: 0 });
    else if (event.type === "ring") ring(ctx, event.enemy, Math.round(event.count * spawnFactor(ctx)));
    else group(ctx, event.enemy, Math.round(event.count * spawnFactor(ctx)), 80);
  }
  director.spawners = director.spawners.filter((item) => {
    const event = events[item.event];
    if (event.type !== "spawn" || state.time >= event.until) return false;
    spawner(ctx, event, item, dt);
    return true;
  });
  bosses(ctx);
  late(ctx, dt);
}
