import { liveWorld } from "@/adapters/liveWorld";
import { type RefObject, useEffect } from "react";
import {
  forestControlPollMs,
  forestNightDelayMs,
  forestWalkDelayMs,
} from "../controlTiming";
import { availableActions, primaryAction } from "../sim/commands";
import type { Point } from "../sim/state";
import type { ForestSession } from "./session";
import { stopForestWalk } from "./stopForestWalk";

const movement = new Map<string, Point>([
  ["arrowright", { x: 1, y: 0 }],
  ["d", { x: 1, y: 0 }],
  ["arrowdown", { x: 0, y: 1 }],
  ["s", { x: 0, y: 1 }],
  ["arrowleft", { x: -1, y: 0 }],
  ["a", { x: -1, y: 0 }],
  ["arrowup", { x: 0, y: -1 }],
  ["w", { x: 0, y: -1 }],
]);

export function useForestControls(
  session: ForestSession,
  dialog: RefObject<HTMLDialogElement | null>,
  legacy: RefObject<HTMLDialogElement | null>,
) {
  useEffect(() => {
    let sprint = false;
    const held = new Set<string>();
    let latest: string | undefined;
    const clearHeld = () => {
      sprint = false;
      held.clear();
      latest = undefined;
    };
    const paused = () =>
      liveWorld?.frozen ||
      document.hidden ||
      dialog.current?.open ||
      legacy.current?.open;
    let lastMove = 0;
    let nextNightTick = 0;
    const pressed = (event: KeyboardEvent) => {
      if (paused() || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === "escape" && !event.repeat && stopForestWalk(session)) {
        event.preventDefault();
        return;
      }
      if (session.east && key === "shift") sprint = true;
      const delta = movement.get(key);
      if (delta) {
        event.preventDefault();
        if (event.repeat) return;
        if (!held.has(key)) latest = key;
        held.add(key);
        session.walk(delta);
        lastMove = performance.now();
        return;
      }
      if (event.repeat || (key !== "e" && key !== "f")) return;
      if (session.east) {
        if (key === "e") session.observe();
        return;
      }
      const { state } = session.getSnapshot();
      const actions = availableActions(state);
      const action =
        key === "f"
          ? actions.find(({ id }) => id === "heal" || id === "eat")
          : primaryAction(state, actions);
      if (action) session.act(action.id);
    };
    const released = (event: KeyboardEvent) => {
      if (event.key === "Shift") sprint = false;
      const key = event.key.toLowerCase();
      if (!held.delete(key) || key !== latest) return;
      latest = undefined;
      for (const previous of held) latest = previous;
    };
    const stop = () => {
      clearHeld();
      nextNightTick = 0;
      session.flush();
    };
    const loop = window.setInterval(() => {
      if (paused()) {
        clearHeld();
        nextNightTick = 0;
        return;
      }
      const now = performance.now();
      const running = sprint || session.getSnapshot().running;
      if (
        now - lastMove >=
        (running ? forestControlPollMs : forestWalkDelayMs)
      ) {
        lastMove = now;
        session.walk(latest ? movement.get(latest) : undefined);
      }
      if (!session.getSnapshot().state.night) nextNightTick = 0;
      else if (nextNightTick === 0) nextNightTick = now + forestNightDelayMs;
      else if (now >= nextNightTick) {
        nextNightTick = now + forestNightDelayMs;
        session.tickNight();
      }
    }, forestControlPollMs);
    const save = window.setInterval(session.flush, 1000);
    window.addEventListener("keydown", pressed);
    window.addEventListener("keyup", released);
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", session.flush);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.clearInterval(loop);
      window.clearInterval(save);
      window.removeEventListener("keydown", pressed);
      window.removeEventListener("keyup", released);
      window.removeEventListener("blur", stop);
      window.removeEventListener("pagehide", session.flush);
      document.removeEventListener("visibilitychange", stop);
      session.flush();
    };
  }, [session, dialog, legacy]);
}
