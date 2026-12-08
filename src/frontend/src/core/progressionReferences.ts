import type { dataFiles } from "./gameData";
import { invalid } from "./schemaChecks";

export function validateProgressionReferences(
  files: Pick<
    typeof dataFiles,
    "elementAttributes" | "spatialGradient" | "tiles"
  >,
): void {
  const attributes = files.elementAttributes;
  const elementPath = "elementAttributes.json";
  for (const id of Object.keys(files.tiles))
    if (!Object.hasOwn(attributes.adventureTiles, id))
      invalid(`${elementPath}.adventureTiles.${id}`, "missing tile profile");
  const gradient = files.spatialGradient;
  const path = "spatialGradient.json";
  if (gradient.tier.max <= gradient.tier.min)
    invalid(`${path}.tier.max`, "must exceed min");
  for (const [field, span] of Object.entries({
    depth: gradient.depth,
    "distance.adventure": gradient.distance.adventure,
    "distance.survival": gradient.distance.survival,
  })) {
    if (span.end <= span.start)
      invalid(`${path}.${field}.end`, "must exceed start");
  }
  for (const [field, span] of Object.entries(gradient.curves))
    if (span.end < span.start)
      invalid(`${path}.curves.${field}.end`, "must not fall below start");
}
