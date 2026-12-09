import config from "@/data/forestEdge.json";
import {
  type Animal,
  type ForestState,
  type Point,
  balance,
  belt,
  landmarks,
  plantKinds,
  points,
} from "./state";
import { distance, journey, route } from "./terrain";

const {
  wolfDen,
  deerEntry,
  wolfGate,
  quietGrove,
  deerRefuge,
  deerFenceApproach,
} = config.wildlife;
const guardRoute = [
  wolfDen,
  quietGrove,
  wolfGate,
  ...points(config.wildlife.guardRoute),
  quietGrove,
  wolfDen,
];
const roamRoute = [
  wolfDen,
  quietGrove,
  ...points(config.wildlife.roamRoute),
  quietGrove,
  wolfDen,
];

export function wind(state: ForestState) {
  const nightShift = state.minute >= balance.dusk && state.day % 4 === 3;
  return config.windCycle[
    (state.day - 1 + Number(nightShift)) % config.windCycle.length
  ];
}

export const canopy = (state: ForestState) =>
  state.cuts.reduce((total, cut) => total + Number(cut === 0), 0);

function coverNear(state: ForestState, point: Point, radius: number) {
  return belt.reduce(
    (total, tree, index) =>
      total + Number(!state.cuts[index] && distance(tree, point) <= radius),
    0,
  );
}

export function scentAt(state: ForestState, origin: Point, target: Point) {
  const { dx, dy } = wind(state);
  const x = target.x - origin.x;
  const y = target.y - origin.y;
  const forward = x * dx + y * dy;
  const across = Math.abs(x * dy - y * dx);
  const middle = {
    x: Math.round((origin.x + target.x) / 2),
    y: Math.round((origin.y + target.y) / 2),
  };
  return Math.max(
    0,
    18 -
      Math.max(0, forward) -
      Math.max(0, -forward) * 3 -
      across * 2 -
      coverNear(state, middle, 2) * 2,
  );
}

export function habitat(state: ForestState) {
  return {
    shade: coverNear(state, landmarks.fern, 3) >= 3,
    opening: coverNear(state, landmarks.berry, 3) < 3,
  };
}

function beginNight(state: ForestState) {
  const edgeSignal =
    state.bait === "edge" && scentAt(state, landmarks.board, wolfGate) >= 6;
  const distantSignal =
    state.bait === "far" && scentAt(state, landmarks.lookout, quietGrove) >= 4;
  const treesLeft = canopy(state);
  const hasWolf = state.day >= state.wolfRetreat;
  const guard =
    hasWolf &&
    !distantSignal &&
    (treesLeft >= 7 || (treesLeft >= 5 && wind(state).dx < 0) || edgeSignal);
  const wolf = hasWolf
    ? (journey(state, guard ? guardRoute : roamRoute, true) ?? [])
    : [];
  const deerGoal = guard
    ? deerRefuge
    : state.fence
      ? deerFenceApproach
      : landmarks.garden;
  const deer = journey(state, [deerEntry, deerGoal, deerEntry], true) ?? [];
  const reach = deer.findIndex(
    (cell) => distance(cell, landmarks.garden) === 0,
  );
  const biteAt =
    reach < 0
      ? balance.dayEnd
      : balance.dusk + Math.ceil((reach / deer.length) * balance.patrolMinutes);
  const damage = reach < 0 ? 0 : habitat(state).opening ? 3 : 2;
  state.night = {
    wolf,
    deer,
    guard,
    damage,
    bit: false,
    biteAt,
    pursuit: null,
  };
  state.last = guard
    ? "The wolf patrols the forest edge. Deer turn north before reaching the garden."
    : state.fence
      ? "Deer linger outside the garden fence."
      : "The garden is exposed. Watch for deer coming down from the woods.";
}

