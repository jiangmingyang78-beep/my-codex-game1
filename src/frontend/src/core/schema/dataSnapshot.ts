import { type DataInputs, validatePreparedGameData } from "../dataValidator";
import type { dataFiles } from "../gameData";
import type { ReadHeroSheet } from "./auxiliary/art";
import { validateAuxiliaryData } from "./auxiliary/auxiliary";
import { prepareBlueprints } from "./prepareBlueprints";

/** Stage a complete authored snapshot without publishing any active tables. */
export function validateDataSnapshot(
  input: DataInputs,
  tables: ReadonlyMap<string, unknown>,
  readHeroSheet: ReadHeroSheet,
) {
  const files = prepareBlueprints(input) as typeof dataFiles;
  const auxiliary = Object.fromEntries(
    [...tables].map(([file, value]) => [file.slice(0, -5), value]),
  );
  const { data, graph } = validatePreparedGameData(files, auxiliary, input);
  const checked = validateAuxiliaryData(tables, data, files, readHeroSheet);
  return { files, data, graph, checked };
}
