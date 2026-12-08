import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(page.locator("#openWorld")).toBeVisible();
}

const key = "emberwood-survival-1:g6-42";

async function visitSeed42(page: Page, x: number, y: number) {
  await startSurvival(page);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();

  await page.goto("/");
  await page.evaluate(
    ({ key, x, y }) => {
      const saved = localStorage.getItem(key);
      if (!saved) throw new Error("Missing seed 42 checkpoint");
      const save = JSON.parse(saved);
      Object.assign(save.hero, { x: x * 16 + 8, y: y * 16 + 8 });
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key, x, y },
  );
}

function readSurvival(page: Page) {
  return page.evaluate((key) => {
    const saved = localStorage.getItem(key);
    if (!saved) throw new Error("Missing seed 42 checkpoint");
    return JSON.parse(saved).survival;
  }, key);
}

test("Excavating a waystation requires a copper pick and persists once across reload", async ({
  page,
}) => {
  await visitSeed42(page, 26, -52);

  const site = "buried_waystation@0,-2";
  const option = page.locator(`#landmarkTarget option[value="${site}"]`);
  const message = page.locator("#message");
  const readSave = () => readSurvival(page);

  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await expect(option.locator("..")).toHaveAttribute("label", "Unexplored sites");
  await page.locator("#landmarkTarget").selectOption(site);
  await page.locator("#saveFarm").focus();
  await page.keyboard.press("e");
  await expect(message).toContainText("Excavation requires a Copper Pickaxe");
  await expect(option.locator("..")).toHaveAttribute("label", "Unexplored sites");
  expect(await readSave()).toMatchObject({
    generationVersion: 6,
    encounterProgress: { discovered: [site], spent: [] },
  });
  const resinBefore = (await readSave()).stock["cailiao-0026"];

  await page.goto("/");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.stock["gongju-0007"] = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await page.keyboard.press("e");
  await expect(message).toContainText("The trail tally is still legible.");
  await expect
    .poll(async () => (await readSave()).stock["cailiao-0026"])
    .toBe(resinBefore + 2);
  await expect(option.locator("..")).toHaveAttribute("label", "Explored sites");
  await expect(page.locator("#landmarkTarget")).toHaveValue(site);
  await expect(page.locator("#removeLandmark")).toBeDisabled();

  await startSurvival(page);
  await expect(option).toHaveText("Buried Waystation · 26, -52");
  await expect(option.locator("..")).toHaveAttribute("label", "Explored sites");
  await expect(page.locator("#landmarkTarget")).toHaveValue(site);
  await page.keyboard.press("e");
  await expect(message).toHaveText("Already explored: Buried Waystation.");
  expect(await readSave()).toMatchObject({
    encounterProgress: { discovered: [site], spent: [site] },
    stock: { "cailiao-0026": resinBefore + 2, "gongju-0007": 1 },
  });
});

test("A revisited Reedwater Jetty names the site without issuing another reward", async ({
  page,
}) => {
  await visitSeed42(page, 51, -23);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const site = "reedwater_jetty@1,-1";
  const option = page.locator(`#landmarkTarget option[value="${site}"]`);
  const message = page.locator("#message");
  await title.click();
  await expect(option).toHaveText("Reedwater Jetty · 51, -23");
  const totals = async () => {
    const { stock, groundItems } = await readSurvival(page);
    const ledger: Record<string, number> = { ...stock };
    for (const pile of Object.values<{ items: Record<string, number> }>(
      groundItems,
    )) {
      for (const [id, count] of Object.entries(pile.items))
        ledger[id] = (ledger[id] ?? 0) + count;
    }
    return ledger;
  };
  const before = await totals();
  await page.keyboard.press("e");
  await expect(message).toContainText("Floodwater left a bundle");
  const explored = (await readSurvival(page)).encounterProgress;
  expect(explored.spent).toContain(site);
  const rewarded = await totals();
  expect(rewarded["cailiao-0025"]).toBe((before["cailiao-0025"] ?? 0) + 1);
  expect(rewarded["cailiao-0034"]).toBe((before["cailiao-0034"] ?? 0) + 2);

  await startSurvival(page);
  await expect(option).toHaveText("Reedwater Jetty · 51, -23");
  await page.keyboard.press("e");
  await expect(message).toHaveText("Already explored: Reedwater Jetty.");
  await page.locator("#saveFarm").click();
  expect((await readSurvival(page)).encounterProgress).toEqual(explored);
  expect(await totals()).toEqual(rewarded);
});
