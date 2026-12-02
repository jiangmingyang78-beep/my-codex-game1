import levels from "@/data/encounterLevels.json";
import type { EncounterSetPieceSchema } from "@/systems/world/setPieceStamp";
import { type LdtkProjectJson, setPieceFromLdtk } from "./ldtkSetPiece";

export function resolveEncounter(
  piece: EncounterSetPieceSchema,
): EncounterSetPieceSchema {
  if (!piece.ldtkLevelRef) return piece;
  const stamp = setPieceFromLdtk(
    levels as unknown as LdtkProjectJson,
    piece.ldtkLevelRef,
  );
  if (
    stamp.footprint.w !== piece.footprint.w ||
    stamp.footprint.h !== piece.footprint.h
  )
    throw new Error(`The LTtk layout does not match the template: ${piece.id}`);
  return { ...piece, ...stamp };
}