export function wildlife(state: ForestState) {
  const night = state.night;
  if (!night) return [];
  const progress = (state.minute - balance.dusk) / balance.patrolMinutes;
  const animals: Animal[] = ["wolf", "deer"];
  return animals.flatMap((kind) => {
    const path = night[kind];
    const position =
      path[
        Math.min(
          path.length - 1,
          Math.max(0, Math.floor(progress * path.length)),
        )
      ];
    if (!position) return [];
    const point = kind === "wolf" ? (night.pursuit ?? position) : position;
    return [{ ...point, kind }];
  });
}

function finishNight(
  state: ForestState,
  night: NonNullable<ForestState["night"]>,
) {
  state.crops = Math.min(balance.maxCrops, state.crops + balance.cropGrowth);
  state.last = night.damage
    ? "Dawn reveals bite marks. Surviving seedlings put out new leaves."
    : "The garden is intact. Follow the tracks to see where the animals went.";
  if (state.food >= balance.mealRations) state.food -= balance.mealRations;
  else {
    state.health = Math.max(1, state.health - 1);
    state.last += " You ran out of food and lost one health.";
  }
  state.tracks = [
    ...night.wolf
      .filter((_, index) => index % 3 === 0)
      .map((cell) => ({ ...cell, kind: "wolf" as const })),
    ...night.deer
      .filter((_, index) => index % 4 === 0)
      .map((cell) => ({ ...cell, kind: "deer" as const })),
  ];
  state.bait = "off";
  state.night = null;
  state.day++;
  state.minute = balance.dawn;
  for (const [index, planted] of state.saplings.entries()) {
    if (
      planted &&
      state.day >= planted + balance.growthDays &&
      distance(state.player, belt[index]) > 0
    ) {
      state.cuts[index] = 0;
      state.saplings[index] = 0;
    }
  }
  const { opening, shade } = habitat(state);
  state.soil = Math.max(0, Math.min(3, state.soil + (shade ? 1 : -1)));
  for (const kind of plantKinds) {
    const suitable = kind === "fern" ? shade && state.soil >= 2 : opening;
    const plant = state.plants[kind];
    plant.age = Math.max(0, Math.min(3, plant.age + (suitable ? 1 : -1)));
    if (plant.age >= balance.growthDays)
      plant.ready = Math.min(3, plant.ready + 1);
    if (plant.age === 0) plant.ready = 0;
  }
}

export function advance(state: ForestState, minutes: number) {
  state.minute += minutes;
  if (!state.night && state.minute >= balance.dusk) beginNight(state);
  const night = state.night;
  if (!night) return;
  if (!night.bit && state.minute >= night.biteAt) {
    night.bit = true;
    if (night.damage) {
      state.crops = Math.max(0, state.crops - night.damage);
      state.last = "Deer bite through the garden seedlings.";
    }
  }
  if (state.minute >= balance.dayEnd) finishNight(state, night);
}

export function checkWolfEncounter(state: ForestState): "moved" | "retreated" {
  const night = state.night;
  if (!night || state.wolfHit === state.day) return "moved";
  const wolf = wildlife(state).find((animal) => animal.kind === "wolf");
  if (!wolf) return "moved";
  const follows =
    state.food > 0 &&
    distance(state.player, wolf) <= 5 &&
    scentAt(state, state.player, wolf) >= 13;
  night.pursuit = follows
    ? (route(state, wolf, state.player, true)?.[0] ?? null)
    : null;
  if (distance(state.player, night.pursuit ?? wolf) > 1) return "moved";
  state.wolfHit = state.day;
  night.pursuit = null;
  state.health--;
  state.last =
    "A startled wolf drives you back. Try the southern trail around the garden.";
  if (state.health > 0) return "moved";
  state.player = { ...config.start };
  state.health = Math.ceil(balance.maxHealth / 2);
  state.food = Math.max(0, state.food - balance.mealRations);
  state.last = "You retreated to the cabin and dropped a ration.";
  return "retreated";
}
