export function tilledSoilDetails(seeds) {
  return {
    title: "Tilled soil",
    rows: [
      ["Seeds in pack", String(seeds)],
      [
        "Next step",
        seeds > 0
          ? "Use Hand on this plot to plant 1 Seed."
          : "Find Seeds before planting.",
      ],
    ],
  };
}
