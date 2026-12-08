import type { SaveResult } from "@/core/save";
import type { GameCommands } from "../bridge/gameBridge";

const detailedSaves = new WeakMap<
  GameCommands["save"],
  () => Promise<SaveResult>
>();

// The bound command doubles as the identity of its active scene.
export function preserveSaveResult(
  save: () => Promise<SaveResult>,
): GameCommands["save"] {
  const command = async () => (await save()).ok;
  detailedSaves.set(command, save);
  return command;
}

export function saveBlockerAdvice(
  reason: Extract<SaveResult, { ok: false }>["reason"],
) {
  if (reason === "stale_tab")
    return "The Adventure save changed in another tab. Return to the title and continue from the latest save.";
  if (reason === "future_version")
    return "This Adventure save requires a newer game version.";
  return null;
}

export async function saveFromPause(command: GameCommands["save"]) {
  const saveWithResult = detailedSaves.get(command);
  const result = saveWithResult ? await saveWithResult() : null;
  const ok = result ? result.ok : await command();
  if (ok) return { ok, message: "Progress saved." };

  const failed = "Progress could not be saved.";
  const reason = result && !result.ok ? result.reason : null;
  if (reason === "storage_error" || reason === "storage_unavailable")
    return {
      ok,
      message: `${failed} Keep this tab open. Check browser storage access or free up space, then try Save progress again.`,
    };
  const advice = reason && saveBlockerAdvice(reason);
  return { ok, message: advice ? `${failed} ${advice}` : failed };
}
