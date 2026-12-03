import type { HudModel, RunState, Systems } from "@/core";
import { nearestInteractable } from "@/systems";
import type Phaser from "phaser";
import { objectiveLine } from "../session/objective";
import { interactionGuidance } from "./interactionGuidance";
import { type Prompt, uiStore } from "./store";

/** Nearest interactable as a screen-space prompt, plus whether it is the main campfire. */
export function currentPrompt(
  state: RunState,
  sys: Systems,
  camera: Phaser.Cameras.Scene2D.Camera,
  target = nearestInteractable(state, sys),
): { prompt: Prompt | null; nearCamp: boolean } {
  const o = target;
  if (!o) return { prompt: null, nearCamp: false };
  const guidance = interactionGuidance(o.kind, o.itemId, o.id, state, sys);
  if (!guidance) return { prompt: null, nearCamp: false };
  const scale = camera.scene.scale;
  const root = scale.parent?.getBoundingClientRect();
  const view = camera.worldView;
  const displayX = scale.canvasBounds.x - window.scrollX - (root?.left ?? 0);
  const displayY = scale.canvasBounds.y - window.scrollY - (root?.top ?? 0);
  return {
    prompt: {
      ...guidance,
      x: Math.round(
        displayX + ((o.x - view.x) * camera.zoom) / scale.displayScale.x,
      ),
      y: Math.round(
        displayY + ((o.y - 14 - view.y) * camera.zoom) / scale.displayScale.y,
      ),
    },
    nearCamp: o.kind === "campfire",
  };
}

/** Pushes the 10 Hz HUD model and objective line to the React layer. */
export function publishHud(hud: HudModel, state: RunState, sys: Systems): void {
  uiStore.set({
    hud,
    objective: hud.eternal?.objective ?? objectiveLine(state, sys),
  });
}

/** Per-frame prompt update; only notifies React when the text or rounded position changed. */
export function publishPrompt(next: {
  prompt: Prompt | null;
  nearCamp: boolean;
}): void {
  const cur = uiStore.get();
  const a = cur.prompt;
  const b = next.prompt;
  const same =
    a === b ||
    (a &&
      b &&
      a.key === b.key &&
      a.text === b.text &&
      a.x === b.x &&
      a.y === b.y);
  if (same && cur.nearCamp === next.nearCamp) return;
  uiStore.set({ prompt: b, nearCamp: next.nearCamp });
}
