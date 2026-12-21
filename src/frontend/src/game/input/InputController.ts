import type { FeatureAction } from "@/core/features/featureRegistry";
import type { TorchStanceKey } from "@/systems/world/torchStance";
import Phaser from "phaser";
import { viewFeatures } from "../features/viewFeatureRegistry";

export interface PolledInput {
  moveX: number;
  moveY: number;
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
  private pendingAction?: "interact" | "pause";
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
    for (const action of ["interact", "pause"] as const) {
      this.keys[action].on(down, (_key: Key, event: KeyboardEvent) => {
        // Phaser reprocesses earlier events in the same frame after DOM dispatch.
        if (
          event.eventPhase === Event.NONE ||
          event.repeat ||
          event.isComposing ||
          event.keyCode === 229 ||
          event.defaultPrevented ||
          document.activeElement?.closest("[data-game-input-block]")
        )
          return;
        if (this.pendingAction !== "pause") this.pendingAction = action;
      });
    }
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
    const action = this.pendingAction;
    this.pendingAction = undefined;
    const k = this.keys;
    const attackPressed = this.attackPending || k.attack.isDown;
    this.attackPending = false;
    const { JustDown } = Phaser.Input.Keyboard;
    let slot: number | null = null;
    for (let i = 0; i < this.slotKeys.length; i++) {
      if (!JustDown(this.slotKeys[i])) continue;
      // Leave any higher-numbered edges for the next poll.
      slot = i + 1;
      break;
    }
    const torchStancePressed = this.torchStancePressed;
    this.torchStancePressed = undefined;
    const featureAction = this.featureAction;
    this.featureAction = undefined;
    return {
      moveX:
        (k.right.isDown || k.rightArrow.isDown ? 1 : 0) -
        (k.left.isDown || k.leftArrow.isDown ? 1 : 0),
      moveY:
        (k.down.isDown || k.downArrow.isDown ? 1 : 0) -
        (k.up.isDown || k.upArrow.isDown ? 1 : 0),
      attackPressed,
      interactPressed: action === "interact",
      pausePressed: action === "pause",
      dashPressed: JustDown(k.dash),
      torchStancePressed,
      featureAction,
      slot,
    };
  }

  resetActions(): void {
    this.pendingAction = undefined;
    this.keys.interact.reset();
    this.keys.pause.reset();
  }

  resetAttack(): void {
    this.attackPending = false;
    this.keys.attack.reset();
  }

  /** Drops key state so a press made while paused is not replayed on resume. */
  flush(): void {
    this.pendingAction = undefined;
    this.attackPending = false;
    for (const key of Object.values(this.keys)) key.reset();
    for (const key of this.slotKeys) key.reset();
    this.torchStancePressed = undefined;
    this.featureAction = undefined;
  }
}
