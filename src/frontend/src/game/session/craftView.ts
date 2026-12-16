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

function blockedReasonFor(
  availability: ReturnType<typeof craftAvailability>,
  unlitRelays: number,
  relayPackCapacity: number | undefined,
): string | null {
  if (availability.ok || availability.reason === "missing_material")
    return null;
  if (availability.reason === "already_upgraded") return "Upgrade complete";
  if (availability.reason === "no_free_relay_slot") {
    return unlitRelays > 0
      ? "You already carry a Relay Brazier for every unlit fire station."
      : "No unlit fire stations remain.";
  }
  if (
    availability.reason === "inventory_full" &&
    relayPackCapacity !== undefined
  )
    return `Your pack holds up to ${relayPackCapacity} Relay Braziers. Use one at a fire station first.`;
  return reasonMessage(availability.reason, availability.detail);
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
  const item = out.type === "item" ? sys.data.items.get(out.id) : undefined;
  const description =
    out.type !== "item"
      ? "The fire lights a larger area and supports higher-tier recipes."
      : out.count > 1
        ? `One craft makes ${itemName(sys.data, out.id)} ×${out.count}. ${item?.description ?? ""}`.trimEnd()
        : (item?.description ?? "");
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
        (id) => `pick up ${itemName(sys.data, id)}`,
      ),
      ...(recipe.unlockOnCampProject ?? []).map((id) => {
        const upgrade = sys.data.recipes.get(id);
        if (upgrade) return `complete “${upgrade.name}”`;
        const region = sys.data.regionList.find((r) => r.relaySocketId === id);
        return region
          ? `light the Relay Brazier at ${region.name}`
          : "light the linked Relay Brazier";
      }),
    ].join(" or "),
    description,
    category: categoryFor(sys, recipe),
    materials,
    levelChange:
      out.type === "camp_level" && state.campLevel < out.level
        ? `Campfire Lv. ${state.campLevel} → Lv. ${out.level}`
        : null,
    minCampLevel: recipe.minCampLevel,
    blockedReason: blockedReasonFor(
      availability,
      unlitRelays,
      out.type === "item" && out.id === "relay_kit"
        ? sys.data.items.get(out.id)?.maxStack
        : undefined,
    ),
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
