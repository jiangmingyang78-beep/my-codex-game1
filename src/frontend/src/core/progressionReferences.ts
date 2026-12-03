import { keys, reference } from "./dataReferences";
import type { dataFiles } from "./gameData";
import { invalid } from "./schemaChecks";

export function validateProgressionReferences(
  files: Pick<
    typeof dataFiles,
    | "elementAttributes"
    | "spatialGradient"
    | "tiles"
    | "weather"
    | "survivalCatalog"
  >,
  items: ReadonlyMap<string, unknown>,
  regions: readonly { id: string }[],
): void {
  const attributes = files.elementAttributes;
  const elementPath = "elementAttributes.json";
  const profiles = new Set(Object.keys(attributes.profiles));
  for (const field of [
    "fallbackProfile",
    "vegetationProfile",
    "snowProfile",
    "waterProfile",
  ] as const)
    reference(profiles, attributes[field], `${elementPath}.${field}`);
  for (const field of [
    "adventureTiles",
    "survivalTiles",
    "objectKinds",
    "nodeItems",
    "minerals",
    "interactionKinds",
  ] as const)
    for (const [id, profile] of Object.entries(attributes[field]))
      reference(profiles, profile, `${elementPath}.${field}.${id}`);
  keys(items, attributes.nodeItems, `${elementPath}.nodeItems`);
  keys(
    new Set(files.weather.weathers.map(({ id }) => id)),
    attributes.weatherMoisture,
    `${elementPath}.weatherMoisture`,
  );
  for (const id of Object.keys(files.tiles))
    if (!Object.hasOwn(attributes.adventureTiles, id))
      invalid(`${elementPath}.adventureTiles.${id}`, "missing tile profile");
  keys(
    new Set(Object.keys(files.tiles)),
    attributes.adventureTiles,
    `${elementPath}.adventureTiles`,
  );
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
  keys(
    new Set(regions.map(({ id }) => id)),
    gradient.regionDepth,
    `${path}.regionDepth`,
  );
  const minerals = new Set(
    Object.values(files.survivalCatalog)
      .flat()
      .filter((row) => row[1] === "stock")
      .map((row) => row[2]),
  );
  keys(minerals, attributes.minerals, `${elementPath}.minerals`);
  keys(minerals, gradient.oreRarity, `${path}.oreRarity`);
  keys(items, gradient.lootRarity, `${path}.lootRarity`);
  reference(items, gradient.compass.itemId, `${path}.compass.itemId`);
}
