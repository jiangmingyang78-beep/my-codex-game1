import { launchAdventure } from "./launch";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({
  trace: { mode: "retain-on-failure", screenshots: false, snapshots: false },
});

const runKey = "emberwood-torch:run:v1";
const backupKey = `${runKey}:backup`;
const readSlots = (page: Page) =>
  page.evaluate(
    ([run, backup]) => ({
      primary: localStorage.getItem(run),
      backup: localStorage.getItem(backup),
    }),
    [runKey, backupKey],
  );

async function saveProgress(page: Page) {
  const before = await readSlots(page);
  await button(page, "Save progress").click();
  await expect
    .poll(async () => (await readSlots(page)).primary)
    .not.toBe(before.primary);
}

async function exportFile(page: Page) {
  const download = page.waitForEvent("download");
  await button(page, "Export Save").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("emberwood-adventure-save.json");
  return readFile(await file.path(), "utf8");
}

test("Adventure reports which checkpoint was exported and the backup imports in a fresh session", async ({
  page,
  browser,
}) => {
  test.setTimeout(75_000);
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "New Game").click();
  await button(page, "Pause").click();
  await saveProgress(page);
  await button(page, "Resume").click();
  await page.waitForTimeout(650);
  await button(page, "Pause").click();
  await saveProgress(page);
  const earlyBytes = (await readSlots(page)).backup;
  const older = JSON.parse(earlyBytes ?? "null");
  await button(page, "Return to title").click();
  await launchAdventure(page);
  // Leaving a run may checkpoint it again. Use the actual current primary
  // and the earlier real checkpoint for a distinguishable fallback fixture.
  await page.evaluate(
    ([key, json]) => localStorage.setItem(key, json),
    [backupKey, earlyBytes ?? ""],
  );
  const source = await readSlots(page);
  const newest = JSON.parse(source.primary ?? "null");
  expect(newest.savedAt).toBeGreaterThan(older.savedAt);
  expect(newest.state.elapsedSec).toBeGreaterThan(older.state.elapsedSec);
  const status = page
    .getByRole("group", { name: "Adventure save files" })
    .getByRole("status");
  const healthyBytes = await exportFile(page);
  const healthy = JSON.parse(healthyBytes);
  await expect(status).toHaveText("Adventure save exported.");
  expect(healthy.savedAt).toBe(newest.savedAt);
  expect(healthy.state.elapsedSec).toBe(newest.state.elapsedSec);
  expect(await readSlots(page)).toEqual(source);

  const damaged = await page.evaluate(
    ({ key, json }) => {
      const save = JSON.parse(json);
      save.state.elapsedSec += 100;
      const invalid = JSON.stringify(save);
      localStorage.setItem(key, invalid);
      return invalid;
    },
    { key: runKey, json: healthyBytes },
  );
  const bytes = await exportFile(page);
  await expect(status).toHaveText(
    "Exported the last working Adventure backup.",
  );
  const exported = JSON.parse(bytes);
  expect(exported.savedAt).toBe(older.savedAt);
  expect(exported.state.elapsedSec).toBe(older.state.elapsedSec);
  expect(await readSlots(page)).toEqual({
    primary: damaged,
    backup: source.backup,
  });

  const titleUrl = new URL("/", page.url()).href;
  await page.goto("about:blank");
  const destination = await browser.newContext();
  try {
    const fresh = await destination.newPage();
    await fresh.goto(titleUrl, { waitUntil: "domcontentloaded" });
    await launchAdventure(fresh);
    const file = fresh.waitForEvent("filechooser");
    await button(fresh, "Import Save").click();
    await (await file).setFiles({
      name: "emberwood-adventure-save.json",
      mimeType: "application/json",
      buffer: Buffer.from(bytes),
    });
    await button(fresh, "Confirm Import").click();
    await expect(button(fresh, "Continue Game")).toBeEnabled();
    const imported = JSON.parse((await readSlots(fresh)).primary ?? "null");
    expect(imported.state.elapsedSec).toBe(older.state.elapsedSec);
  } finally {
    await destination.close();
  }
});
