import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const chest = "804";
const kiln = "802";
const wood = "cailiao-0001";
const charcoal = "cailiao-0038";

async function enterWithChest(page: Page, connected: boolean) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(({ slot, chest, kiln, wood, connected }) => {
    const checkpoint = JSON.parse(localStorage.getItem(slot)!);
    const { survival } = checkpoint;
    survival.builds[chest] = "jianzhu-0012";
    survival.builds[kiln] = "jianzhu-0015";
    if (connected) survival.builds["803"] = "jianzhu-0001";
    survival.facilityStates[chest] = {
      hp: 40,
      direction: "output",
      stock: { [wood]: 2 },
    };
    survival.facilityStates[kiln] = { hp: 100, stock: {}, progress: 0 };
    localStorage.setItem(slot, JSON.stringify(checkpoint));
  }, { slot, chest, kiln, wood, connected });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");

  const openChest = async () => {
    const game = page.locator("#game");
    const box = (await game.boundingBox())!;
    await page.mouse.click(
      box.x + (176 * box.width) / 384,
      box.y + (112 * box.height) / 224,
    );
    await expect(page.locator("#storagePanel")).toBeVisible();
  };
  await openChest();
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, slot);
  return { openChest, read, mode: page.locator("#storageDirection") };
}

test("A disconnected chest explains how to link a processor", async ({ page }) => {
  test.setTimeout(85_000);
  const { read, mode } = await enterWithChest(page, false);
  const help =
    "No processor connected. Share an edge with one or join them with Wood Floor tiles.";
  await expect(page.getByText(help, { exact: true })).toBeVisible();
  await expect(mode).toHaveAccessibleDescription(help);
  await mode.selectOption("input");
  await expect(mode).toHaveAccessibleDescription(help);
  await page.locator("#closePack").click();
  await page.locator("#saveFarm").click();
  const state = await read();
  expect(state.facilityStates[chest].stock[wood]).toBe(2);
  expect(state.facilityStates[kiln].job).toBeFalsy();
});

test("A Wood Floor links the chest to its kiln and shows the chosen role", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const { openChest, read, mode } = await enterWithChest(page, true);
  const output = "Connected to 1 processor. Receives finished items only.";
  const input = "Connected to 1 processor. Supplies ingredients only.";
  await expect(mode).toHaveAccessibleDescription(output);
  expect((await read()).facilityStates[chest].stock[wood]).toBe(2);
  await mode.selectOption("input");
  await expect(mode).toHaveAccessibleDescription(input);
  await page.locator("#closePack").click();

  await expect
    .poll(async () => {
      await page.locator("#saveFarm").click();
      return (await read()).facilityStates[kiln].job;
    }, { timeout: 55_000, intervals: [800, 1500, 2500] })
    .toBe("ready");
  const waiting = await read();
  expect(waiting.facilityStates[chest].stock[wood] ?? 0).toBe(0);
  expect(waiting.facilityStates[chest].stock[charcoal] ?? 0).toBe(0);

  await openChest();
  await mode.selectOption("output");
  await expect(mode).toHaveAccessibleDescription(output);
  await page.locator("#closePack").click();
  await expect
    .poll(async () => {
      await page.locator("#saveFarm").click();
      return (await read()).facilityStates[chest].stock[charcoal];
    }, { timeout: 12_000, intervals: [500, 1000] })
    .toBe(1);
  expect((await read()).facilityStates[kiln].job).toBeFalsy();

  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await openChest();
  await expect(mode).toHaveValue("output");
  await expect(mode).toHaveAccessibleDescription(output);
  await expect(page.locator('[data-storage-item="charBlock"]')).toHaveText(
    /Kiln Charcoal ×1/,
  );
});
