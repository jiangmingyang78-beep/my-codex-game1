import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

async function readReceipt(page: Page) {
  return page.evaluate((key) => {
    const world = JSON.parse(localStorage.getItem(key)!).survival;
    return {
      wood: world.stock["cailiao-0001"],
      stone: world.stock["cailiao-0002"],
      stand: world.omens.facilities.LeyLine ?? null,
    };
  }, slot);
}

async function restoreCell(page: Page, x: number, y: number) {
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, x, y }) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      Object.assign(save.hero, { x: x * 16 + 8, y: y * 16 + 8 });
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key: slot, x, y },
  );
  await page.goto("/survival.html");
  const resume = page.locator("#primary");
  if (await resume.isVisible()) await resume.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("Build a seismoscope after site-specific guidance and recover its notes", async ({
  page,
}) => {
  test.setTimeout(100_000);
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const before = await readReceipt(page);
  expect(before).toMatchObject({
    wood: expect.any(Number),
    stone: expect.any(Number),
    stand: null,
  });

  const build = page.getByRole("button", { name: /Build here/ });
  const status = page.locator("#omenStatus");
  const title = page.locator("#omenBody h3").first();
  await restoreCell(page, 6, 16);
  await page.locator("#omenOpen").click();
  await build.click();
  await expect(status).toHaveText(
    "This tile is blocked. Move to clear ground.",
  );
  expect(await readReceipt(page)).toEqual(before);

  await restoreCell(page, 20, 16);
  await page.locator("#omenOpen").click();
  await build.click();
  await expect(status).toHaveText("Build within 12 tiles of the hearth.");
  expect(await readReceipt(page)).toEqual(before);

  await restoreCell(page, 5, 16);
  await page.locator("#omenOpen").click();
  await build.click();
  await expect(title).toContainText("tier 1");
  expect(await readReceipt(page)).toMatchObject({
    wood: before.wood - 2,
    stone: before.stone - 1,
    stand: { x: 5, y: 16, level: 1 },
  });
  await page.getByRole("button", { name: "Read field clue" }).click();
  await expect(status).toContainText("Bead falls");
  await page.getByRole("button", { name: "Take field reading" }).click();
  await expect(status).toContainText("sample 1");
  await page.getByRole("button", { name: "Show compass" }).click();
  await page.locator("#omenClose").click();
  await page.reload();
  const resume = page.locator("#primary");
  if (await resume.isVisible()) await resume.click();
  await page.locator("#omenOpen").click();
  await expect(title).toContainText("tier 1");
  await expect(page.locator("#omenBody")).toContainText("1 field readings");
  await page.locator("#omenRecords").click();
  await expect(page.locator("#omenBody")).toContainText("Frost mirror");
});
