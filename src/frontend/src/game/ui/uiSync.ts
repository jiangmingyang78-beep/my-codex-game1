import type { RunState, Systems } from "@/core";
import { HUD_ENTITY, hudWorld } from "@/core/ecs/hudTraits";
import { InkStatusTrait } from "@/features/ink/sim/inkStatusTrait";
import { nearestInteractable } from "@/systems";
import type Phaser from "phaser";
import { interactionGuidance } from "./interactionGuidance";
import { type Prompt, uiStore } from "./store";

/** Screen-space prompt for the next interact action, preferring nearby world objects. */
export function currentPrompt(
  state: RunState,
  sys: Systems,
  camera: Phaser.Cameras.Scene2D.Camera,
  target = nearestInteractable(state, sys),
): { prompt: Prompt | null; nearCamp: boolean } {
  const ink = hudWorld.read(HUD_ENTITY, InkStatusTrait);
  const rift = ink?.riftCharged || (!target && ink?.riftAvailable);
  const guidance = rift
    ? { key: "E", text: "Harvest Ink Rift" }
    : target
      ? interactionGuidance(target.kind, target.itemId, target.id, state, sys)
      : null;
  if (!guidance) return { prompt: null, nearCamp: false };
  const point = rift ? state.hero : (target ?? state.hero);
  const scale = camera.scene.scale;
  const root = scale.parent?.getBoundingClientRect();
  const view = camera.worldView;
  const displayX = scale.canvasBounds.x - window.scrollX - (root?.left ?? 0);
  const displayY = scale.canvasBounds.y - window.scrollY - (root?.top ?? 0);
  return {
    prompt: {
      ...guidance,
      x: Math.round(
        displayX + ((point.x - view.x) * camera.zoom) / scale.displayScale.x,
      ),
      y: Math.round(
        displayY +
          ((point.y - 14 - view.y) * camera.zoom) / scale.displayScale.y,
      ),
    },
    nearCamp: target?.kind === "campfire",
  };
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
