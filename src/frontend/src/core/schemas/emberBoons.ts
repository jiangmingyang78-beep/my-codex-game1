import {
  BOON_MODIFIER_KEYS,
  BOON_OFFER_SIZE,
  BOON_WEIGHTS,
} from "@/systems/combat/emberBoons";
import {
  count,
  invalid,
  list,
  oneOf,
  optional,
  positive,
  record,
  shape,
  string,
} from "../schemaChecks";

const modifierShape = shape(
  Object.fromEntries(
    BOON_MODIFIER_KEYS.map((key) => [
      key,
      optional(key === "iceRiposteRadius" ? count : positive),
    ]),
  ),
);

export const emberBoonSchema = shape({
  boons: list(
    shape({
      id: string,
      name: string,
      desc: string,
      rarity: oneOf(...Object.keys(BOON_WEIGHTS)),
      tags: list(string, 1),
      modifiers(value, path) {
        modifierShape(value, path);
        if (!Object.keys(record(value, path)).length)
          invalid(path, "expected at least one modifier");
      },
    }),
    BOON_OFFER_SIZE,
  ),
});
