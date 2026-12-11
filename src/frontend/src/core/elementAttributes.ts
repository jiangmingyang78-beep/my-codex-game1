import config from "@/data/elementAttributes.json";

export interface ElementAttributes {
  readonly flammability: number;
  readonly conductivity: number;
  readonly moisture: number;
  readonly hardness: number;
  readonly temperature: number;
  readonly meltAt?: number;
}

const profiles: Readonly<Record<string, ElementAttributes>> = config.profiles;
const { rules } = config;
export const chemistryRules = config.chemistry;

export function acceptsHeat(target: ElementAttributes, heat: number): boolean {
  return (
    target.meltAt !== undefined &&
    target.temperature +
      Math.max(0, heat - target.temperature) *
        target.conductivity *
        rules.heatTransfer >=
      target.meltAt
  );
}
const fallback = profiles[config.fallbackProfile];

function fromTable(
  table: Readonly<Record<string, string>>,
  key: string | number,
) {
  return Object.hasOwn(table, key) ? profiles[table[key]] : undefined;
}

export const adventureTileAttributes = (id: string) =>
  fromTable(config.adventureTiles, id) ?? fallback;
export const survivalTileAttributes = (id: number) =>
  fromTable(config.survivalTiles, id) ?? fallback;
export const objectAttributes = (kind: string, item?: string) =>
  (item === undefined ? undefined : fromTable(config.nodeItems, item)) ??
  fromTable(config.objectKinds, kind) ??
  fallback;
export const mineralAttributes = (id: string) =>
  fromTable(config.minerals, id) ?? fallback;
export const interactionAttributes = (kind: string) =>
  fromTable(config.interactionKinds, kind) ?? fallback;
export const wetSurfaceAttributes = {
  ...profiles[config.waterProfile],
  moisture: rules.meltwaterMoisture,
};

export function surfaceWithObject(
  surface: ElementAttributes,
  object: ElementAttributes,
): ElementAttributes {
  return {
    ...object,
    moisture: Math.max(surface.moisture, object.moisture),
    conductivity: Math.max(surface.conductivity, object.conductivity),
    ...(surface.meltAt !== undefined && {
      meltAt: surface.meltAt,
      temperature: surface.temperature,
    }),
  };
}
export const snowAttributes = profiles[config.snowProfile];
export const vegetationAttributes = profiles[config.vegetationProfile];
export const precipitationMoisture = (weatherId: string) =>
  (config.weatherMoisture as Readonly<Record<string, number>>)[weatherId] ?? 0;

type ElementReaction = {
  flammability: number;
  extinguished: boolean;
  melts: boolean;
};

/** Heat and wetness are evaluated from each cell's properties, independent of its ID. */
export function resolveElementReaction(
  target: ElementAttributes,
  airMoisture: number,
  neighboringMoisture: number,
  sourceTemperature: number,
  result: ElementReaction = {
    flammability: 0,
    extinguished: false,
    melts: false,
  },
) {
  const moisture = Math.max(
    target.moisture,
    airMoisture,
    neighboringMoisture * rules.wetSpread,
  );
  const temperature =
    target.temperature +
    Math.max(0, sourceTemperature - target.temperature) *
      target.conductivity *
      rules.heatTransfer;
  result.flammability = target.flammability * (1 - moisture);
  result.extinguished = moisture >= rules.wetExtinguish;
  result.melts =
    target.meltAt !== undefined &&
    temperature >= target.meltAt &&
    temperature > target.temperature;
  return result;
}

export const fireTemperature = (intensity: number) =>
  rules.fireTemperature * intensity;
export type WorkTool = keyof typeof config.tools;

export function assessHarvest(tool: WorkTool, target: ElementAttributes) {
  const level = config.tools[tool];
  return {
    allowed: level >= target.hardness,
    timeMultiplier: Math.max(
      rules.minimumWorkMultiplier,
      (Math.max(1, target.hardness) / level) ** rules.workPowerExponent,
    ),
  };
}
