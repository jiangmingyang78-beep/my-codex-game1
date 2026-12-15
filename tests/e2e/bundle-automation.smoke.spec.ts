import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function loadCamp(page: Page, scenario: "bundles" | "automation" | "empty-vat") {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = await page.evaluate((scenario) => {
    const key = Object.keys(localStorage).find((name) =>
      name.includes("emberwood-survival-1") && name.endsWith("-52"));
    if (!key) throw new Error("Could not find the temporary Survival save");
    const save = JSON.parse(localStorage.getItem(key)!);
    const { survival } = save;
    if (scenario === "bundles") {
      Object.assign(survival.stock, {
        "cailiao-0001": 10,
        "cailiao-0002": 6,
        "shiwu-0004": 4,
        "cailiao-0014": 2,
        "shiwu-0009": 3,
        "shiwu-0001": 3,
        "cailiao-0004": 1,
        "cailiao-0007": 2,
        "cailiao-0009": 4,
      });
    } else if (scenario === "automation") {
      // Keep the floor at (4, 15) within reach but outside automatic pickup.
      save.hero.x = 7 * 16 + 8;
      Object.assign(survival.builds, {
        "804": "jianzhu-0012", "754": "jianzhu-0001",
        "704": "jianzhu-0015", "703": "jianzhu-0012",
      });
      Object.assign(survival.facilityStates, {
        "804": { hp: 40, direction: "input", stock: { "cailiao-0001": 4 } },
        "704": { hp: 100, progress: 7.5, job: "working", stock: {} },
        "703": { hp: 40, direction: "output", stock: { "cailiao-0038": 99 } },
      });
    } else {
      survival.builds["754"] = "jianzhu-0019";
    }
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  }, scenario);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText(scenario === "automation" ? "7, 16" : "5, 16");
  return async (takeSave = false) => {
    if (takeSave) await page.locator("#saveFarm").click();
    return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);
  };
}

async function canvasPoint(page: Page, dx: number, dy: number) {
  const box = (await page.locator("#game").boundingBox())!;
  return { x: box.x + (192 + dx) * box.width / 384, y: box.y + (112 + dy) * box.height / 224 };
}

test("the camp board consumes only chosen items, unlocks the mill and remembers the reward", async ({ page }) => {
  const read = await loadCamp(page, "bundles");
  await page.locator("#openPack").click();
  const wood = page.locator('#packStock .stock-label[data-lookup-item="wood"]');
  await wood.hover();
  await expect(wood).toHaveAttribute("data-bundle-needed", "");
  await expect(page.getByRole("tooltip", { name: "Bundle needed" })).toBeVisible();
  await page.keyboard.press("u");
  await expect(page.getByRole("dialog", { name: "Item lookup" })).toContainText("Bundle needed · Wildwood Gatherers / Forest Goods");
  await page.keyboard.press("Escape");
  await page.locator("#closePack").click();

  await page.locator("#openTech").click();
  await page.locator("#bundleBoardSummary").click();
  const forest = page.locator(".bundle-card").filter({ has: page.getByRole("heading", { name: "Forest Goods" }) });
  const donateForest = page.getByRole("button", {
    name: "Donate available items to Forest Goods",
    exact: true,
  });
  const donateHomestead = page.getByRole("button", {
    name: "Donate available items to Homestead Kit",
    exact: true,
  });
  await expect(donateHomestead).toBeEnabled();
  await expect(donateForest).toHaveText("Donate available");
  await donateForest.press("Enter");
  await expect(forest).toContainText("Complete");
  const field = page.locator(".bundle-card").filter({ has: page.getByRole("heading", { name: "Homestead Kit" }) });
  const copper = page.locator('[data-bundle="first-ores"][data-donation="copper"]');
  const eggs = field.locator('[data-donation="egg"]');
  const seeds = field.locator('[data-donation="seed"]');
  await expect(eggs).toHaveText("Donate 2");
  await expect(eggs).toHaveAccessibleName("Donate 2: Egg for Homestead Kit");
  await expect(copper).toHaveText("Locked");
  await expect(copper).toBeDisabled();
  await expect(seeds).toHaveText("Have 1 / 6");
  await expect(seeds).toBeDisabled();
  await eggs.click();
  await expect(field).toContainText("1 / 2 donated");
  await expect(eggs).toHaveText("Donated");
  await expect(eggs).toBeDisabled();
  expect((await read()).stock["shiwu-0001"]).toBe(1);
  await field
    .getByRole("button", { name: "Donate 2: Wool for Homestead Kit" })
    .click();
  await expect(seeds).toHaveText("Optional");
  await expect(copper).toHaveText("Donate 4");
  await expect(copper).toBeEnabled();
  await expect(page.locator("#bundleStatus")).toContainText("Permanent unlock");
  const saved = await read();
  expect(saved.stock["shiwu-0009"]).toBe(3);
  expect(saved.stock["shiwu-0002"]).toBe(4);
  expect(saved.bundleProgress.unlocked).toContain("wildcraft");
  await page.locator("#closeTech").click();
  await page.reload();
  await page.locator("#openTech").click();
  await page.locator("#bundleBoardSummary").click();
  const wildwood = page.locator(".bundle-group").filter({
    has: page.getByRole("heading", { name: "Wildwood Gatherers" }),
  });
  await expect(wildwood).toContainText("Unlocked · +8% movement speed · Grain Mill blueprint");
  await expect(forest.getByRole("button", { name: "Donate available" })).toBeDisabled();
  expect((await read()).stock["shiwu-0002"]).toBe(4);
  await page.locator("#closeTech").click();
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="grainMill"]').click();
  await expect(page.locator("#buildCost")).not.toContainText("Complete Wildwood Gatherers");
  const at = await canvasPoint(page, 16, 16);
  await page.mouse.click(at.x, at.y, { button: "right" });
  await expect(page.locator("#message")).toHaveText("Built Grain Mill.");
  expect((await read()).builds["856"]).toBe("jianzhu-0016");
});

