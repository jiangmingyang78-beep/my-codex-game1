import { recordNote } from "./fieldNotes";
import type { ForestState } from "./state";
import { near } from "./terrain";
import { type WaterAction, geography, shores } from "./waterState";

const { habitat } = geography;
const stages = {
  seed: "Fresh seeds",
  sprout: "New shoots",
  fruit: "Ripe wild berries",
  spent: "Previously picked bushes",
  lost: "Failed seedlings",
};

function describeFruitBirds(minute: number, destination: string) {
  if (minute >= habitat.birdDepart)
    return `The birds visited ${destination} earlier today.`;
  if (minute >= habitat.birdLand)
    return `The birds have reached ${destination}.`;
  return `The birds are flying toward ${destination}.`;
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
          ? describeFruitBirds(state.minute, habitat[seen].name)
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
        if (side === "north" && patch?.stage === "seed")
          state.last += ` These seeds need established saplings or young woodland at dawn on Day ${patch.day + habitat.sproutDays}.`;
        if (patch?.stage === "sprout") {
          const ripeDay = Math.max(state.day + 1, patch.day + habitat.ripeDays);
          state.last += ` Ripens at dawn on Day ${ripeDay}.`;
        }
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
