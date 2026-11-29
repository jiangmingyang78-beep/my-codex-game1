import { useUi } from "./store";
import { setTouchPreference, useTouchPreference } from "./touchPreference";

const CONTROLS = [
  ["Move", "WASD / Arrow keys"],
  ["Interact or gather", "E"],
  ["Attack", "Space"],
  ["Dash", "Shift"],
  ["Use a quick-slot item", "Its number key"],
  ["Pause or resume", "Esc"],
] as const;

export function PlayControls() {
  const adventure = useUi((s) => Boolean(s.hud && !s.hud.eternal));
  const touch = useTouchPreference();
  return (
    <details className="pixel-panel-flat px-3 text-xs">
      <summary className="cursor-pointer py-2 font-bold text-frost [@media(pointer:coarse)]:min-h-11">
        Controls
      </summary>
      {adventure && (
        <p
          className={`pb-2 text-frost ${touch.mode === "on" ? "block" : "hidden [@media(pointer:coarse)]:block"}`}
        >
          Touch: Hold the arrows to move. Tap Attack or Dash. Tap a world prompt
          to gather or interact, or a quick slot to use an item.
        </p>
      )}
      {adventure && (
        <div className="mb-2 grid grid-cols-2 gap-2">
          <label className="grid gap-1">
            Touch controls
            <select
              className="min-h-11 w-full border border-border bg-card px-1"
              value={touch.mode}
              onChange={(e) =>
                setTouchPreference({
                  mode: e.target.value as typeof touch.mode,
                })
              }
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
              value={touch.movementSide}
              onChange={(e) =>
                setTouchPreference({
                  movementSide: e.target.value as typeof touch.movementSide,
                })
              }
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </label>
        </div>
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
    </details>
  );
}
