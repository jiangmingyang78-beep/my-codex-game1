import gear from "../data/gear.json";
import type { Bonus } from "./combat/types";

/**
 * Eternal's equipment choice as a Past starting loadout (card 1.6).
 * The rules follow the old Eternal loadout, read from
 * src/frontend/src/systems/eternal/: Standard allows at most one
 * weapon and two pieces of gear, Free allows any number, and
 * switching to Standard drops the extras (earlier items in the list
 * win). Names, descriptions and numbers live in past/data/gear.json;
 * the old hero had 6 health and 1 attack, so the old numbers are
 * shares of those. Nothing here reads or writes a save: a loadout is
 * chosen before a run and becomes part of the sim bonus.
 */
export type LoadoutMode = "standard" | "free";
export type GearKind = "weapon" | "gear";

export interface GearItem {
  id: string;
  kind: GearKind;
  name: string;
  description: string;
  bonus: Bonus;
}

// JSON imports widen string unions to string; gear.test.ts checks the shape.
export const GEAR_ITEMS = gear.items as unknown as readonly GearItem[];

export const STANDARD_LIMITS: Record<GearKind, number> = { weapon: 1, gear: 2 };

export function gearItem(id: string): GearItem {
  const item = GEAR_ITEMS.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`unknown gear ${id}`);
  return item;
}

/** Selected ids of one kind, in gear-list order. */
export function selectedOfKind(selected: readonly string[], kind: GearKind): string[] {
  return GEAR_ITEMS.filter((item) => item.kind === kind && selected.includes(item.id)).map(
    (item) => item.id,
  );
}

export interface ToggleResult {
  selected: string[];
  /** Why the item was not taken, when it was not. */
  message?: string;
}

/**
 * Take or put back one item. In Standard, taking a weapon puts the
 * other weapon back, and a third piece of gear is refused; Free
 * takes and returns anything. Unknown ids throw.
 */
export function toggleGear(
  selected: readonly string[],
  mode: LoadoutMode,
  id: string,
): ToggleResult {
  const item = gearItem(id);
  if (selected.includes(id)) {
    return { selected: selected.filter((candidate) => candidate !== id) };
  }
  if (mode === "standard" && item.kind === "gear") {
    if (selectedOfKind(selected, "gear").length >= STANDARD_LIMITS.gear) {
      return {
        selected: [...selected],
        message: "Standard allows 2 pieces of gear. Put one back first.",
      };
    }
  }
  const kept =
    mode === "standard" && item.kind === "weapon"
      ? selected.filter((candidate) => gearItem(candidate).kind !== "weapon")
      : [...selected];
  return { selected: [...kept, id] };
}

/** Switching to Standard drops the extras; earlier items in the list win. */
export function setLoadoutMode(
  selected: readonly string[],
  mode: LoadoutMode,
): string[] {
  if (mode === "free") return [...selected];
  const kept = new Set<string>([
    ...selectedOfKind(selected, "weapon").slice(0, STANDARD_LIMITS.weapon),
    ...selectedOfKind(selected, "gear").slice(0, STANDARD_LIMITS.gear),
  ]);
  return GEAR_ITEMS.filter((item) => kept.has(item.id)).map((item) => item.id);
}

/**
 * Add two starting bonuses. Shares and seconds add up; a block
 * interval keeps the shorter one, since two blocks cannot both be
 * the next one.
 */
export function addBonus(a: Bonus, b: Bonus): Bonus {
  const out: Record<string, number> = { ...a };
  for (const [key, value] of Object.entries(b)) {
    if (value === undefined) continue;
    if (key === "blockEverySec") {
      out[key] = out[key] === undefined ? value : Math.min(out[key], value);
    } else {
      out[key] = (out[key] ?? 0) + value;
    }
  }
  return out;
}

/** The starting bonus a loadout adds, on top of what has been learned. */
export function gearBonus(selected: readonly string[]): Bonus {
  let bonus: Bonus = {};
  for (const id of selected) bonus = addBonus(bonus, gearItem(id).bonus);
  return bonus;
}
