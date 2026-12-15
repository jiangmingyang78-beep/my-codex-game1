import rules from "../../data/omenRules.json";
import { integer } from "../validate";

const domains = {
  LeyLine: rules.domains.LeyLine,
  CloudQi: rules.domains.CloudQi,
  Celestial: rules.domains.Celestial,
  Starlight: rules.domains.Starlight,
} satisfies typeof rules.domains;
export type Signs = Readonly<Record<keyof typeof domains, boolean>>;

// Signs are supplied by the world. Reading the view never rerolls an omen.
export function dailyOmen(presentDay: number, signs: Signs) {
  integer(presentDay);
  const view = (domain: keyof Signs) => {
    if (typeof signs[domain] !== "boolean") throw new Error("invalid sign");
    return { ...domains[domain], favorable: signs[domain] } as const;
  };
  return {
    presentDay,
    LeyLine: view("LeyLine"),
    CloudQi: view("CloudQi"),
    Celestial: view("Celestial"),
    Starlight: view("Starlight"),
  } as const;
}
