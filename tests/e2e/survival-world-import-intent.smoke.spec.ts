import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const seedSlot = "emberwood-survival-1:g6-52";
const localSave = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), seedSlot);

async function exportCurrent(page: Page) {
  const downloadEvent = page.waitForEvent("download");
  await page.locator("#exportWorld").click();
  const path = await (await downloadEvent).path();
  if (!path) throw new Error("Missing portable download.");
  return readFile(path);
}

async function review(page: Page, name: string, buffer: Buffer) {
  await page
    .locator("#worldImport")
    .setInputFiles({ name, mimeType: "application/json", buffer });
  await expect(page.locator("#worldImportReview")).toBeVisible();
  await expect(page.locator("#cancelWorldImport")).toBeFocused();
}

test("Survival import distinguishes a replacement checkpoint from a new world with the same file", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#openWorld").click();
  await expect(page.locator("#savedWorlds")).toHaveValue("52");
  const bytes = await exportCurrent(page);
  const before = await localSave(page);
  const confirm = page.locator("#confirmWorldImport");

  await review(page, "my-world.json", bytes);
  await expect(page.locator("#worldImportPrompt")).toHaveText(
    "Replace the local world (Seed 52) with my-world.json? This overwrites its saved progress.",
  );
  await expect(confirm).toHaveAccessibleName("Replace World");
  await page.keyboard.press("Space");
  await expect(page.locator("#worldImportReview")).toBeHidden();
  expect(await localSave(page)).toBe(before);

  const worldUrl = page.url();
  // Release the first world's renderer before booting the independent world.
  await page.goto("about:blank");
  const fresh = await browser.newPage();
  try {
    await fresh.goto(worldUrl);
    await fresh.locator("#openWorld").click();
    expect(await localSave(fresh)).toBeNull();
    await review(fresh, "my-world.json", bytes);
    await expect(fresh.locator("#worldImportPrompt")).toHaveText(
      "Import a new world (Seed 52) from my-world.json?",
    );
    const importWorld = fresh.locator("#confirmWorldImport");
    await expect(importWorld).toHaveAccessibleName("Import World");
    expect(await localSave(fresh)).toBeNull();
    await importWorld.click();
    await expect(fresh.locator("#worldSeed")).toHaveText("Seeds 52", { timeout: 15_000 });
    const imported = JSON.parse((await localSave(fresh)) ?? "{}");
    expect(imported.survival?.seed).toBe(52);
    await fresh.reload();
    await expect(fresh.locator("#worldSeed")).toHaveText("Seeds 52", { timeout: 15_000 });
  } finally {
    await fresh.close();
  }
});

test("Survival review uses the Old Woodland name for the classic world", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const seeded = await localSave(page);
  expect(seeded).not.toBeNull();
  await page.evaluate((raw) => {
    const checkpoint = JSON.parse(raw ?? "{}");
    checkpoint.survival.seed = null;
    checkpoint.survival.generationVersion = 3;
    localStorage.setItem("emberwood-survival-1:g6", JSON.stringify(checkpoint));
    localStorage.setItem("emberwood-world-choice:g6", "classic");
  }, seeded);
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Old Woodland");
  await page.locator("#openWorld").click();
  await expect(page.locator("#savedWorlds")).toHaveValue("classic");
  const bytes = await exportCurrent(page);
  await review(page, "old-woods.json", bytes);
  await expect(page.locator("#worldImportPrompt")).toHaveText(
    "Replace the local world (Old Woodland) with old-woods.json? This overwrites its saved progress.",
  );
  await expect(page.locator("#confirmWorldImport")).toHaveAccessibleName(
    "Replace World",
  );
});
