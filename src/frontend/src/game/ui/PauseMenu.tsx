import { HUD_ENTITY, HudPresenceTrait } from "@/core/ecs/hudTraits";
import { Play, Volume2, VolumeX } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { toggleMuted } from "../audio/sfx";
import { AdventureJournal } from "./AdventureJournal";
import { FeedbackSettings } from "./FeedbackSettings";
import { PauseSurvivalLink } from "./PauseSurvivalLink";
import { PixelButton } from "./PixelButton";
import { PlayControls, usePausedSave } from "./PlayControls";
import { commands } from "./commands";
import { useUi } from "./store";
import { useTrait } from "./useTrait";

const pauseDetails = (
  <>
    <PlayControls />
    <AdventureJournal />
    <FeedbackSettings />
  </>
);

export function PauseMenu() {
  const muted = useUi((s) => s.muted);
  const eternal = useTrait(HUD_ENTITY, HudPresenceTrait, "eternal") ?? false;
  const { save, busy, saveAction, titleAction } = usePausedSave(eternal);
  const dialog = useRef<HTMLDialogElement>(null);
  const modalKeys = useRef(new Set<string>());
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    return () => panel.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="pause-menu-title"
      className="pixel-panel pointer-events-auto m-auto max-h-[calc(100dvh_-_1.5rem)] w-[calc(100%_-_1.5rem)] max-w-xs overflow-y-auto p-5 text-foreground backdrop:bg-night/60"
      onCancel={(event) => {
        event.preventDefault();
        const keep =
          event.currentTarget.querySelector<HTMLButtonElement>(
            "[data-keep-run]",
          );
        if (keep) keep.click();
        else commands.resume();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.repeat) event.preventDefault();
        if (!event.repeat) modalKeys.current.add(event.code);
        event.stopPropagation();
      }}
      onKeyUp={(event) => {
        if (modalKeys.current.delete(event.code)) event.stopPropagation();
      }}
    >
      <section aria-label="Pause menu" className="space-y-3">
        <h2
          id="pause-menu-title"
          className="font-pixel text-center text-xl font-bold text-ember-glow"
        >
          Paused
        </h2>
        <PixelButton
          onClick={() => commands.resume()}
          className="flex w-full items-center justify-center gap-2 py-3"
        >
          <Play size={16} /> Resume
        </PixelButton>
        {saveAction}
        <PixelButton
          variant="ghost"
          onClick={toggleMuted}
          preserveFocus
          className="flex w-full items-center justify-center gap-2 py-2.5"
        >
          {muted ? (
            <VolumeX size={16} aria-hidden="true" />
          ) : (
            <Volume2 size={16} aria-hidden="true" />
          )}
          {muted ? "Unmute sound" : "Mute sound"}
        </PixelButton>
        {titleAction}
        <PauseSurvivalLink eternal={eternal} busy={busy} save={save} />
        {pauseDetails}
        <p className="text-center text-xs text-muted-foreground">
          Press Esc to resume · Shift to dash (costs 3 fullness and grants brief
          invulnerability)
          {!eternal &&
            " · In a warning, dash on the bright flash to parry. A missed parry breaks posture."}
        </p>
      </section>
    </dialog>
  );
}
