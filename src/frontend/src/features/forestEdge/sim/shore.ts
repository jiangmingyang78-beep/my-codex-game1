import { recordNote } from "./fieldNotes";
import { depositSeed } from "./nest";
import type { ForestState } from "./state";
import { distance, near } from "./terrain";
import {
  type Shore,
  type WaterAction,
  exposed,
  geography,
  shores,
  waterDay,
} from "./waterState";

const { habitat, shore } = geography;
const opposite = (side: Shore) => (side === "north" ? "south" : "north");
const stages = {
  seed: "Fresh seeds",
  sprout: "New shoots",
  fruit: "Ripe wild berries",
  spent: "Previously picked bushes",
  lost: "Failed seedlings",
};

export function shoreDawn(
  state: ForestState,
  night: NonNullable<ForestState["night"]>,
  windX: number,
) {
  const { pools, habitat: plants } = state.water;
  const legacy = state.water.legacy?.kind;
  const day = state.day;
  const grazed = night.deer.some((cell) => distance(cell, habitat.north) === 0);
  plants.growth = Math.min(3, Math.max(0, plants.growth + (grazed ? -1 : 1)));
  const inheritedFruit =
    day === 2 && (legacy === "fruit-north" || legacy === "fruit-south");
  const side = inheritedFruit
    ? legacy === "fruit-north"
      ? "north"
      : "south"
    : windX < 0
      ? "north"
      : "south";
  plants.flight = plants.reserve ? { day, side } : null;
  plants.reserve = false;
  for (const bank of shores) {
    const patch = plants.patches[bank];
    if (patch?.stage === "seed" && day - patch.day >= habitat.sproutDays)
      patch.stage = bank === "north" && plants.growth < 2 ? "lost" : "sprout";
    if (patch?.stage === "sprout" && day - patch.day >= habitat.ripeDays)
      patch.stage = "fruit";
    const pool = pools[bank];
    if (!exposed(day, bank)) {
      if (pool.rested) pool.rested--;
      else
        pool.stock = Math.min(
          habitat.maxSnails,
          pool.stock + (pool.nursery ? 2 : 1),
        );
      if (state.player.x >= 33 && state.player.y === shore[bank].bed.y) {
        state.player = { ...shore[bank].bank };
        state.last +=
          " The stepping stones flooded. You followed the shoal line back to shore.";
      }
    }
  }
  const marker = waterDay(day);
  if (marker !== 1 && marker !== geography.returnDay) return;
  const inheritedPool =
    day === geography.returnDay &&
    (legacy === "nursery-north" || legacy === "nursery-south");
  const recipient = inheritedPool
    ? legacy === "nursery-north"
      ? "north"
      : "south"
    : marker === 1
      ? "north"
      : "south";
  const pool = pools[recipient];
  const donor = pools[opposite(recipient)];
  const roots =
    recipient === "south" &&
    ["sprout", "fruit", "spent"].includes(plants.patches.south?.stage ?? "");
  if (
    !pool.rested &&
    (pool.nursery || roots) &&
    donor.stock >= 3 &&
    (pool.stock < habitat.maxSnails || inheritedPool)
  ) {
    donor.stock--;
    pool.stock = Math.min(habitat.maxSnails, pool.stock + 1);
    pool.drift = day;
  }
}

export function fruitClock(state: ForestState, before: number) {
  const { flight } = state.water.habitat;
  if (flight && before < habitat.birdLand && state.minute >= habitat.birdLand)
    depositSeed(state, flight.side);
}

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
        state.last = exposed(state.day, side)
          ? `The stones are exposed. Snail stock: ${pool.stock}/${habitat.maxSnails}.`
          : `The stones are under water. They emerge on water days ${shore[side].from}–${shore[side].until}.`;
        if (pool.nursery) state.last += " A reed nursery anchors the shallows.";
        if (pool.drift && state.day - pool.drift < geography.cycle.length)
          state.last +=
            " Small shells from the opposite shoal cling to the roots.";
        note(state.last);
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
      label: `Rake the shoal bare · ${pool.stock + 1} food`,
      run: () => {
        state.food += pool.stock + 1;
        Object.assign(pool, {
          stock: 0,
          nursery: false,
          used: state.day,
          rested: 2,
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

export function habitatActions(
  state: ForestState,
  waitTo: (minute: number) => void,
): WaterAction[] {
  const plants = state.water.habitat;
  const actions: WaterAction[] = [];
  if (near(state, habitat.source)) {
    actions.push({
      id: "water-read-berry-source",
      label: "Read the berries and bird signs",
      run: () => {
        const seen =
          plants.flight && state.minute >= habitat.birdWatch
            ? plants.flight.side
            : null;
        state.last = seen
          ? `The birds are flying toward ${habitat[seen].name}.`
          : plants.reserve
            ? "The ripe fruit is reserved. Watch for birds in the morning."
            : state.day >= plants.ripeOn
              ? "Ripe fruit can be gathered or left for tomorrow's birds."
              : "No ripe fruit remains on these branches.";
        recordNote(
          state,
          "berry-flight",
          seen ? habitat[seen] : habitat.source,
          state.last,
        );
      },
    });
    if (plants.flight && state.minute < habitat.birdWatch)
      actions.push({
        id: "water-wait-fruit-birds",
        label: "Wait for the fruit birds to take off",
        priority: 3,
        run: () => waitTo(habitat.birdWatch),
      });
    if (!state.night && state.day >= plants.ripeOn) {
      actions.push(
        {
          id: "water-reserve-berries",
          label: "Leave ripe berries for the birds",
          run: () => {
            plants.ripeOn = state.day + habitat.ripeDays;
            plants.reserve = true;
            state.last =
              "You left ripe berries. A flock will visit the branches tomorrow morning.";
            recordNote(
              state,
              "berry-flight",
              habitat.source,
              "Ripe berries left for the birds",
            );
          },
        },
        {
          id: "water-pick-berries",
          label: "Pick ripe streamside berries · 2 food",
          priority: 8,
          run: () => {
            plants.ripeOn = state.day + habitat.ripeDays;
            state.food += 2;
            state.last =
              "You picked two portions. The berries take three dawns to ripen again.";
          },
        },
      );
    }
  }
  for (const side of shores) {
    const site = habitat[side];
    if (!near(state, site)) continue;
    const patch = plants.patches[side];
    actions.push({
      id: `water-read-habitat-${side}`,
      label: `Inspect ${site.name}`,
      run: () => {
        const growth =
          side === "north"
            ? [
                "Grazed slope",
                "Young shoots",
                "Established saplings",
                "Young woodland",
              ][plants.growth]
            : "A damp hollow";
        state.last = `${growth} · ${patch ? stages[patch.stage] : "No wild fruit seedlings"}.`;
        recordNote(state, `fruit-${side}`, site, `${site.name}: ${state.last}`);
      },
    });
    if (patch?.stage === "fruit")
      actions.push({
        id: `water-harvest-fruit-${side}`,
        label: "Harvest the wild fruit · 3 food",
        priority: 8,
        run: () => {
          patch.stage = "spent";
          state.food += 3;
          state.last = "You picked three portions from the wild bushes.";
          recordNote(
            state,
            `fruit-${side}`,
            site,
            `${site.name}: wild fruit picked`,
          );
        },
      });
  }
  return actions;
}
