import config from "@/data/encounters.json";
import type { EncounterSetPieceSchema } from "../world/setPieceStamp";

export { resolveEncounter } from "@/core/encounterResolve";

export const encounterTemplates: readonly EncounterSetPieceSchema[] =
  config.setPieces;
export const encounterById = new Map(encounterTemplates.map((p) => [p.id, p]));
