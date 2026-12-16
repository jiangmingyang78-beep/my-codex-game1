import { simFeatures } from "@/core/features/featureRegistry";
import type { StepInputState } from "@/core/types";
import { INK_GESTURE } from "@/features/ink/sim/inkAbilityConfig";
import { campRadiusPx } from "@/systems/campCircle";
import { isPostureBroken } from "@/systems/combat/riposte";
import { getDashCooldownState } from "@/systems/movement";
import { nearestInteractable } from "@/systems/world/interact";
import type Phaser from "phaser";
import { CombatInputBuffer } from "../feedback/InputBuffer";
import type { InputController } from "../input/InputController";
import { touchInput } from "../input/touchInput";
import { devFrame } from "../runtime/frameDelta";
import type { RunSession, SessionOutput } from "../session/RunSession";
import type { GameSceneView } from "./GameSceneView";

export class SceneRunInput {
  private readonly buffer = new CombatInputBuffer();
  private wasFrozen = false;
  private torchStance: StepInputState["torchStancePressed"];
  private featureAction: StepInputState["featureAction"];

  clear(): void {
    this.buffer.clear();
    this.torchStance = undefined;
    this.featureAction = undefined;
    this.wasFrozen = false;
  }

  advance(
    session: RunSession,
    view: GameSceneView,
    camera: Phaser.Cameras.Scene2D.Camera,
    input: ReturnType<InputController["poll"]>,
    queued: { attack: boolean; interact: boolean },
    deltaMs: number,
    present: (out: SessionOutput, before: { x: number; y: number }) => void,
  ): void {
    const { state, sys, eternal } = session;
    const touch = touchInput.poll();
    this.torchStance = input.torchStancePressed ?? this.torchStance;
    this.featureAction = input.featureAction ?? this.featureAction;
    const raw: StepInputState = {
      moveX: Math.sign(input.moveX + touch.x),
      moveY: Math.sign(input.moveY + touch.y),
      attackPressed: input.attackPressed || touch.attack || queued.attack,
      interactPressed: input.interactPressed || queued.interact,
      dashPressed: (input.dashPressed || touch.dash) && !isPostureBroken(state),
      torchStancePressed: this.torchStance,
      featureAction: this.featureAction,
      itemId: null,
      pausePressed: false,
    };
    queued.attack = queued.interact = false;
    const stepMs =
      import.meta.env.DEV && devFrame.stepping
        ? deltaMs
        : view.combatFeel.consumeStepDt(deltaMs);
    const scaledMs =
      stepMs * (view.inkGesture.active ? INK_GESTURE.adventureRate : 1);
    this.buffer.record(raw, this.wasFrozen ? 0 : scaledMs);
    this.wasFrozen = stepMs <= 0;
    if (stepMs <= 0) return;
    const gesture = view.inkGesture.take(!raw.featureAction);
    if (gesture === "reshape")
      raw.featureAction = { id: "ink", action: "reshape" };
    this.torchStance = undefined;
    this.featureAction = undefined;
    const resolved = this.buffer.resolve(raw, {
      canAttack: state.hero.attackCooldownSec <= 0,
      canDash:
        this.buffer.hasPendingDash &&
        !isPostureBroken(state) &&
        getDashCooldownState(state, sys).remainingSec <= 0,
      canInteract:
        this.buffer.hasPendingInteract &&
        (nearestInteractable(state, sys) !== null ||
          simFeatures.canInteract(state, sys)),
    });
    const zoom = view.combatFeel.baseCameraZoom;
    const width = camera.width / zoom;
    const height = camera.height / zoom;
    const before = { x: state.hero.x, y: state.hero.y };
    const output = session.advance(
      scaledMs / 1000,
      resolved,
      typeof gesture === "object" ? [gesture] : undefined,
      {
        x: camera.scrollX + (camera.width - width) / 2,
        y: camera.scrollY + (camera.height - height) / 2,
        width,
        height,
      },
    );
    present(output, before);
    if (eternal) return;
    const { x, y } = state.hero;
    if (x === before.x && y === before.y) return;
    const camp = sys.world.campfire;
    const radius = campRadiusPx(state, sys);
    if (
      Math.hypot(x - camp.x, y - camp.y) <= radius &&
      Math.hypot(before.x - camp.x, before.y - camp.y) > radius
    )
      view.juice.emitCampEntered(camp);
  }
}
