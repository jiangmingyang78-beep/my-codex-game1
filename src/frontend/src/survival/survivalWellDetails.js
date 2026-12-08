import {
  campProjectEffects,
  campProjects,
} from "../systems/survival/campProjects.ts";

export function survivalWellDetails(run) {
  return {
    title: run.well.name,
    rows: [
      ["Manual refill", "Use the Watering Can on this well."],
      [
        "Automatic refill",
        run.campProjectDone("wellhead")
          ? `Within ${campProjectEffects.wellAutoRefillTiles} tiles with the Watering Can equipped.`
          : `Complete ${campProjects.wellhead.name} in Camp.`,
      ],
    ],
  };
}
