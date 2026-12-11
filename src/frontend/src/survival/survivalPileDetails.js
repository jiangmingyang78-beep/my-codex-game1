import { PICKUP_REACH, SIZE } from "./config.js";

export function survivalPileDetails(pile, age, labels) {
  return {
    title: "Ground items",
    rows: [
      ...Object.entries(pile.items).map(([item, count]) => [
        labels[item],
        String(count),
      ]),
      [
        "Pickup",
        age < pile.landsAt
          ? "Wait for the items to land."
          : `Walk within ${PICKUP_REACH / SIZE} tiles to collect automatically.`,
      ],
    ],
  };
}
