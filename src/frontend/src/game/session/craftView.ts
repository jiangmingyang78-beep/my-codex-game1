import {
  type RecipeDef,
  type RunState,
  type Systems,
  itemName,
  reasonMessage,
} from "@/core";
import {
  countOf,
  craftAvailability,
  maxCampLevel,
  unlitRelaySlots,
} from "@/systems";
import { itemCraftBatchCount } from "@/systems/craftBatch";
import type { CraftView, RecipeCategory, RecipeRow } from "../ui/store";

function categoryFor(sys: Systems, recipe: RecipeDef): RecipeCategory {
  if (recipe.output.type !== "item") return "camp";
  const itemType = sys.data.items.get(recipe.output.id)?.type;
  if (itemType === "equipment") return "equipment";
  if (
    itemType === "food" ||
    itemType === "medicine" ||
    itemType === "consumable"
  ) {
    return "supply";
  }
  return "camp";
}

function rowFor(
  state: RunState,
  sys: Systems,
  recipe: RecipeDef,
  unlitRelays: number,
): RecipeRow {
  const out = recipe.output;
  const availability = craftAvailability(state, sys, recipe.id);
  const materials = Object.entries(recipe.inputs).map(([itemId, need]) => ({
    itemId,
    name: itemName(sys.data, itemId),
    need,
    have: countOf(state.inventory, itemId),
  }));
  const gaps = "shortfall" in availability ? availability.shortfall : undefined;
  const description =
    out.type === "item"
      ? (sys.data.items.get(out.id)?.description ?? "")
      : "Expand the fire ring of the camp fire and unlock the higher-level formula.";
  return {
    id: recipe.id,
    name: recipe.name,
    outputItemId: out.type === "item" ? out.id : null,
    batchOutputCount:
      availability.ok && out.type === "item"
        ? out.count *
          itemCraftBatchCount(
            recipe,
            sys.data,
            state.inventory,
            () => unlitRelays,
          )
        : null,
    unlocked: state.unlockedRecipeIds.has(recipe.id),
    unread: state.unreadRecipeIds.has(recipe.id),
    hint: [
      ...(recipe.unlockOnPickup ?? []).map(
        (id) => `Get in${itemName(sys.data, id)}`,
      ),
      ...(recipe.unlockOnCampProject ?? []).map((id) => {
        const upgrade = sys.data.recipes.get(id);
        if (upgrade) return `Complete ${upgrade.name}`;
        const region = sys.data.regionList.find((r) => r.relaySocketId === id);
        return `Light it up${region?.name ?? ""}Relay Brazier`;
      }),
    ].join("Or"),
    description,
    category: categoryFor(sys, recipe),
    materials,
    levelChange:
      out.type === "camp_level" && state.campLevel < out.level
        ? `Campfire Lv. ${state.campLevel} → Lv. ${out.level}`
        : null,
    minCampLevel: recipe.minCampLevel,
    blockedReason:
      availability.ok || availability.reason === "missing_material"
        ? null
        : availability.reason === "already_upgraded"
          ? "Upgrade complete"
          : reasonMessage(availability.reason, availability.detail),
    shortfallText: gaps
      ? `Missing ${gaps.map((g) => `${itemName(sys.data, g.itemId)} ×${g.missing}`).join(", ")}`
      : null,
  };
}

/** Read-only recipe list for the camp panel, rebuilt after every craft. */
export function buildCraftView(state: RunState, sys: Systems): CraftView {
  const campLevelCap = maxCampLevel(sys);
  const unlitRelays = unlitRelaySlots(state, sys);
  // Stable sort preserves the definition order of recipes with the same level.
  const rows = sys.data.recipeList
    .slice()
    .sort((a, b) => a.minCampLevel - b.minCampLevel)
    .map((recipe) => rowFor(state, sys, recipe, unlitRelays));
  return {
    campLevel: state.campLevel,
    maxCampLevel: campLevelCap,
    rows,
    relayKits: countOf(state.inventory, "relay_kit"),
    unlitRelays,
  };
}
