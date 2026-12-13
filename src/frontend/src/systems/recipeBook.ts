import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";

export function readRecipeIds(value: unknown, sys: Systems): Set<string> {
  const ids = value instanceof Set || Array.isArray(value) ? [...value] : [];
  return new Set(
    ids.filter((id) => typeof id === "string" && sys.data.recipes.has(id)),
  );
}

function hasMaterial(ids: readonly string[] | undefined, state: RunState) {
  if (!ids) return false;
  for (let i = 0, length = ids.length; i < length; i++)
    if (i in ids && state.inventory[ids[i]] > 0) return true;
  return false;
}

function hasProject(
  ids: readonly string[] | undefined,
  state: RunState,
  sys: Systems,
) {
  if (!ids) return false;
  for (let i = 0, length = ids.length; i < length; i++) {
    if (!(i in ids)) continue;
    const id = ids[i];
    const out = sys.data.recipes.get(id)?.output;
    if (
      out?.type === "camp_level"
        ? state.campLevel >= out.level
        : state.changesByObjectId[id]?.lit
    )
      return true;
  }
  return false;
}

/** Camp upgrades are durable milestones, including after later upgrades. */
export function discoverRecipes(
  state: RunState,
  sys: Systems,
  events?: GameEvent[],
) {
  let names: string[] | undefined;
  for (const recipe of sys.data.recipeList) {
    if (state.unlockedRecipeIds.has(recipe.id)) continue;
    const starter =
      recipe.starterUnlocked ??
      (!recipe.unlockOnPickup && !recipe.unlockOnCampProject);
    const eligible =
      starter ||
      hasMaterial(recipe.unlockOnPickup, state) ||
      hasProject(recipe.unlockOnCampProject, state, sys);
    if (!eligible) continue;
    state.unlockedRecipeIds.add(recipe.id);
    if (events) {
      names ??= [];
      names.push(recipe.name);
      state.unreadRecipeIds.add(recipe.id);
    }
  }
  if (!events || !names) return;
  let notice = events.find(
    (e) => e.type === EVT.notice && Array.isArray(e.payload.recipeNames),
  );
  if (!notice) {
    notice = makeEvent(EVT.notice, state.hero.x, state.hero.y, {
      recipeNames: [],
    });
    events.push(notice);
  }
  const batch = notice.payload.recipeNames as string[];
  batch.push(...names);
  notice.payload.message = `Unlock the new formula: ${batch[0]}${batch.length > 1 ? ` Wait ${batch.length} Item` : ""}`;
}
