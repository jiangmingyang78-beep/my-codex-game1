import type { RecipeDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import { reasonMessage } from "@/core/messages";
import type { ActionResult, GameEvent, RunState, Systems } from "@/core/types";
import { discoverRecipes } from "@/systems/recipeBook";
import { inkAdjustedMaxHp } from "./ink/inkWorldSim";
import { addItem, countOf, freeSpace, removeItems } from "./inventory";
import { heroMaxHp } from "./itemEffects";

interface Shortfall {
  itemId: string;
  need: number;
  have: number;
  missing: number;
}

/** Per-material gaps for a recipe; empty when every input is available. */
function recipeShortfall(state: RunState, recipe: RecipeDef): Shortfall[] {
  const gaps: Shortfall[] = [];
  for (const itemId in recipe.inputs) {
    const need = recipe.inputs[itemId];
    const have = countOf(state.inventory, itemId);
    if (have < need) gaps.push({ itemId, need, have, missing: need - have });
  }
  return gaps;
}

/** Number of relay sockets on the map that are not lit yet. */
export function unlitRelaySlots(state: RunState, sys: Systems): number {
  let n = 0;
  for (const id of sys.data.relaySocketIds) {
    if (sys.world.objects.has(id) && !state.changesByObjectId[id]?.lit) n++;
  }
  return n;
}

function refuse(
  state: RunState,
  recipeId: string,
  reason: string,
  detail?: Record<string, unknown>,
): ActionResult {
  const { hero } = state;
  return {
    ok: false,
    reason,
    detail,
    events: [
      makeEvent(EVT.craftRefused, hero.x, hero.y, {
        recipeId,
        reason,
        message: reasonMessage(reason, detail),
        ...detail,
      }),
    ],
  };
}

function denied(reason: string, detail?: Record<string, unknown>) {
  return { ok: false as const, reason, detail };
}

export function maxCampLevel(sys: Systems): number {
  return Math.max(
    ...Object.keys(sys.data.balance.camp.radiiTilesByLevel).map(Number),
  );
}

/** Evaluates the same conditions for preview and for the command. */
export function craftAvailability(
  state: RunState,
  sys: Systems,
  recipeId: string,
) {
  const { data, world } = sys;
  const recipe = data.recipes.get(recipeId);
  if (!recipe) return denied("unknown_recipe");
  if (!state.unlockedRecipeIds.has(recipeId)) return denied("recipe_locked");
  const reach = data.balance.hero.interactRangeTiles * data.tileSize * 2;
  if (
    Math.hypot(
      state.hero.x - world.campfire.x,
      state.hero.y - world.campfire.y,
    ) > reach
  ) {
    return denied("station_too_far");
  }
  if (state.campLevel < recipe.minCampLevel) {
    return denied("camp_level_too_low", {
      need: recipe.minCampLevel,
    });
  }
  const exact = recipe.constraints?.exactCampLevel;
  if (exact !== undefined && state.campLevel !== exact) {
    return denied(
      state.campLevel > exact ? "already_upgraded" : "camp_level_too_low",
    );
  }
  const out = recipe.output;
  if (out.type === "item") {
    if (
      recipe.constraints?.uniqueOutput &&
      countOf(state.inventory, out.id) > 0
    ) {
      return denied("already_owned", { itemId: out.id });
    }
    if (recipe.constraints?.inventoryCapSource === "unlit_relay_socket_count") {
      const room =
        unlitRelaySlots(state, sys) - countOf(state.inventory, out.id);
      if (room < out.count) return denied("no_free_relay_slot");
    }
  } else if (out.level > maxCampLevel(sys)) {
    return denied("camp_level_max");
  }
  const gaps = recipeShortfall(state, recipe);
  if (gaps.length > 0) {
    return {
      ...denied("missing_material", { shortfall: gaps }),
      shortfall: gaps,
    };
  }
  if (out.type === "item") {
    // Inputs are consumed before the grant, so an output that is also an input frees its own space.
    const spent = recipe.inputs[out.id] ?? 0;
    if (freeSpace(data, state.inventory, out.id) + spent < out.count) {
      return denied("inventory_full", { itemId: out.id });
    }
  }

  return { ok: true as const, recipe };
}

/** Checks the current state before consuming any materials. */
export function craft(
  state: RunState,
  sys: Systems,
  recipeId: string,
  batch = false,
): ActionResult {
  const availability = craftAvailability(state, sys, recipeId);
  if (!availability.ok)
    return refuse(state, recipeId, availability.reason, availability.detail);
  const { recipe } = availability;
  const { data, world } = sys;
  const out = recipe.output;
  let batches = 1;
  if (batch && out.type === "item" && !recipe.constraints?.uniqueOutput) {
    const room = freeSpace(data, state.inventory, out.id);
    const added = out.count - (recipe.inputs[out.id] ?? 0);
    const limits = Object.entries(recipe.inputs).map(([id, need]) =>
      Math.floor(countOf(state.inventory, id) / need),
    );
    if (added > 0) limits.push(Math.floor(room / added));
    if (recipe.constraints?.inventoryCapSource === "unlit_relay_socket_count") {
      limits.push(
        Math.floor(
          (unlitRelaySlots(state, sys) - countOf(state.inventory, out.id)) /
            out.count,
        ),
      );
    }
    const maximum = Math.min(...limits);
    if (Number.isFinite(maximum)) batches = Math.max(1, maximum);
  }
  const costs =
    batches === 1
      ? recipe.inputs
      : Object.fromEntries(
          Object.entries(recipe.inputs).map(([id, count]) => [
            id,
            count * batches,
          ]),
        );
  const output =
    out.type === "item" ? { ...out, count: out.count * batches } : out;
  removeItems(state.inventory, costs);
  const { hero } = state;
  const events: GameEvent[] = [];
  if (out.type === "item") {
    const prevMaxHp = inkAdjustedMaxHp(
      state,
      heroMaxHp(data, state.inventory, state.heroId),
    );
    addItem(data, state.inventory, out.id, out.count * batches);
    const nextMaxHp = inkAdjustedMaxHp(
      state,
      heroMaxHp(data, state.inventory, state.heroId),
    );
    if (nextMaxHp > prevMaxHp) {
      hero.hp = Math.min(nextMaxHp, hero.hp + (nextMaxHp - prevMaxHp));
    }
  } else {
    state.campLevel = out.level;
    events.push(
      makeEvent(EVT.campUpgraded, world.campfire.x, world.campfire.y, {
        level: out.level,
        radiusTiles: data.balance.camp.radiiTilesByLevel[String(out.level)],
      }),
    );
  }
  events.push(makeEvent(EVT.craftDone, hero.x, hero.y, { recipeId, output }));
  discoverRecipes(state, sys, events);
  return { ok: true, events };
}
