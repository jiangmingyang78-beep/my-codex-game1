import { bayBirdCanFeed, bayBirdWindow } from "./bayBirdHabitat";
import { recordNote } from "./fieldNotes";
import { type ForestState, landmarks, points } from "./state";
import { distance, journey, near } from "./terrain";
import {
  type BaySite,
  type WaterAction,
  baySites,
  freshBay,
  geography,
  waterDay,
} from "./waterState";

const { bay: map } = geography;
const age = (state: ForestState) =>
  state.water.bay.laid ? state.day - state.water.bay.laid : -1;

function nextReturnDay(day: number) {
  const period = geography.cycle.length;
  const ahead = (geography.returnDay - waterDay(day) + period) % period;
  return day + (ahead || period);
}

export function bayDawn(state: ForestState) {
  const { bay, habitat, pools } = state.water;
  if (waterDay(state.day) === geography.returnDay) {
    const fruit =
      habitat.ripeOn <= state.day ||
      Object.values(habitat.patches).some(
        ({ stage }) => stage === "fruit" || stage === "spent",
      );
    const donor = pools.north.stock;
    const shelter =
      pools.south.nursery ||
      ["sprout", "fruit", "spent"].includes(habitat.patches.south?.stage ?? "");
    const load =
      (fruit ? 2 : 0) + (donor >= 3 ? 3 : donor > 0 ? 1 : 0) + Number(shelter);
    state.water.bay = {
      ...freshBay(),
      valve: bay.valve,
      shape: bay.valve,
      laid: state.day,
      load,
    };
    state.last +=
      bay.valve === "gather"
        ? " Return flow gathered drift into the Backbay."
        : " Return flow laid separate drift lines in the two channels.";
  } else if (age(state) > map.expiresAfter) {
    state.water.bay = { ...freshBay(), valve: bay.valve };
  }
}

export function driftAmount(state: ForestState, id: BaySite) {
  const { bay } = state.water;
  if (bay.shape === "gather") return id === "main" ? bay.load : 0;
  if (id === "west") return Math.ceil(bay.load / 2);
  return id === "east" ? Math.floor(bay.load / 2) : 0;
}

export function bayBirds(state: ForestState) {
  if (!bayBirdWindow(state)) return [];
  return baySites.filter((id) =>
    bayBirdCanFeed(driftAmount(state, id), state.water.bay.gathered[id]),
  );
}

export function bayDeerStop(state: ForestState) {
  if (
    age(state) < 2 ||
    age(state) > map.expiresAfter ||
    state.water.bay.load < 4
  )
    return null;
  return state.water.bay.shape === "gather" ? map.sites.main : map.sites.west;
}

export function bayWolfStop(state: ForestState) {
  const { shape, laid, lastDeer } = state.water.bay;
  return shape === "gather" &&
    age(state) >= 3 &&
    age(state) <= map.expiresAfter &&
    lastDeer >= laid + 2 &&
    lastDeer >= state.day - 1
    ? map.sites.main
    : null;
}

function bayNarrowsRisk(state: ForestState): boolean {
  return state.night
    ? state.night.wolf.some((cell) => distance(cell, map.narrows) === 0)
    : state.day >= state.wolfRetreat && Boolean(bayWolfStop(state));
}

export function bayNightPassed(
  state: ForestState,
  night: NonNullable<ForestState["night"]>,
) {
  const stop = bayDeerStop(state);
  const wolf = bayWolfStop(state);
  if (stop && night.deer.some((cell) => distance(cell, stop) === 0))
    state.water.bay.lastDeer = state.day;
  if (wolf && night.wolf.some((cell) => distance(cell, wolf) === 0))
    state.water.bay.lastWolf = state.day;
}

export function backbayLocal(state: ForestState) {
  const sites = ["fork", ...baySites] as const;
  return sites.find((id) =>
    near(state, id === "fork" ? map.fork : map.sites[id]),
  );
}

export function bayTrail(state: ForestState, trail: "shortcut" | "detour") {
  return backbayLocal(state) === "main"
    ? (journey(state, [
        state.player,
        ...points(map[trail]),
        landmarks.home,
      ])?.slice(1) ?? null)
    : null;
}

