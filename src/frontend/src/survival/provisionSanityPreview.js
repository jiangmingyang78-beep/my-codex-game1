import {
  canRestoreSanity,
  restoreFoodSanity,
} from "../core/survivalCouplingSystem.ts";

const at = { x: 0, y: 0 };

export function previewFoodSanity(condition, id) {
  // Use the actual capped recovery rule, but keep tier changes and events local.
  if (!canRestoreSanity(condition, id)) return 0;
  return restoreFoodSanity({ ...condition }, id, at, []);
}
