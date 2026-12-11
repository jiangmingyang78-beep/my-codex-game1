import { parseForestSave } from "../sim/save";
import { type ForestState, freshForest } from "../sim/state";

const saveKey = "emberwood:forest-edge:v1";
export const saved = "Progress saved on this device.";
const unavailable =
  "Local storage is unavailable. Progress is limited to this tab.";
export const saveConflict =
  "The saved expedition changed in another tab. This tab did not overwrite it. Reload to open the saved expedition.";
const damaged =
  "The saved expedition could not be read. A fresh expedition is ready.";

type WriteStatus = typeof saved | typeof unavailable | typeof saveConflict;

function load(raw: string | null | undefined) {
  if (raw === undefined) return { state: freshForest(), status: unavailable };
  if (raw === null)
    return { state: freshForest(), status: "Progress saves automatically." };
  try {
    const state = parseForestSave(JSON.parse(raw));
    if (state) return { state, status: saved };
  } catch {
    return { state: freshForest(), status: damaged };
  }
  return { state: freshForest(), status: damaged };
}

export function openForestCheckpoint() {
  let observed: string | null | undefined;
  try {
    observed = localStorage.getItem(saveKey);
  } catch {
    observed = undefined;
  }
  let stale = false;
  function write(state: ForestState): WriteStatus {
    if (stale) return saveConflict;
    try {
      // If the initial read failed, save only if the slot is still empty.
      if (localStorage.getItem(saveKey) !== (observed ?? null)) {
        stale = true;
        return saveConflict;
      }
      const json = JSON.stringify(state);
      localStorage.setItem(saveKey, json);
      observed = json;
      return saved;
    } catch {
      return unavailable;
    }
  }
  return { ...load(observed), write };
}
