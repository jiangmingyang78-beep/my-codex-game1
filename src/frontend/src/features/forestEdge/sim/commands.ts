import { bayActions } from "./backbay";
import { cavernActions } from "./cavern";
import { advance, checkWolfEncounter } from "./ecology";
import { nestActions } from "./nest";
import { habitatActions, shoalActions } from "./shore";
import {
  type ForestState,
  type Plan,
  type Point,
  balance,
  landmarks,
  plans,
} from "./state";
import { distance, near, offset, passable, position } from "./terrain";
import { type WaterAction, roomWalkable } from "./waterState";

export function step(state: ForestState, delta: Point, asDeer = false) {
  const at = position(state);
  const point = offset(at, delta);
  if (distance(at, point) !== 1) return "blocked";
  const visit = state.water.chamber.visit;
  if (visit) {
    if (!roomWalkable(visit.layer, point)) return "blocked";
    visit.at = point;
  } else {
    if (!passable(state, point, asDeer)) return "blocked";
    state.player = point;
  }
  advance(state, balance.walkMinutes, asDeer);
  if (visit !== state.water.chamber.visit || (!visit && state.player !== point))
    return "retreated";
  return asDeer ? "moved" : checkWolfEncounter(state);
}

export function canChoosePlan(state: ForestState, plan: Plan) {
  return (
    !state.night &&
    !state.water.chamber.visit &&
    (!state.worked ||
      state.plan !== plan ||
      plans[plan].cuts.some((index) => !state.cuts[index]))
  );
}

function reportAndAdvance(
  state: ForestState,
  message: string,
  minutes: number,
) {
  state.last = message;
  advance(state, minutes);
}

export function choosePlan(state: ForestState, plan: Plan) {
  if (!near(state, landmarks.board) || !canChoosePlan(state, plan))
    return false;
  const felled = plans[plan].cuts.filter((index) => !state.cuts[index]);
  for (const index of felled) state.cuts[index] = state.day;
  state.wood += felled.length;
  state.plan = plan;
  state.worked = true;
  reportAndAdvance(
    state,
    felled.length
      ? `Felled ${felled.length} trees. Watch the wind through the opening and check the plants after dawn.`
      : "Marked the logging plan. The standing trees will shelter the edge tonight.",
    felled.length
      ? balance.loggingBaseMinutes +
          felled.length * balance.loggingMinutesPerTree
      : balance.markMinutes,
  );
  return true;
}

const seedlingSpot = (state: ForestState) =>
  state.cuts.findIndex((day, index) => day > 0 && state.saplings[index] === 0);

