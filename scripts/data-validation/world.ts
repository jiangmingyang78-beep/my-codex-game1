import type { GameData } from "@/core/dataTypes";
import { type LdtkProjectJson, setPieceFromLdtk } from "@/core/ldtkSetPiece";
import { count, invalid, record, string } from "@/core/schemaChecks";
import { adventureSource } from "../../tools/map-viewer/adapters/adventureAdapter";
import { validateOverrides } from "../../tools/map-viewer/state/validateOverrides";
import { entryList } from "./checks";

export function validateEncounterLevels(value: unknown, path: string) {
  const levels = entryList(record(value, path).levels, `${path}.levels`, 1);
  const identifiers = new Set<string>();
  for (const [i, level] of levels.entries()) {
    const field = `${path}.levels[${i}]`;
    const { identifier, pxWid, pxHei } = record(level, field);
    string(identifier, `${field}.identifier`);
    count(pxWid, `${field}.pxWid`);
    count(pxHei, `${field}.pxHei`);
    const name = String(identifier);
    if (identifiers.has(name))
      invalid(`${field}.identifier`, "duplicate level");
    identifiers.add(name);
  }
  for (const [i, name] of [...identifiers].entries()) {
    try {
      setPieceFromLdtk(value as LdtkProjectJson, name);
    } catch (error) {
      invalid(
        `${path}.levels[${i}]`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}

export function validateWorldOverrides(
  value: unknown,
  path: string,
  data: GameData,
) {
  const [issue] = validateOverrides(
    value,
    adventureSource()(),
    new Set(data.items.keys()),
    new Set(data.enemies.keys()),
    new Set(data.regions.keys()),
  );
  if (issue) invalid([path, ...issue.path].join("."), issue.message);
}
