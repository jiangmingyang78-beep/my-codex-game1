import {
  defaultPlayerFeedback,
  getPlayerFeedback,
  subscribePlayerFeedback,
  updatePlayerFeedback,
} from "@/core/playerFeedback";
import { useSyncExternalStore } from "react";
import { useUi } from "./store";

export const usePlayerFeedback = () =>
  useSyncExternalStore(
    subscribePlayerFeedback,
    getPlayerFeedback,
    defaultPlayerFeedback,
  );

export function FeedbackSettings() {
  const preferences = usePlayerFeedback();
  const muted = useUi((state) => state.muted);
  const soundLevel = `${Math.round(preferences.volume * 100)}%${muted ? " (muted)" : ""}`;
  return (
    <details className="pixel-panel-flat px-3 text-xs">
      <summary className="cursor-pointer py-2 font-bold text-frost [@media(pointer:coarse)]:min-h-11">
        Display and sound
      </summary>
      <div className="space-y-2 pb-3">
        <label className="flex min-h-9 items-center justify-between gap-3">
          Camera shake
          <input
            type="checkbox"
            checked={preferences.shake}
            onChange={(e) => updatePlayerFeedback({ shake: e.target.checked })}
          />
        </label>
        <label
          className="flex min-h-9 items-center justify-between gap-3"
          title="Also dims storm lightning"
        >
          Hero flashes
          <input
            type="checkbox"
            checked={preferences.heroFlashes}
            onChange={(e) =>
              updatePlayerFeedback({ heroFlashes: e.target.checked })
            }
          />
        </label>
        <label className="flex min-h-9 items-center justify-between gap-3">
          Larger HUD text
          <input
            type="checkbox"
            checked={preferences.largeHud}
            onChange={(e) =>
              updatePlayerFeedback({ largeHud: e.target.checked })
            }
          />
        </label>
        <label className="grid gap-1">
          <span>Sound effects volume: {soundLevel}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Sound effects volume"
            aria-valuetext={soundLevel}
            value={preferences.volume * 100}
            onChange={(e) =>
              updatePlayerFeedback({ volume: e.target.valueAsNumber / 100 })
            }
          />
        </label>
      </div>
    </details>
  );
}
