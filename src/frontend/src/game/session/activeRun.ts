import { liveWorld } from "@/adapters/liveWorld";
import { summarizeRunSnapshot } from "@/core/snapshot";
import { defaultGameBridge } from "../bridge/gameBridge";
import { breadcrumb, captureDiagnostic } from "../diagnostics/report";
import { uiStore } from "../ui/store";
import { RunSession, type StartMode } from "./RunSession";

const COLD_START_TIMEOUT_MS = 15_000;

const runs = defaultGameBridge.createRunHandoff<RunSession>();

export function hasPendingRun(): boolean {
  return runs.current !== null;
}

/** Hands the pending run to the game scene (once). */
export function takePendingRun(): RunSession | null {
  return runs.take();
}

export function discardPendingRun(): void {
  runs.discard();
}

/** Prepares the run. GameScene shows the gameplay UI once its input and rendering are ready. */
export function beginRun(
  mode: StartMode,
  difficultyContractIds?: readonly string[],
): void {
  if (
    hasPendingRun() ||
    uiStore.get().screen !== "title" ||
    uiStore.get().error
  )
    return;
  try {
    breadcrumb(`Start the game ${mode}`);
    const { title } = uiStore.get();
    const selected = title.heroes.find(
      ({ definition }) => definition.id === title.selectedHeroId,
    );
    if (mode !== "continue" && selected && !selected.unlocked) return;
    const run = new RunSession(
      mode,
      selected?.definition.id,
      title.savedAt,
      difficultyContractIds,
    );
    runs.stage(
      run,
      () =>
        reportFailure(
          "This run took too long to start. Select Return to title and try again.",
        ),
      defaultGameBridge.hasReachedTitle ? undefined : COLD_START_TIMEOUT_MS,
    );
    uiStore.set({ screen: "playing" });
  } catch (error) {
    console.error(error);
    reportFailure(
      "This run could not start. Select Return to title and try again.",
      error,
    );
  }
}

/** Shows the error screen with a return-to-title button. */
export function reportFailure(message: string, error?: unknown): void {
  if (liveWorld) liveWorld.fail(error ?? new Error(message));
  const pending = runs.current;
  const report = captureDiagnostic(
    message,
    error,
    pending ? summarizeRunSnapshot(pending.state, pending.eternal) : undefined,
  );
  discardPendingRun();
  uiStore.set({ error: report, prompt: null, craft: null });
}

/** Drops any run and shows the title menu again. */
export function returnToTitle(): void {
  if (liveWorld) {
    location.assign("./");
    return;
  }
  discardPendingRun();
  defaultGameBridge.clearGameCommands();
  const { screen } = uiStore.get();
  if (screen !== "title") breadcrumb(`Interface ${screen} → title`);
  uiStore.reset();
}
