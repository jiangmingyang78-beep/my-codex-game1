import type { FeatureAction } from "@/core/features/featureRegistry";
import type { TorchStanceKey } from "@/systems/world/torchStance";
import Phaser from "phaser";
import { viewFeatures } from "../features/viewFeatureRegistry";

export interface PolledInput {
  moveX: number;
  moveY: number;
  /** Includes a tap released between polls as well as a held attack key. */
  attackPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
  /** Shift pressed this frame (edge). */
  dashPressed: boolean;
  torchStancePressed?: TorchStanceKey;
  featureAction?: FeatureAction;
  /** Quick-use slot 1..9 pressed this frame, else null. */
  slot: number | null;
}

type Key = Phaser.Input.Keyboard.Key;

/** Reads WASD/arrow movement and edge-triggered action keys from the Phaser keyboard. */
export class InputController {
  private readonly keys: Record<string, Key>;
  private readonly slotKeys: Key[];
  private attackPending = false;
  private torchStancePressed?: TorchStanceKey;
  private featureAction?: FeatureAction;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error("Keyboard input is unavailable.");
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      up: K.W,
      down: K.S,
      left: K.A,
      right: K.D,
      upArrow: K.UP,
      downArrow: K.DOWN,
      leftArrow: K.LEFT,
      rightArrow: K.RIGHT,
      interact: K.E,
      attack: K.SPACE,
      pause: K.ESC,
      dash: K.SHIFT,
      flare: K.F,
      dim: K.G,
    }) as Record<string, Key>;
    const down = Phaser.Input.Keyboard.Events.DOWN;
    // Phaser clears JustDown on keyup, even if no frame sampled the press.
    this.keys.attack.on(down, () => {
      if (!document.activeElement?.closest("[data-game-input-block]"))
        this.attackPending = true;
    });
    this.keys.flare.on(down, () => {
      this.torchStancePressed = "flare";
    });
    this.keys.dim.on(down, () => {
      this.torchStancePressed = "dim";
    });
    for (const feature of viewFeatures()) {
      for (const [key, action] of Object.entries(feature.bindings ?? {})) {
        const binding = kb.addKey(K[key as keyof typeof K]);
        this.keys[`feature:${feature.id}:${key}`] = binding;
        const command = { id: feature.id, action };
        binding.on(down, () => {
          this.featureAction = command;
        });
      }
    }
    this.slotKeys = [
      K.ONE,
      K.TWO,
      K.THREE,
      K.FOUR,
      K.FIVE,
      K.SIX,
      K.SEVEN,
      K.EIGHT,
      K.NINE,
    ].map((code) => kb.addKey(code));
  }

  /** Movement is level-triggered; actions are consumed once per press. */
  poll(): PolledInput {
    if (document.activeElement?.closest("[data-game-input-block]"))
      this.flush();
    const k = this.keys;
    const held = (a: string, b: string): boolean => k[a].isDown || k[b].isDown;
    const edge = (name: string): boolean =>
      Phaser.Input.Keyboard.JustDown(k[name]);
    const slotIndex = this.slotKeys.findIndex((key) =>
      Phaser.Input.Keyboard.JustDown(key),
    );
    const attackPressed = this.attackPending || k.attack.isDown;
    this.attackPending = false;
    const torchStancePressed = this.torchStancePressed;
    this.torchStancePressed = undefined;
    const featureAction = this.featureAction;
    this.featureAction = undefined;
    return {
      moveX:
        (held("right", "rightArrow") ? 1 : 0) -
        (held("left", "leftArrow") ? 1 : 0),
      moveY:
        (held("down", "downArrow") ? 1 : 0) - (held("up", "upArrow") ? 1 : 0),
      attackPressed,
      interactPressed: edge("interact"),
      pausePressed: edge("pause"),
      dashPressed: edge("dash"),
      torchStancePressed,
      featureAction,
      slot: slotIndex >= 0 ? slotIndex + 1 : null,
    };
  }

  resetAttack(): void {
    this.attackPending = false;
    this.keys.attack.reset();
  }

  /** Drops key state so a press made while paused is not replayed on resume. */
  flush(): void {
    this.attackPending = false;
    for (const key of Object.values(this.keys)) key.reset();
    for (const key of this.slotKeys) key.reset();
    this.torchStancePressed = undefined;
    this.featureAction = undefined;
  }
}
