import { recordNote } from "./fieldNotes";
import type { ForestState } from "./state";
import { near } from "./terrain";
import { type WaterAction, exposed, geography, shores } from "./waterState";

const { habitat, shore } = geography;
const rakeRecoveryDawns = 2;

export function localShoal(state: ForestState) {
  return shores.find(
    (side) => near(state, shore[side].bank) || near(state, shore[side].bed),
  );
}

export function shoalActions(state: ForestState): WaterAction[] {
  const side = localShoal(state);
  if (!side) return [];
  const { name, bank, bed } = shore[side];
  const pool = state.water.pools[side];
  const note = (label: string) =>
    recordNote(state, `shoal-${side}`, bank, `${name}: ${label}`);
  const actions: WaterAction[] = [
    {
      id: "water-read-shoal",
      label: "Check the shoal waterline",
      run: () => {
        const stonesExposed = exposed(state.day, side);
        state.last = stonesExposed
          ? `The stones are exposed. Snail stock: ${pool.stock}/${habitat.maxSnails}.`
          : `The stones are under water. They emerge on water days ${shore[side].from}–${shore[side].until}.`;
        if (pool.nursery) state.last += " A reed nursery anchors the shallows.";
        if (pool.drift && state.day - pool.drift < geography.cycle.length)
          state.last +=
            " Small shells from the opposite shoal cling to the roots.";
        note(state.last);
        if (!stonesExposed) return;
        if (pool.used === state.day)
          state.last +=
            " Already gathered today. Come back on another exposed day.";
        else if (state.night) state.last += " Gather only in daylight.";
        else if (pool.stock === 0)
          state.last +=
            " Nothing to gather. Snails recover while the stones are submerged.";
        else if (!near(state, bed))
          state.last += " Move closer to the snail bed to gather.";
        else if (pool.stock === 1)
          state.last += " Gentle gathering needs at least 2 snail stock.";
        const missingWood = habitat.nurseryWood - state.wood;
        if (
          !pool.nursery &&
          !state.night &&
          exposed(state.day, side) &&
          near(state, bed) &&
          missingWood > 0
        )
          state.last += ` Need ${missingWood} more wood to weave a reed nursery.`;
      },
    },
  ];
  if (!exposed(state.day, side) || !near(state, bed) || state.night)
    return actions;
  if (pool.used !== state.day && pool.stock >= 2)
    actions.push({
      id: "water-pick-snails",
      label: "Gather snails gently · 2 food",
      priority: 8,
      run: () => {
        pool.stock--;
        pool.used = state.day;
        state.food += 2;
        state.last =
          "You took two portions and left the young snails in the shallows.";
        note("Young snails left in the shallows");
      },
    });
  if (pool.used !== state.day && pool.stock)
    actions.push({
      id: "water-rake-snails",
      label: `Rake the shoal bare · ${pool.stock + 1} food · Natural refill skips ${rakeRecoveryDawns} submerged dawns${pool.nursery ? " · Removes reed nursery" : ""}`,
      run: () => {
        state.food += pool.stock + 1;
        Object.assign(pool, {
          stock: 0,
          nursery: false,
          used: state.day,
          rested: rakeRecoveryDawns,
          drift: 0,
        });
        state.last =
          "You raked the mud bare. The reeds and snails need time to recover.";
        note("Shoal raked bare");
      },
    });
  if (!pool.nursery && state.wood >= habitat.nurseryWood)
    actions.push({
      id: "water-build-nursery",
      label: `Weave a reed nursery · ${habitat.nurseryWood} wood`,
      run: () => {
        state.wood -= habitat.nurseryWood;
        pool.nursery = true;
        state.last =
          "You wove a reed nursery. Its roots catch young snails on the return flow.";
        note("Reed nursery built");
      },
    });
  return actions;
}