function driftCollectionHint(state: ForestState) {
  const { day, night } = state;
  const { laid } = state.water.bay;
  const first = laid + map.harvestFrom;
  const last = laid + map.expiresAfter;
  if (day >= last)
    return night
      ? " The drift will be gone by dawn."
      : " Last chance: collect before dusk.";
  if (day < first) return ` Collect in daylight on Days ${first}–${last}.`;
  return night
    ? ` Come back at dawn on Day ${day + 1}.`
    : ` Collect in daylight through Day ${last}.`;
}

export function bayActions(state: ForestState): WaterAction[] {
  const site = backbayLocal(state);
  if (!site) return [];
  const { bay } = state.water;
  if (site === "fork") {
    const actions: WaterAction[] = [
      {
        id: "water-read-weir",
        label: "Inspect the reed weir",
        run: () => {
          state.last =
            bay.valve === "gather"
              ? `Day ${nextReturnDay(state.day)} at dawn: The intact weir will funnel drift into the Backbay.`
              : `Day ${nextReturnDay(state.day)} at dawn: Two gaps will split drift between the West Reed Channel and South Sand Channel.`;
          recordNote(state, "weir", map.fork, "Reed Weir");
        },
      },
    ];
    if (!state.night)
      actions.push({
        id: "water-set-weir",
        label:
          bay.valve === "gather"
            ? "Open two gaps in the weir · Next flow to the side channels"
            : "Close both gaps in the weir · Next flow to the Backbay",
        run: () => {
          bay.valve = bay.valve === "gather" ? "split" : "gather";
          const changed =
            bay.valve === "split"
              ? "You opened two gaps. The next return flow will feed both side channels."
              : "You closed the gaps. The next return flow will concentrate drift in the Backbay.";
          state.last = `${changed} This happens at dawn on Day ${nextReturnDay(state.day)}.`;
          recordNote(
            state,
            "weir",
            map.fork,
            bay.valve === "split"
              ? "Weir set to split the next flow"
              : "Weir set to concentrate the next flow",
          );
        },
      });
    return actions;
  }
  const amount = driftAmount(state, site);
  const point = map.sites[site];
  const actions: WaterAction[] = [
    {
      id: "water-read-drift",
      label: "Inspect the drift line and animal signs",
      run: () => {
        const surface =
          amount === 0
            ? "Only scattered shells mark this bank."
            : bay.gathered[site]
              ? "The drift line has already been gathered."
              : "Fruit and snail shells lie along the waterline.";
        const tracks =
          bay.shape === "gather" && site === "main" && bay.lastWolf
            ? ` Wolf tracks from Night ${bay.lastWolf} cross the narrows.`
            : bay.lastDeer && (site === "main" || site === "west") && amount > 0
              ? ` Deer tracks from Night ${bay.lastDeer} run into the mud.`
              : bayBirds(state).includes(site)
                ? " Birds feed along the shore."
                : "";
        const window =
          amount > 0 && !bay.gathered[site] ? driftCollectionHint(state) : "";
        state.last =
          surface +
          window +
          tracks +
          (site === "main" && bayNarrowsRisk(state)
            ? state.night
              ? " The wolf patrol crosses the narrows. Take the high bank."
              : " After dusk, the high bank avoids the wolf's route."
            : "");
        recordNote(state, `bay-${site}`, point, `${point.name}: ${surface}`);
      },
    },
  ];
  if (
    !state.night &&
    amount &&
    !bay.gathered[site] &&
    age(state) >= map.harvestFrom
  )
    actions.push({
      id: "water-gather-drift",
      label: `Collect return-flow food · ${amount} food`,
      priority: 8,
      run: () => {
        bay.gathered[site] = true;
        state.food += amount;
        state.last = `You gathered ${amount} food along the drift line.`;
        recordNote(
          state,
          `bay-${site}`,
          point,
          `${point.name}: drift gathered`,
        );
      },
    });
  return actions;
}
