import type { InkActionKey } from "@/systems/ink/inkAbilityConfig";
import type { TorchStanceKey } from "@/systems/world/torchStance";
import Phaser from "phaser";

export interface PolledInput {
  moveX: number;
  moveY: number;
  attackPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
  /** Shift pressed this frame (edge). */
  dashPressed: boolean;
  torchStancePressed?: TorchStanceKey;
  inkAction?: InkActionKey;
  /** Quick-use slot 1..9 pressed this frame, else null. */
  slot: number | null;
}

type Key = Phaser.Input.Keyboard.Key;

/** Reads WASD/arrow movement and edge-triggered action keys from the Phaser keyboard. */
export class InputController {
  private readonly keys: Record<string, Key>;
  private readonly slotKeys: Key[];
  private torchStancePressed?: TorchStanceKey;
  private inkAction?: InkActionKey;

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
      inkStep: K.C,
      inkRevert: K.V,
      inkSeal: K.Z,
      inkReshape: K.X,
      inkInvert: K.R,
    }) as Record<string, Key>;
    const down = Phaser.Input.Keyboard.Events.DOWN;
    this.keys.flare.on(down, () => {
      this.torchStancePressed = "flare";
    });
    this.keys.dim.on(down, () => {
      this.torchStancePressed = "dim";
    });
    this.keys.inkStep.on(down, () => {
      this.inkAction = "step_stage";
    });
    this.keys.inkRevert.on(down, () => {
      this.inkAction = "revert_color";
    });
    this.keys.inkSeal.on(down, () => {
      this.inkAction = "toggle_seal";
    });
    this.keys.inkReshape.on(down, () => {
      this.inkAction = "reshape";
    });
    this.keys.inkInvert.on(down, () => {
      this.inkAction = "reshape_invert";
    });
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
    const torchStancePressed = this.torchStancePressed;
    this.torchStancePressed = undefined;
    const inkAction = this.inkAction;
    this.inkAction = undefined;
    return {
      moveX:
        (held("right", "rightArrow") ? 1 : 0) -
        (held("left", "leftArrow") ? 1 : 0),
      moveY:
        (held("down", "downArrow") ? 1 : 0) - (held("up", "upArrow") ? 1 : 0),
      attackPressed: k.attack.isDown,
      interactPressed: edge("interact"),
      pausePressed: edge("pause"),
      dashPressed: edge("dash"),
      torchStancePressed,
      inkAction,
      slot: slotIndex >= 0 ? slotIndex + 1 : null,
    };
  }

  /** Drops key state so a press made while paused is not replayed on resume. */
  flush(): void {
    for (const key of Object.values(this.keys)) key.reset();
    for (const key of this.slotKeys) key.reset();
    this.torchStancePressed = undefined;
    this.inkAction = undefined;
  }
}
