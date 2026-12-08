import {
  type Check,
  count,
  fields,
  invalid,
  list,
  natural,
  nonnegative,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  record,
  shape,
} from "@/core/schemaChecks";
import { hex, tuple } from "./checks";

const validateTypes = shape(
  fields(
    "chip streak smoke leaf puff ember ripple debris flake fly spore star petal",
    natural,
  ),
);

function numericExpression(check: Check): Check {
  return (value, path) => {
    if (!Array.isArray(value)) return check(value, path);
    if (value[0] === "$mod")
      return tuple(oneOf("$mod"), count, check, check)(value, path);
    if (value[0] === "$chance")
      return tuple(oneOf("$chance"), ratio, check, check)(value, path);
    tuple(check, check)(value, path);
    if (value[0] > value[1]) invalid(`${path}[1]`, "maximum below minimum");
  };
}

function colorExpression(ambient: boolean, second: boolean): Check {
  const tokens = ambient ? [] : ["$color", "$bright", "$deep"];
  if (second) tokens.push("$c0");
  const check: Check = (value, path) => {
    if (!Array.isArray(value)) {
      if (typeof value !== "string" || !tokens.includes(value))
        hex(value, path);
      return;
    }
    switch (value[0]) {
      case "$shift":
        return tuple(oneOf("$shift"), check, number(-1, 1))(value, path);
      case "$mod":
        return tuple(oneOf("$mod"), count, check, check)(value, path);
      case "$chance":
        return tuple(oneOf("$chance"), ratio, check, check)(value, path);
      case "$roll":
        if (ambient)
          return tuple(oneOf("$roll"), ratio, check, check)(value, path);
        break;
      case "$pick":
        if (ambient)
          return tuple(oneOf("$pick"), oneOf("palette"))(value, path);
        break;
    }
    invalid(`${path}[0]`, "unsupported color expression");
  };
  return check;
}

export function validateParticles(value: unknown, path: string) {
  const types = record(record(value, path).types, `${path}.types`);
  validateTypes(types, `${path}.types`);
  const used = new Set();
  for (const [key, type] of Object.entries(types)) {
    if (used.has(type))
      invalid(`${path}.types.${key}`, "duplicate render type id");
    used.add(type);
  }

  function emission(ambient: boolean) {
    return shape({
      type: oneOf(...Object.keys(types)),
      life: numericExpression(positive),
      s0: numericExpression(nonnegative),
      s1: numericExpression(nonnegative),
      c0: colorExpression(ambient, false),
      c1: colorExpression(ambient, true),
      ...fields("z dx dy dz xOff yOff", optional(numericExpression(number()))),
      sp: optional(numericExpression(nonnegative)),
      ...fields("spX spY", optional(nonnegative)),
      ...fields("grav dyScale", optional(number())),
      drag: optional(nonnegative),
      bounce: optional(ratio),
      glow: optional(ratio),
      ...(ambient
        ? {}
        : {
            count: optional((v, p) => {
              if (v !== "$count") natural(v, p);
            }),
            minCount: optional(natural),
            aim: optional(oneOf("aim", "dust", "full")),
          }),
    });
  }

  const gradient = list(tuple(ratio, ratio), 2);
  shape({
    types: validateTypes,
    leafFrames: list(
      list(tuple(number(), number(), number(), positive, positive), 1),
      1,
    ),
    glowStops: gradient,
    softStops: gradient,
    sparks: shape(
      fields(
        "metal wood stone water dust ember magic",
        shape({
          layers: list(emission(false), 1),
          leafIfColor: optional(hex),
          smokeChance: optional(ratio),
        }),
      ),
    ),
    ambient: shape(
      fields(
        "snow sandStreak ashStreak sandFlake ashFlake firefly spore petal leaf pollen",
        emission(true),
      ),
    ),
    leafPalettes: shape(fields("pine meadow forest", list(hex, 1))),
  })(value, path);
}
