import {
  type RecipeDef,
  type RunState,
  type Systems,
  itemName,
  reasonMessage,
} from "@/core";
import {
  countOf,
  freeSpace,
  recipeShortfall,
  unlitRelaySlots,
} from "@/systems";
import type { CraftView, RecipeCategory, RecipeRow } from "../ui/store";

function maxCampLevel(sys: Systems): number {
  return Math.max(
    ...Object.keys(sys.data.balance.camp.radiiTilesByLevel).map(Number),
  );
}

/** Why a recipe cannot be crafted regardless of materials, or null. Mirrors craft()'s gates for display only. */
function blockedReason(
  state: RunState,
  sys: Systems,
  recipe: RecipeDef,
  campLevelCap: number,
): string | null {
  if (state.campLevel < recipe.minCampLevel) {
    return reasonMessage("camp_level_too_low", { need: recipe.minCampLevel });
  }
  const exact = recipe.constraints?.exactCampLevel;
  if (exact !== undefined && state.campLevel !== exact) {
    return reasonMessage(
      state.campLevel > exact ? "already_upgraded" : "camp_level_too_low",
      {
        need: recipe.minCampLevel,
      },
    );
  }
  const out = recipe.output;
  if (out.type === "camp_level") {
    return out.level > campLevelCap ? reasonMessage("camp_level_max") : null;
  }
  if (
    recipe.constraints?.uniqueOutput &&
    countOf(state.inventory, out.id) > 0
  ) {
    return reasonMessage("already_owned");
  }
  if (recipe.constraints?.inventoryCapSource === "unlit_relay_socket_count") {
    if (
      unlitRelaySlots(state, sys) - countOf(state.inventory, out.id) <
      out.count
    ) {
      return reasonMessage("no_free_relay_slot");
    }
  }
  const spent = recipe.inputs[out.id] ?? 0;
  if (freeSpace(sys.data, state.inventory, out.id) + spent < out.count) {
    return reasonMessage("inventory_full");
  }
  return null;
}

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
  campLevelCap: number,
): RecipeRow {
  const out = recipe.output;
  const gaps = recipeShortfall(state, sys, recipe.id);
  const description =
    out.type === "item"
      ? (sys.data.items.get(out.id)?.description ?? "")
      : "Expand the fire ring of the camp fire and unlock the higher-level formula.";
  return {
    id: recipe.id,
    name: recipe.name,
    outputItemId: out.type === "item" ? out.id : null,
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
    materials: Object.entries(recipe.inputs).map(([itemId, need]) => ({
      itemId,
      name: itemName(sys.data, itemId),
      need,
      have: countOf(state.inventory, itemId),
    })),
    levelChange:
      out.type === "camp_level"
        ? `Camp fire lv${state.campLevel} → Lv.${out.level}`
        : null,
    minCampLevel: recipe.minCampLevel,
    blockedReason: blockedReason(state, sys, recipe, campLevelCap),
    shortfallText:
      gaps.length > 0
        ? `Missing ${gaps.map((g) => `${itemName(sys.data, g.itemId)} ×${g.missing}`).join(", ")}`
        : null,
  };
}

/** Read-only recipe list for the camp panel, rebuilt after every craft. */
export function buildCraftView(state: RunState, sys: Systems): CraftView {
  const campLevelCap = maxCampLevel(sys);
  // Stable sort preserves the definition order of recipes with the same level.
  const rows = sys.data.recipeList
    .slice()
    .sort((a, b) => a.minCampLevel - b.minCampLevel)
    .map((recipe) => rowFor(state, sys, recipe, campLevelCap));
  return {
    campLevel: state.campLevel,
    maxCampLevel: campLevelCap,
    rows,
    relayKits: countOf(state.inventory, "relay_kit"),
    unlitRelays: unlitRelaySlots(state, sys),
  };
}
