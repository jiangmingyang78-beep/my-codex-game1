import { Pause, Volume2, VolumeX } from "lucide-react";
import { memo } from "react";
import { toggleMuted } from "../audio/sfx";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { useUi } from "./store";

export const HudActions = memo(function HudActions() {
  const muted = useUi((s) => s.muted);
  const nearCamp = useUi((s) => s.nearCamp);
  return (
    <>
      <div
        data-hud-actions
        className="hud-rail absolute right-2 top-2 flex gap-2 sm:right-3 sm:top-3"
      >
        <PixelButton
          variant="ghost"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={toggleMuted}
          className="p-2 [@media(pointer:coarse)]:min-h-11"
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </PixelButton>
        <PixelButton
          variant="ghost"
          aria-label="Pause"
          onClick={() => commands.pause()}
          className="p-2 [@media(pointer:coarse)]:min-h-11"
        >
          <Pause size={16} />
        </PixelButton>
      </div>

      {nearCamp && (
        <PixelButton
          onClick={() => commands.openCraft()}
          className="adventure-camp-shortcut absolute bottom-24 right-3 sm:bottom-28 [@media(pointer:coarse)]:hidden"
        >
          Campfire: Craft
        </PixelButton>
      )}
    </>
  );
});
