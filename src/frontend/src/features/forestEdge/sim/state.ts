import config from "@/data/forestEdge.json";
import { freshWater } from "./waterState";

export type Point = { x: number; y: number };
export type Plan = keyof typeof config.plans;
export type Trail = keyof typeof config.trails;
type Bait = "off" | "edge" | "far";
export type Animal = "wolf" | "deer";
export type Track = Point & { kind: Animal };
export type Growth = { age: number; ready: number };
export type Night = {
  wolf: Point[];
  deer: Point[];
  guard: boolean;
  damage: number;
  bit: boolean;
  biteAt: number;
  pursuit: Point | null;
};

export type ForestState = ReturnType<typeof freshForest>;
export const { balance, landmarks, plans, width, height } = config;
export const plantKinds = ["fern", "berry"] as const;
export const landmarkIds = Object.keys(landmarks) as (keyof typeof landmarks)[];
export const planIds = Object.keys(plans) as Plan[];
export const points = (pairs: number[][]): Point[] =>
  pairs.map(([x, y]) => ({ x, y }));
export const belt = points(config.belt);
export const trees = points(config.trees);
export const rocks = points(config.rocks);
export const fencePosts = points(config.fence);
const initialMessage =
  "Fresh tracks cross the garden. Choose a logging plan, then return at dusk to see where the animals go.";

export function freshForest() {
  return {
    version: 1 as const,
    day: 1,
    minute: balance.startMinute,
    player: { ...config.start },
    ...balance.initial,
    health: balance.maxHealth,
    herbs: 0,
    cuts: belt.map(() => 0),
    plan: "keep" as Plan,
    worked: false,
    fence: false,
    bait: "off" as Bait,
    wolfRetreat: 0,
    wolfHit: 0,
    saplings: belt.map(() => 0),
    plants: { fern: { age: 0, ready: 0 }, berry: { age: 0, ready: 0 } },
    tracks: [] as Track[],
    night: null as Night | null,
    lastHarvest: 0,
    last: initialMessage,
    water: freshWater(),
  };
}
