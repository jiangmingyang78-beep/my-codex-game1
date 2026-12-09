import { advance, checkWolfEncounter } from "./ecology";
import {
  type ForestState,
  type Plan,
  type Point,
  balance,
  landmarks,
  plans,
} from "./state";
import { distance, near, offset, passable } from "./terrain";

export function step(state: ForestState, delta: Point) {
  const point = offset(state.player, delta);
  if (distance(state.player, point) !== 1 || !passable(state, point))
    return "blocked";
  state.player = point;
  advance(state, balance.walkMinutes);
  return checkWolfEncounter(state);
}

export function canChoosePlan(state: ForestState, plan: Plan) {
  return (
    !state.night &&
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

export type Action = keyof typeof actions;
const actionIds = Object.keys(actions) as Action[];

export function availableActions(state: ForestState) {
  return actionIds
    .filter((id) => actions[id].allowed(state))
    .map((id) => ({
      id,
      label: actions[id].label,
    }));
}

export function interact(state: ForestState, action: Action) {
  if (!actions[action].allowed(state)) return false;
  actions[action].run(state);
  return true;
}
