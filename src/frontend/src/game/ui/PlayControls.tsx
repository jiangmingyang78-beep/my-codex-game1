import { HUD_ENTITY, HudPresenceTrait } from "@/core/ecs/hudTraits";
import { TORCH_FLARE } from "@/systems/world/torchStance";
import { useLayoutEffect, useRef, useState } from "react";
import { PixelButton } from "./PixelButton";
import { setTouchPreference, useTouchControls } from "./touchPreference";
import { useTrait } from "./useTrait";

export { usePausedSave } from "./pausedSaveActions";

const CONTROLS = [
  ["Move", "WASD / Arrow keys"],
  ["Interact or gather", "E"],
  ["Attack", "Space"],
  ["Dash", "Shift"],
  ["Use a quick-slot item", "Its number key"],
  ["Inspect under pointer", "F1"],
  ["Toggle light coverage", "H"],
  ["Pause or resume", "Esc"],
  ["Shift ink stage", "C"],
  ["Restore color", "V"],
  ["Place or lift Cinnabar Seal", "Z"],
  ["Reshape world", "X"],
  ["Reshape and invert (Stage IV)", "R"],
] as const;

export function PlayControls() {
  const adventure = useTrait(HUD_ENTITY, HudPresenceTrait, "eternal") === false;
  const touch = useTouchControls();
  const movementSide = useRef<HTMLSelectElement>(null);
  const [retried, setRetried] = useState(false);
  useLayoutEffect(() => {
    if (retried && !touch.savePending) movementSide.current?.focus();
  }, [retried, touch.savePending]);
  return (
    <details className="pixel-panel-flat px-3 text-xs">
      <summary className="cursor-pointer py-2 font-bold text-frost [@media(pointer:coarse)]:min-h-11">
        Controls
      </summary>
      {touch.enabled && (
        <p className="pb-2 text-frost">
          Touch: Hold the arrows to move. Tap Attack or hold it to keep
          swinging. Tap Dash.{" "}
          {adventure
            ? "Tap a world prompt to gather or interact, or a quick slot to use an item."
            : "Tap a quick slot to use an item."}
        </p>
      )}
      {touch.enabled && (
        <p className="pb-2 text-frost">
          Tap Ink to reshape. To cast a gesture, hold Ink until the stroke guide
          appears, draw on the map without lifting, then release.
        </p>
      )}
      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className="grid gap-1">
          Touch controls
          <select
            className="min-h-11 w-full border border-border bg-card px-1"
            value={touch.mode}
            onChange={(e) => {
              setRetried(false);
              setTouchPreference({ mode: e.target.value as typeof touch.mode });
            }}
          >
            <option value="auto">Automatic</option>
            <option value="on">Always on</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label className="grid gap-1">
          Movement side
          <select
            className="min-h-11 w-full border border-border bg-card px-1"
            ref={movementSide}
            value={touch.movementSide}
            onChange={(e) => {
              setRetried(false);
              setTouchPreference({
                movementSide: e.target.value as typeof touch.movementSide,
              });
            }}
          >
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
      </div>
      <output className={touch.savePending || retried ? "block pb-2" : ""}>
        {touch.savePending
          ? "Touch settings apply in this tab but haven't been saved."
          : retried
            ? "Touch settings saved."
            : ""}
      </output>
      {touch.savePending && (
        <PixelButton
          variant="ghost"
          preserveFocus
          className="mb-2 min-h-11 px-2 py-1 text-xs"
          onClick={() => {
            setRetried(true);
            setTouchPreference({});
          }}
        >
          Retry saving touch settings
        </PixelButton>
      )}
      {adventure && (
        <p className="pb-2 text-muted-foreground">
          Flare widens your light and spends {TORCH_FLARE.fuelPerSec} extra fuel
          per second, even by day. Dim narrows your light to save fuel at night.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1 pb-2">
        {(adventure
          ? [...CONTROLS, ["Flare the torch", "F"], ["Dim the torch", "G"]]
          : CONTROLS
        ).map(([action, key]) => (
          <div key={action} className="contents">
            <dt>{action}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className="pb-2 text-muted-foreground">
        In play or crafting, focus or point at an item. Press R for sources or U
        for uses. Move focus and pointer off items to invert in Stage IV.
      </p>
      {adventure && (
        <p className="pb-2 text-muted-foreground">
          Press the same torch key again to return to normal light.
        </p>
      )}
    </details>
  );
}
