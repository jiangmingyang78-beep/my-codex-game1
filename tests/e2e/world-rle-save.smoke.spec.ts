import { readFile } from "node:fs/promises";
import { expect, test } from "./browser-fixture";

test("Survival exports a checksummed RLE world and confirms replacement only after validation", async ({ page }) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await expect(page.locator("#mapCoordinates")).not.toHaveText("");
  await page.locator("#openWorld").click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export World" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error("Save download did not finish");
  const file = JSON.parse(await readFile(path, "utf8"));
  expect(file.mode).toBe("survival");
  expect(file.checksum).toMatch(/^[0-9a-f]{8}$/);
  expect(file.payload.worldGrid.layers.explored.length).toBeGreaterThan(0);
  expect(file.payload.worldGrid.layers.terrain).toBeDefined();
  expect(file.payload.survival.bundleProgress).toEqual({ submitted: {}, completed: [], unlocked: [] });

  async function chooseFile(name: string, document: object) {
    await page.locator("#worldImport").setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(document)),
    });
  }

  const corrupt = structuredClone(file);
  corrupt.payload.survival.age = 10_000;
  await chooseFile("corrupt.json", corrupt);
  await expect(page.locator("#worldFileStatus")).toContainText("checksum does not match");
  await expect(page.locator("#worldImportReview")).toBeHidden();

  const legacy = structuredClone(file.payload);
  delete legacy.worldGrid;
  legacy.survival.elements = [ [12, 12, 12, 0, 0] ];
  legacy.survival.removed = [];
  legacy.survival.stock["cailiao-0001"] = 12;
  await chooseFile("legacy.json", legacy);
  await expect(page.locator("#worldImportPrompt")).toContainText("Replace the local world (Seed 52)");
  await page.getByRole("button", { name: "Replace World" }).click();
  await expect(page.locator("#worldDialog")).toBeHidden();
  await expect(page.locator("#message")).toContainText("Loaded Seeds 52");
  await page.locator("#saveFarm").click();
  const migrated = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) => key.includes("emberwood-survival-1") && key.endsWith("-52"))!;
    return JSON.parse(localStorage.getItem(key)!);
  });
  expect(migrated.survival.stock["cailiao-0001"]).toBe(12);
  expect(migrated.worldGrid.layers.elements.length).toBeGreaterThan(0);
});
