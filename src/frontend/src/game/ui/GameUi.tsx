import { Suspense, lazy, useEffect, useState } from "react";
import { CraftPanel } from "./CraftPanel";
import { ErrorScreen } from "./ErrorScreen";
import { EternalOverlay } from "./EternalPrepPanel";
import { usePlayerFeedback } from "./FeedbackSettings";
import "./playerFeedback.css";
import { Hud } from "./Hud";
import { EmberBoonOverlay, PromptBubble, Toasts } from "./Overlays";
import { PauseMenu } from "./PauseMenu";
import { ResultScreen } from "./ResultScreen";
import { TitleScreen } from "./TitleScreen";
import { TouchControls } from "./TouchControls";
import { commands } from "./commands";
import { JournalDisclosureScope } from "./journalDisclosures";
import { useUi } from "./store";
import { useTouchControls } from "./touchPreference";

const DevToolbar = import.meta.env.DEV
  ? lazy(() => import("../dev/DevToolbar"))
  : null;

/** DOM layer over the Phaser canvas. Everything is click-through except its buttons and panels. */
export function GameUi({ initialAdventure }: { initialAdventure: boolean }) {
  const screen = useUi((s) => s.screen);
  const error = useUi((s) => s.error);
  const { largeHud } = usePlayerFeedback();
  const touch = useTouchControls();
  const [adventureOpen, setAdventureOpen] = useState(initialAdventure);
  useEffect(() => {
    if (screen !== "title") setAdventureOpen(false);
  }, [screen]);
  useEffect(() => {
    function direct() {
      if (screen !== "title" || location.hash !== "#adventure") return;
      history.replaceState(null, "", location.pathname + location.search);
      setAdventureOpen(true);
    }
    direct();
    window.addEventListener("hashchange", direct);
    return () => window.removeEventListener("hashchange", direct);
  }, [screen]);
  return (
    <div
      className="emberwood-ui game-play-overlay pointer-events-none absolute inset-0 overflow-hidden"
      data-large-hud={largeHud}
    >
      {screen === "title" && (
        <>
          <div className="vignette absolute inset-0" />
          <div className="scanlines absolute inset-0 opacity-40" />
        </>
      )}
      {error ? (
        <ErrorScreen report={error} onBack={() => commands.toTitle()} />
      ) : screen === "title" ? (
        <TitleScreen
          adventureOpen={adventureOpen}
          setAdventureOpen={setAdventureOpen}
        />
      ) : (
        <>
          <div className="contents" inert={screen === "result"}>
            <Hud />
          </div>
          {screen === "playing" && touch.enabled && (
            <TouchControls
              mode={touch.mode}
              movementSide={touch.movementSide}
            />
          )}
          {screen === "playing" && <PromptBubble />}
          {screen === "playing" && <EternalOverlay />}
          {import.meta.env.DEV && DevToolbar && screen === "playing" && (
            <Suspense fallback={null}>
              <DevToolbar />
            </Suspense>
          )}
          <Toasts />
          {screen === "boon" && <EmberBoonOverlay />}
          {screen !== "result" && (
            <JournalDisclosureScope>
              {screen === "paused" && <PauseMenu />}
            </JournalDisclosureScope>
          )}
          {screen === "craft" && <CraftPanel />}
          {screen === "result" && <ResultScreen />}
        </>
      )}
    </div>
  );
}
