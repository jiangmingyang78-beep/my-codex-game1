import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-torch:run:v1";

test("Adventure manual save explains how to retry without losing the active run", async ({
  page,
}) => {
  await restore(page, { elapsed: 160 });
  await button(page, "Pause").click();
  const menu = page.getByRole("region", { name: "Pause menu" });
  const status = menu.getByRole("status");
  const read = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const before = await read();
  expect(before).not.toBeNull();

  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Reflect.set(window, "blockAdventureManualSave", true);
    Reflect.set(window, "manualSaveRefused", false);
    Storage.prototype.setItem = function (name, value) {
      if (
        this === localStorage &&
        (name === key || name === `${key}:backup`) &&
        Reflect.get(window, "blockAdventureManualSave")
      ) {
        Reflect.set(window, "manualSaveRefused", true);
        throw new DOMException("Disposable save quota", "QuotaExceededError");
      }
      write.call(this, name, value);
    };
  }, slot);

  await button(page, "Save progress").click();
  await expect(status).toContainText("Progress could not be saved.");
  expect(await read()).toBe(before);
  expect(
    await page.evaluate(() => Reflect.get(window, "manualSaveRefused")),
  ).toBe(true);
  await expect(menu).toBeVisible();
  await expect(status).toHaveText(
    "Progress could not be saved. Keep this tab open. Check browser storage access or free up space, then try Save progress again.",
  );

  await page.evaluate(() =>
    Reflect.set(window, "blockAdventureManualSave", false),
  );
  await button(page, "Save progress").click();
  await expect(status).toHaveText("Progress saved.");
  const raw = await read();
  if (!raw || !before) throw new Error("Expected two saved checkpoints");
  expect(raw).not.toBe(before);
  expect(JSON.parse(raw).state.elapsedSec).toBeGreaterThanOrEqual(160);
  const runId = JSON.parse(raw).state.runId;
  expect(runId).toBeTruthy();
  expect(runId).toBe(JSON.parse(before).state.runId);

  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(status).toHaveText("Progress saved.");
  const resumed = await read();
  if (!resumed) throw new Error("Missing resumed checkpoint");
  expect(JSON.parse(resumed).state.runId).toBe(runId);
});