// The same rules drive the action buttons and recheck commands at execution time.
const actions = {
  dusk: {
    label: "Wait at the cabin until dusk",
    allowed: (s) => !s.night && near(s, landmarks.home),
    run: (s) => advance(s, balance.dusk - s.minute),
  },
  sleep: {
    label: "Sleep until dawn",
    allowed: (s) => !!s.night && near(s, landmarks.home),
    run: (s) => advance(s, balance.dayEnd - s.minute),
  },
  harvest: {
    label: "Harvest the garden",
    allowed: (s) =>
      s.crops > 0 && s.lastHarvest !== s.day && near(s, landmarks.garden),
    run: (s) => {
      s.food += s.crops;
      s.crops = 0;
      s.lastHarvest = s.day;
      reportAndAdvance(
        s,
        "You packed the vegetables. The empty beds will sprout again after dawn.",
        balance.harvestMinutes,
      );
    },
  },
  fence: {
    label: `Build a garden fence · ${balance.fenceWood} wood`,
    allowed: (s) =>
      !s.night &&
      !s.fence &&
      s.wood >= balance.fenceWood &&
      near(s, landmarks.garden),
    run: (s) => {
      s.wood -= balance.fenceWood;
      s.fence = true;
      reportAndAdvance(
        s,
        "You fenced the north edge of the garden. Enter from the south.",
        balance.fenceMinutes,
      );
    },
  },
  unfence: {
    label: `Remove fence · Recover ${balance.fenceRefund} wood`,
    allowed: (s) => !s.night && s.fence && near(s, landmarks.garden),
    run: (s) => {
      s.fence = false;
      s.wood += balance.fenceRefund;
      s.last = "You dismantled the garden fence.";
    },
  },
  replant: {
    label: `Replant a shelter tree · ${balance.replantWood} wood`,
    allowed: (s) =>
      !s.night &&
      s.wood >= balance.replantWood &&
      near(s, landmarks.board) &&
      seedlingSpot(s) >= 0,
    run: (s) => {
      s.saplings[seedlingSpot(s)] = s.day;
      s.wood -= balance.replantWood;
      reportAndAdvance(
        s,
        "The sapling will shelter the forest edge after two dawns.",
        balance.replantMinutes,
      );
    },
  },
  edge: {
    label: "Leave bait at the forest edge · 1 food",
    allowed: (s) =>
      !s.night && s.bait === "off" && s.food > 0 && near(s, landmarks.board),
    run: (s) => {
      s.food--;
      s.bait = "edge";
      s.last =
        "You left bait at the forest edge. Watch the grass to see where its scent will drift.";
    },
  },
  far: {
    label: "Leave bait away from the garden · 1 food",
    allowed: (s) =>
      !s.night && s.bait === "off" && s.food > 0 && near(s, landmarks.lookout),
    run: (s) => {
      s.food--;
      s.bait = "far";
      s.last =
        "You left bait at the lookout. Check which way the wind is blowing.";
    },
  },
  chime: {
    label: "Ring the wind chime",
    allowed: (s) =>
      !s.night && s.day >= s.wolfRetreat && near(s, landmarks.lookout),
    run: (s) => {
      s.wolfRetreat = s.day + 2;
      s.last = "The chime scares the wolf into the deep forest for two nights.";
    },
  },
  fern: {
    label: "Gather medicinal ferns",
    allowed: (s) => s.plants.fern.ready > 0 && near(s, landmarks.fern),
    run: (s) => {
      s.herbs += s.plants.fern.ready;
      s.plants.fern.ready = 0;
      reportAndAdvance(
        s,
        "You gathered medicinal ferns to treat injuries.",
        balance.forageMinutes,
      );
    },
  },
  berry: {
    label: "Gather berries",
    allowed: (s) => s.plants.berry.ready > 0 && near(s, landmarks.berry),
    run: (s) => {
      s.food += s.plants.berry.ready;
      s.plants.berry.ready = 0;
      reportAndAdvance(
        s,
        "You gathered berries for food or bait.",
        balance.forageMinutes,
      );
    },
  },
  heal: {
    label: `Use a medicinal fern · +${balance.herbRecovery} health`,
    allowed: (s) => s.herbs > 0 && s.health < balance.maxHealth,
    run: (s) => {
      s.herbs--;
      s.health = Math.min(balance.maxHealth, s.health + balance.herbRecovery);
      s.last = "The medicinal fern treated your injuries.";
    },
  },
  eat: {
    label: "Eat a ration · +1 health",
    allowed: (s) => s.food > 0 && s.health < balance.maxHealth,
    run: (s) => {
      s.food--;
      s.health++;
      s.last = "You ate a ration and recovered one health.";
    },
  },
} satisfies Record<
  string,
  {
    label: string;
    allowed: (s: ForestState) => boolean;
    run: (s: ForestState) => void;
  }
>;

type BaseAction = keyof typeof actions;
export type Action = BaseAction | WaterAction["id"];
const actionIds = Object.keys(actions) as BaseAction[];

function fieldActions(state: ForestState) {
  const cavern = cavernActions(state);
  if (state.water.chamber.visit) return cavern;
  const waitTo = (minute: number) => advance(state, minute - state.minute);
  return [
    ...cavern,
    ...nestActions(state, waitTo),
    ...bayActions(state),
    ...shoalActions(state),
    ...habitatActions(state, waitTo),
  ];
}

function baseAllowed(state: ForestState, id: BaseAction) {
  return (
    (!state.water.chamber.visit || id === "heal" || id === "eat") &&
    actions[id].allowed(state)
  );
}

export function availableActions(state: ForestState) {
  return [
    ...actionIds
      .filter((id) => baseAllowed(state, id))
      .map((id) => ({ id, label: actions[id].label, priority: undefined })),
    ...fieldActions(state).map(({ id, label, priority }) => ({
      id,
      label,
      priority,
    })),
  ];
}

export function primaryAction(
  state: ForestState,
  offered = availableActions(state),
) {
  const preferred = offered.reduce<(typeof offered)[number] | undefined>(
    (best, action) =>
      action.priority !== undefined &&
      action.priority < (best?.priority ?? Number.POSITIVE_INFINITY)
        ? action
        : best,
    undefined,
  );
  if (preferred) return preferred;
  return offered.find(({ id }) => id !== "heal" && id !== "eat") ?? offered[0];
}

export function interact(state: ForestState, action: Action) {
  if (!Object.hasOwn(actions, action)) {
    const chosen = fieldActions(state).find(({ id }) => id === action);
    if (!chosen) return false;
    chosen.run();
    return true;
  }
  if (!baseAllowed(state, action as BaseAction)) return false;
  actions[action as BaseAction].run(state);
  return true;
}
