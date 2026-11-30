import { DevToolbar } from "../dev/DevToolbar";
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
import { useUi } from "./store";

/** DOM layer over the Phaser canvas. Everything is click-through except its buttons and panels. */
export function GameUi() {
  const screen = useUi((s) => s.screen);
  const error = useUi((s) => s.error);
  const { largeHud } = usePlayerFeedback();
  const showTouch = useUi((s) =>
    Boolean(s.hud && s.hud.eternal?.phase !== "prep"),
  );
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
        <TitleScreen />
      ) : (
        <>
          <Hud />
          {screen === "playing" && showTouch && <TouchControls />}
          {screen === "playing" && <PromptBubble />}
          {screen === "playing" && <EternalOverlay />}
          {import.meta.env.DEV && screen === "playing" && <DevToolbar />}
          <Toasts />
          {screen === "boon" && <EmberBoonOverlay />}
          {screen === "paused" && <PauseMenu />}
          {screen === "craft" && <CraftPanel />}
          {screen === "result" && <ResultScreen />}
        </>
      )}
    </div>
  );
}