test("a full output survives and removing a real floor isolates the input chest", async ({ page }) => {
  const read = await loadCamp(page, "automation");
  await expect.poll(async () => (await read(true)).facilityStates["704"].job).toBe("ready");
  expect((await read()).facilityStates["703"].stock["cailiao-0038"]).toBe(99);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("7, 16");
  const tile = (x: number, y: number) => canvasPoint(page, (x - 7) * 16, (y - 16) * 16);
  for (let i = 0; i < 3; i++) await page.keyboard.press("g");
  await expect(page.locator("#coverageStatus")).toHaveAttribute("data-mode", "automation");
  await expect(page.locator("#coverageStatus")).toContainText("amber blocked");
  const kiln = await tile(4, 14);
  await page.mouse.move(kiln.x, kiln.y);
  await page.keyboard.press("F1");
  await expect(page.getByRole("complementary", { name: "World details" })).toContainText("Output blocked");
  await page.keyboard.press("Escape");
  const input = await tile(4, 16);
  await page.mouse.click(input.x, input.y);
  const role = page.getByLabel("Automation role");
  await expect(role).toHaveValue("input");
  await role.selectOption("output");
  expect((await read()).facilityStates["804"].direction).toBe("output");
  await role.selectOption("input");
  await page.locator("#closePack").click();

  const floor = await tile(4, 15);
  await page.mouse.move(floor.x, floor.y);
  await page.mouse.down();
  try {
    await expect(page.locator("#message")).toHaveText("Dismantled Wood Floor. Salvage dropped at the site.");
  } finally {
    await page.mouse.up();
  }
  const dismantled = await read();
  expect(dismantled.builds["754"]).toBeUndefined();
  expect(dismantled.groundItems["754"].items["cailiao-0001"]).toBe(1);

  const output = await tile(3, 14);
  await page.mouse.click(output.x, output.y);
  await expect(role).toHaveValue("output");
  await page.locator('#storageSlots [data-storage-item="charBlock"]').click();
  await page.locator("#closePack").click();
  await expect.poll(async () => (await read(true)).facilityStates["703"].stock["cailiao-0038"]).toBe(1);
  expect((await read()).facilityStates["804"].stock["cailiao-0001"]).toBe(4);
  expect((await read()).facilityStates["704"].job).toBeUndefined();

  const details = page.getByRole("complementary", { name: "World details" });
  await page.mouse.move(kiln.x, kiln.y);
  await page.keyboard.press("F1");
  await expect(details.getByText("Machine stock: Need Wood ×2", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="floor"]').click();
  await page.mouse.click(floor.x, floor.y, { button: "right" });
  await expect.poll(async () => (await read(true)).facilityStates["804"].stock["cailiao-0001"]).toBe(2);
  expect((await read()).facilityStates["704"].job).toBe("working");
  await page.mouse.move(kiln.x, kiln.y);
  await page.keyboard.press("F1");
  await expect(details.getByText("Processing", { exact: true })).toBeVisible();
});

test("dismantling an empty stone vat does not report or save a drop", async ({ page }) => {
  const read = await loadCamp(page, "empty-vat");
  expect((await read()).builds["754"]).toBe("jianzhu-0019");
  const vat = await canvasPoint(page, -16, -16);
  await page.mouse.move(vat.x, vat.y);
  await page.mouse.down();
  try {
    await expect(page.locator("#message")).toHaveText("Dismantled Taiping Fire Vat.");
  } finally {
    await page.mouse.up();
  }
  const dismantled = await read();
  expect(dismantled.builds["754"]).toBeUndefined();
  expect(dismantled.groundItems["754"]).toBeUndefined();
});
