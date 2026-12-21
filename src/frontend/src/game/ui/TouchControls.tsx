import { DashTrait, HUD_ENTITY } from "@/core/ecs/hudTraits";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Paintbrush,
  Swords,
  Wind,
} from "lucide-react";
import { useEffect } from "react";
import { touchInput } from "../input/touchInput";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { useTrait } from "./useTrait";
import "./touchControls.css";

const directions = [
  ["up", ArrowUp, [0, -1]],
  ["left", ArrowLeft, [-1, 0]],
  ["down", ArrowDown, [0, 1]],
  ["right", ArrowRight, [1, 0]],
] as const;

export function TouchControls({
  mode,
  movementSide,
}: { mode: "auto" | "on" | "off"; movementSide: "left" | "right" }) {
  useEffect(() => () => touchInput.clear(), []);
  const cancelPointer = (e: React.PointerEvent<HTMLButtonElement>) =>
    touchInput.cancel(e.pointerId);
  const releasePointer = (e: React.PointerEvent<HTMLButtonElement>) =>
    touchInput.release(e.pointerId);
  return (
    <div
      className="adventure-touch-controls"
      data-adventure-touch
      data-touch-mode={mode}
      data-movement-side={movementSide}
    >
      <div className="adventure-touch-directions">
        {directions.map(([name, Icon, direction]) => (
          <PixelButton
            key={name}
            variant="ghost"
            className={`adventure-touch-button adventure-touch-${name}`}
            aria-label={`Move ${name}`}
            tabIndex={-1}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              touchInput.hold(e.pointerId, direction);
            }}
            onPointerUp={releasePointer}
            onPointerCancel={cancelPointer}
            onLostPointerCapture={cancelPointer}
          >
            <Icon size={20} aria-hidden="true" />
          </PixelButton>
        ))}
      </div>
      <div className="adventure-touch-actions">
        <PixelButton
          variant="ghost"
          className="adventure-touch-button"
          aria-label="Draw ink spell"
          aria-describedby="touch-ink-gesture"
          data-ink-brush
        >
          <Paintbrush size={18} aria-hidden="true" />
          <span>Ink</span>
          <span id="touch-ink-gesture" className="sr-only">
            Hold until the stroke guide appears, draw without lifting, then
            release. Tap Ink to reshape.
          </span>
        </PixelButton>
        <TouchDashButton />
        <PixelButton
          className="adventure-touch-button"
          aria-label="Attack"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            touchInput.holdAttack(e.pointerId);
          }}
          onPointerUp={releasePointer}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={cancelPointer}
          onClick={(e) => {
            if (e.detail === 0) commands.attack();
          }}
        >
          <Swords size={19} aria-hidden="true" />
          <span>Attack</span>
        </PixelButton>
      </div>
    </div>
  );
}

function TouchDashButton() {
  const dashCooldown = useTrait(HUD_ENTITY, DashTrait, "cooldown") ?? 0;
  const canFuelDash = useTrait(HUD_ENTITY, DashTrait, "fueled") ?? true;
  const dashBlocked = useTrait(HUD_ENTITY, DashTrait, "blocked") ?? false;
  const dashStatus = dashBlocked
    ? "Staggered"
    : !canFuelDash
      ? "Low fullness"
      : dashCooldown > 0
        ? `${(Math.ceil(dashCooldown * 10) / 10).toFixed(1)} s`
        : "Ready";
  return (
    <PixelButton
      variant="ghost"
      className="adventure-touch-button"
      aria-label="Dash"
      aria-describedby="touch-dash-status"
      data-dash-status={dashStatus}
      onClick={() => touchInput.queueDash()}
    >
      <Wind size={19} aria-hidden="true" />
      <span>
        {dashStatus === "Ready"
          ? "Dash"
          : dashStatus === "Low fullness"
            ? "No fuel"
            : dashStatus}
      </span>
      <span id="touch-dash-status" className="sr-only">
        {dashBlocked ? "Posture broken. Dash unavailable." : dashStatus}
      </span>
    </PixelButton>
  );
}
