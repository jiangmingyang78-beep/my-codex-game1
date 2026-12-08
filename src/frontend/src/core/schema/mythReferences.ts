import type { dataFiles } from "../gameData";
import { invalid } from "../schemaChecks";

export function validateMythReferences(
  files: Pick<typeof dataFiles, "mythTrees" | "mythFacilities">,
) {
  files.mythTrees.forEach(({ effect }, i) => {
    if (
      (effect.minDistance ?? 0) >
      (effect.maxDistance ?? Number.POSITIVE_INFINITY)
    )
      invalid(
        `mythTrees.json[${i}].effect.maxDistance`,
        "maximum below minimum",
      );
  });
  files.mythFacilities.forEach(({ parameters }, i) => {
    if (
      (parameters.minSpan ?? 0) >
      (parameters.maxSpan ?? Number.POSITIVE_INFINITY)
    )
      invalid(
        `mythFacilities.json[${i}].parameters.maxSpan`,
        "maximum below minimum",
      );
  });
}
