import assert from "node:assert/strict";
import test from "node:test";
import {
  preserveSaveResult,
  saveFromPause,
} from "@/game/ui/manualSaveFeedback";

test("manual save feedback keeps the boolean command and describes its actual outcome", async () => {
  let writes = 0;
  const command = preserveSaveResult(async () => {
    writes++;
    return writes === 1
      ? { ok: false, reason: "storage_error" }
      : { ok: true, savedAt: writes };
  });
  assert.match((await saveFromPause(command)).message, /free up space/);
  assert.equal(writes, 1);
  assert.equal(await command(), true);
  assert.equal(writes, 2);
  assert.deepEqual(await saveFromPause(command), {
    ok: true,
    message: "Progress saved.",
  });

  const stale = preserveSaveResult(async () => ({
    ok: false,
    reason: "stale_tab",
  }));
  assert.match((await saveFromPause(stale)).message, /another tab/);
  const ended = preserveSaveResult(async () => ({
    ok: false,
    reason: "run_ended",
  }));
  assert.equal(
    (await saveFromPause(ended)).message,
    "Progress could not be saved.",
  );
  assert.equal(
    (await saveFromPause(async () => false)).message,
    "Progress could not be saved.",
  );
});
