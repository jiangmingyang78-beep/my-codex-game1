import { launchAdventure } from "./launch";
import { readFile } from "node:fs/promises";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A portable Adventure file shows its checkpoint before replacement but a tampered file does not", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "New Game").click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const key = "emberwood-torch:run:v1";
  const read = () => page.evaluate((slot) => localStorage.getItem(slot), key);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  const existing = await read();
  if (!existing) throw new Error("Missing disposable Adventure save");
  const download = page.waitForEvent("download");
  await button(page, "Export Save").click();
  const original = await readFile(await (await download).path(), "utf8");
  expect(JSON.parse(original).checksum).toBeTruthy();
  const select = async (contents: string) => {
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Import Save").click();
    await (await chooser).setFiles({
      name: "checkpoint-copy.json",
      mimeType: "application/json",
      buffer: Buffer.from(contents),
    });
    await expect(button(page, "Replace Save")).toBeVisible();
  };

  const checkpoint = page.getByText(/^Checkpoint in this file:/);
  await select(original);
  await expect(checkpoint).toHaveText(
    /Checkpoint in this file: Fireside Woods · Day 1.+\d:\d{2} · Campfire Lv\. 1/,
  );
  await expect(button(page, "Cancel")).toBeFocused();
  await expect(button(page, "Replace Save")).toHaveAccessibleDescription(
    /checkpoint-copy\.json Replace the current Adventure save with this file\? Checkpoint in this file: Fireside Woods.*Campfire Lv\. 1/,
  );
  expect(await read()).toBe(existing);
  await page.keyboard.press("Escape");
  await expect(checkpoint).toHaveCount(0);
  await expect(button(page, "Import Save")).toBeFocused();
  expect(await read()).toBe(existing);

  const changed = JSON.parse(original);
  changed.state.elapsedSec += 99;
  await select(JSON.stringify(changed));
  await expect(checkpoint).toHaveCount(0);
  await expect(button(page, "Replace Save")).toHaveAccessibleDescription(
    "checkpoint-copy.json Replace the current Adventure save with this file?",
  );
  await button(page, "Replace Save").click();
  await expect(
    page.getByText(
      /does not contain a valid Adventure save.*Choose a JSON file from Export Save in the Adventure menu/,
    ),
  ).toBeVisible();
  await expect(button(page, "Import Save")).toBeFocused();
  expect(await read()).toBe(existing);

  await select(original);
  await expect(checkpoint).toBeVisible();
  await button(page, "Cancel").click();
  expect(await read()).toBe(existing);
});
