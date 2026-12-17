import { playtestSaveGeneration } from "../core/saveMigration.ts";
import {
  exportSurvivalFile,
  parseSurvivalFile,
  survivalSaveLimit,
} from "../core/survivalSaveTransfer.ts";
import { saveRetryHelp } from "./saveWarning.js";

class StaleWorldImportError extends Error {}

export function createWorldFiles(
  readCheckpoint,
  writeCheckpoint,
  hydrateLoadedSave,
  writeSave,
  activeId,
) {
  function exportWorld(id) {
    if (id === activeId() && !writeSave())
      throw new Error(
        `Could not save the active world. ${saveRetryHelp} Then retry Export World.`,
      );
    const { raw } = readCheckpoint(id);
    if (raw === null) throw new Error("There is no world to export.");
    let payload;
    try {
      payload = JSON.parse(raw);
      if (hydrateLoadedSave(structuredClone(payload)))
        return exportSurvivalFile(payload, playtestSaveGeneration);
    } catch {
      // Preserve the original bytes when the checkpoint cannot be decoded.
      return raw;
    }
    return raw;
  }

  function prepareWorld(json) {
    let decoded;
    try {
      decoded = parseSurvivalFile(json, playtestSaveGeneration);
      if (!hydrateLoadedSave(structuredClone(decoded.payload)))
        throw new Error("This save needs a compatible build.");
    } catch (error) {
      if (error instanceof SyntaxError)
        throw new Error("The file is not valid JSON.");
      throw error;
    }
    return { ...decoded, previous: readCheckpoint(decoded.id) };
  }

  function commitWorld(prepared) {
    const current = activeId();
    if (current && prepared.id !== current && !writeSave())
      throw new Error("Could not save the active world before switching.");
    const actual = readCheckpoint(prepared.id);
    if (
      actual.key !== prepared.previous.key ||
      actual.raw !== prepared.previous.raw
    )
      throw new StaleWorldImportError(
        "This world changed in another tab. Select the file again.",
      );
    writeCheckpoint(
      prepared.id,
      prepared.previous,
      JSON.stringify(prepared.payload),
    );
  }
  return { exportWorld, prepareWorld, commitWorld };
}

export function bindSurvivalWorldFiles($, files, loadWorld) {
  const input = $("worldImport");
  const review = $("worldImportReview");
  const confirm = $("confirmWorldImport");
  const status = $("worldFileStatus");
  const dialog = $("worldDialog");
  let pending = null;
  let choice = 0;

  function clear() {
    choice++;
    pending = null;
    review.hidden = true;
  }

  function feedback(error) {
    status.textContent =
      error instanceof Error
        ? error.message
        : "Could not access the world save.";
  }

  dialog.addEventListener("close", () => {
    clear();
    status.textContent = "";
  });

  $("exportWorld").addEventListener("click", () => {
    const id = $("savedWorlds").value;
    try {
      const json = files.exportWorld(id);
      const url = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `emberwood-survival-${id}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = `Download started: ${link.download}`;
    } catch (error) {
      feedback(error);
    }
  });

  input.addEventListener("change", async () => {
    clear();
    const selected = choice;
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.size > survivalSaveLimit) {
      status.textContent = "This file exceeds the 512 KB limit.";
      return;
    }
    try {
      const json = await file.text();
      if (!dialog.open || selected !== choice) return;
      pending = files.prepareWorld(json);
      const label =
        pending.id === "classic" ? "Old Woodland" : `Seed ${pending.id}`;
      const replacing = pending.previous.raw !== null;
      $("worldImportPrompt").textContent = replacing
        ? `Replace the local world (${label}) with ${file.name}? This overwrites its saved progress.`
        : `Import a new world (${label}) from ${file.name}?`;
      confirm.textContent = replacing ? "Replace World" : "Import World";
      status.textContent = "";
      review.hidden = false;
      $("cancelWorldImport").focus();
    } catch (error) {
      if (dialog.open && selected === choice) feedback(error);
    }
  });

  $("cancelWorldImport").addEventListener("click", () => {
    clear();
    input.focus();
  });
  confirm.addEventListener("click", () => {
    if (!pending) return;
    try {
      files.commitWorld(pending);
      const id = pending.id;
      dialog.close();
      loadWorld(id);
    } catch (error) {
      if (error instanceof StaleWorldImportError) {
        clear();
        input.focus();
      }
      feedback(error);
    }
  });
}
