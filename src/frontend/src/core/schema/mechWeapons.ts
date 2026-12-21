import {
  type InferCheck,
  invalid,
  list,
  number,
  oneOf,
  shape,
  string,
  variant,
} from "../schemaChecks";

export const weaponVerb = oneOf("guide", "mend", "illuminate", "listen");
const single = number(1, 1, true);
const weapon = variant("id", {
  canalHook: {
    verb: oneOf("mend"),
    anchor: oneOf("canal"),
    era: oneOf("past"),
    eraQuestion: string,
    crossEraEcho: oneOf("canal"),
    action: oneOf("pullSiltStone"),
    route: shape({
      id: oneOf("followOldChannel"),
      materials: oneOf("less"),
      extraDays: single,
    }),
  },
  woodBell: {
    verb: oneOf("listen"),
    anchor: oneOf("ancientTree"),
    era: oneOf("present"),
    eraQuestion: string,
    crossEraEcho: oneOf("grove"),
    preview: oneOf("deerPaths"),
  },
  emberWick: {
    verb: oneOf("illuminate"),
    anchor: oneOf("lighthouse"),
    beaconId: oneOf("final_beacon"),
    era: oneOf("past"),
    eraQuestion: string,
    crossEraEcho: oneOf("grove"),
    token: shape({ tag: oneOf("Lighthouse.Wick.Lit"), slots: single }),
    futureNightView: oneOf("migrationLightPath"),
  },
});
export type MechWeapon = InferCheck<typeof weapon>;

export function checkMechWeapons(
  value: unknown,
  path: string,
): asserts value is MechWeapon[] {
  list(weapon, 3, 3)(value, path);
  const ids = new Set<string>();
  for (const row of value as MechWeapon[]) {
    weaponVerb(row.verb, path);
    if (ids.has(row.id)) invalid(path, "duplicate weapon");
    ids.add(row.id);
    if (
      row.verb === "listen" &&
      /\b(good|bad)\b|[好坏]/iu.test(row.eraQuestion)
    )
      invalid(path, "expected a neutral observation");
    if (row.eraQuestion.includes("Weather.Override"))
      invalid(path, "reserved weather capability");
  }
}
