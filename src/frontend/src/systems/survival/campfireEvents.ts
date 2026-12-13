import stories from "@/data/campfireEvents.json";
import { type FireCircle, insideFireCircle } from "../campCircle";
import { seededValue } from "./survivalNoise";

export const CAMPFIRE_EVENT_MIN_IDLE_SEC = 5;
export const CAMPFIRE_EVENT_COOLDOWN_SEC = 55;
const dayStories = stories.nodes.filter((node) => node.when !== "night");

export interface CampfireStoryState {
  rolls: number;
  readyAt: number;
  lastId?: string;
  idleSec: number;
}

export function readCampfireStoryState(
  saved?: Partial<CampfireStoryState>,
): CampfireStoryState {
  const { rolls = 0, readyAt = 0, lastId } = saved ?? {};
  return {
    rolls: Number.isSafeInteger(rolls) ? Math.max(0, rolls) : 0,
    readyAt: Number.isFinite(readyAt) ? Math.max(0, readyAt) : 0,
    lastId: stories.nodes.find((node) => node.id === lastId)?.id,
    idleSec: 0,
  };
}

/** Idle time is continuous and transient. The roll and cooldown survive reload. */
export function tickCampfireEvent(
  story: CampfireStoryState,
  dt: number,
  ctx: {
    seed: number;
    age: number;
    player: { x: number; y: number };
    fire: FireCircle;
    still: boolean;
    safe: boolean;
    night: boolean;
  },
) {
  if (!ctx.still || !ctx.safe || !insideFireCircle(ctx.player, ctx.fire)) {
    story.idleSec = 0;
    return;
  }
  story.idleSec += dt;
  if (story.idleSec <= CAMPFIRE_EVENT_MIN_IDLE_SEC || ctx.age < story.readyAt)
    return;

  const roll = story.rolls++;
  if (seededValue(ctx.seed, roll, 5, 81) >= 0.45) {
    story.readyAt = ctx.age + 10 + seededValue(ctx.seed, roll, 5, 82) * 6;
    return;
  }
  const options = ctx.night ? stories.nodes : dayStories;
  const excluded = options.findIndex((node) => node.id === story.lastId);
  const count = options.length - Number(excluded >= 0);
  if (!count) {
    story.readyAt = ctx.age + 10;
    return;
  }
  const index = Math.floor(seededValue(ctx.seed, roll, 5, 83) * count);
  const node = options[index + Number(excluded >= 0 && index >= excluded)];
  story.lastId = node.id;
  story.readyAt =
    ctx.age +
    CAMPFIRE_EVENT_COOLDOWN_SEC +
    seededValue(ctx.seed, roll, 5, 84) * 25;
  return node;
}
