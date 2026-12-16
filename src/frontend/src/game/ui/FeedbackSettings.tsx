import {
  defaultPlayerFeedback,
  getPlayerFeedback,
  getPlayerFeedbackSavePending,
  subscribePlayerFeedback,
  updatePlayerFeedback,
} from "@/core/playerFeedback";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { PixelButton } from "./PixelButton";
import { useUi } from "./store";

export const usePlayerFeedback = () =>
  useSyncExternalStore(
    subscribePlayerFeedback,
    getPlayerFeedback,
    defaultPlayerFeedback,
  );

const SHAKE = 1;
const HERO_FLASHES = 2;
const LARGE_HUD = 4;

export function FeedbackSettings() {
  const flashHint = useId();
  const flags = useSyncExternalStore(
    subscribePlayerFeedback,
    displayFlags,
    defaultDisplayFlags,
  );
  const summary = useRef<HTMLElement>(null);
  const [retried, setRetried] = useState(false);
  const savePending = useSyncExternalStore(
    subscribePlayerFeedback,
    getPlayerFeedbackSavePending,
    () => false,
  );
  return (
    <details className="pixel-panel-flat px-3 text-xs">
      <summary
        ref={summary}
        className="cursor-pointer py-2 font-bold text-frost [@media(pointer:coarse)]:min-h-11"
      >
        Display and sound
      </summary>
      <div className="space-y-2 pb-3">
        <label className="flex min-h-9 items-center justify-between gap-3">
          Camera shake
          <input
            type="checkbox"
            checked={Boolean(flags & SHAKE)}
            onChange={(e) => updatePlayerFeedback({ shake: e.target.checked })}
          />
        </label>
        <div>
          <label className="flex min-h-9 items-center justify-between gap-3">
            Hero flashes
            <input
              type="checkbox"
              aria-describedby={flashHint}
              checked={Boolean(flags & HERO_FLASHES)}
              onChange={(e) =>
                updatePlayerFeedback({ heroFlashes: e.target.checked })
              }
            />
          </label>
          <p id={flashHint} className="text-muted-foreground">
            Turn this off to dim storm lightning too.
          </p>
        </div>
        <label className="flex min-h-9 items-center justify-between gap-3">
          Larger HUD text
          <input
            type="checkbox"
            checked={Boolean(flags & LARGE_HUD)}
            onChange={(e) =>
              updatePlayerFeedback({ largeHud: e.target.checked })
            }
          />
        </label>
        <SoundEffectsVolume />
        <output className={savePending || retried ? "block text-frost" : ""}>
          {savePending
            ? "Changes apply in this tab but could not be saved on this device."
            : retried
              ? "Display and sound settings saved."
              : ""}
        </output>
        {savePending && (
          <PixelButton
            variant="ghost"
            preserveFocus
            className="min-h-11 px-2 py-1 text-xs"
            onClick={() => {
              updatePlayerFeedback({});
              if (!getPlayerFeedbackSavePending()) {
                setRetried(true);
                summary.current?.focus();
              }
            }}
          >
            Retry saving display and sound settings
          </PixelButton>
        )}
      </div>
    </details>
  );
}

function readDisplayFlags(preferences: ReturnType<typeof getPlayerFeedback>) {
  return (
    (preferences.shake ? SHAKE : 0) |
    (preferences.heroFlashes ? HERO_FLASHES : 0) |
    (preferences.largeHud ? LARGE_HUD : 0)
  );
}

const displayFlags = () => readDisplayFlags(getPlayerFeedback());
const defaultDisplayFlags = () => readDisplayFlags(defaultPlayerFeedback());
const soundVolume = () => getPlayerFeedback().volume;
const defaultSoundVolume = () => defaultPlayerFeedback().volume;

function SoundEffectsVolume() {
  const volume = useSyncExternalStore(
    subscribePlayerFeedback,
    soundVolume,
    defaultSoundVolume,
  );
  const muted = useUi((state) => state.muted);
  const soundLevel = `${Math.round(volume * 100)}%${muted ? " (muted)" : ""}`;
  return (
    <label className="grid gap-1">
      <span>Sound effects volume: {soundLevel}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        aria-label="Sound effects volume"
        aria-valuetext={soundLevel}
        value={volume * 100}
        onChange={(e) =>
          updatePlayerFeedback({ volume: e.target.valueAsNumber / 100 })
        }
      />
    </label>
  );
}
