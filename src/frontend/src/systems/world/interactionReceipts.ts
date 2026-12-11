import { EVT, makeEvent } from "@/core/events";
import { reasonMessage } from "@/core/messages";
import type { ActionResult, RunState, Systems } from "@/core/types";
import { BEACON_SEAL_IDS, countBeaconSeals } from "./dawn";
import type { WorldObject } from "./worldTypes";

export function refused(
  o: WorldObject,
  type: string,
  reason: string,
  detail?: Record<string, unknown>,
): ActionResult {
  return {
    ok: false,
    reason,
    detail,
    events: [
      makeEvent(type, o.x, o.y, {
        objectId: o.id,
        reason,
        message: reasonMessage(reason, detail),
        ...detail,
      }),
    ],
  };
}

export function igniteBeacon(
  state: RunState,
  sys: Systems,
  o: WorldObject,
): ActionResult {
  if (state.status !== "playing" || state.changesByObjectId[o.id]?.lit)
    return refused(o, EVT.interactRefused, "already_lit");
  const range = sys.data.balance.hero.interactRangeTiles * sys.data.tileSize;
  if (Math.hypot(o.x - state.hero.x, o.y - state.hero.y) > range)
    return refused(o, EVT.interactRefused, "nothing_nearby");
  const sealsOwned = countBeaconSeals(state);
  if (sealsOwned < BEACON_SEAL_IDS.length)
    return refused(o, EVT.interactRefused, "missing_seal", {
      sealsOwned,
      sealsRequired: BEACON_SEAL_IDS.length,
    });

  state.changesByObjectId[o.id] = {
    ...state.changesByObjectId[o.id],
    lit: true,
  };
  state.status = "won";
  return {
    ok: true,
    events: [
      makeEvent(EVT.campLit, o.x, o.y, { objectId: o.id, count: 12 }),
      makeEvent(EVT.runEnded, o.x, o.y, {
        status: state.status,
        runId: state.runId,
        day: state.day,
        elapsedSec: state.elapsedSec,
      }),
    ],
  };
}

export function igniteMirrorLamp(
  state: RunState,
  o: WorldObject,
): ActionResult {
  if (state.changesByObjectId[o.id]?.lit)
    return refused(o, EVT.interactRefused, "already_lit");
  state.changesByObjectId[o.id] = {
    ...state.changesByObjectId[o.id],
    lit: true,
  };
  return {
    ok: true,
    events: [
      makeEvent(EVT.campLit, o.x, o.y, { objectId: o.id, count: 6 }),
      makeEvent(EVT.notice, o.x, o.y, {
        objectId: o.id,
        message:
          "The origami lights were activated and a circle of stable microlights was refractured in the dark room.",
      }),
    ],
  };
}
